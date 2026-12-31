import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LEVELS, RULE_VERSION, assessRegister, mergeIncidents, matchExposure, validateRegister } from '../ai-safety/threat-model.mjs';

const TIME = '2026-12-12T00:00:00Z';
const LATER = '2026-12-12T01:00:00Z';
const DUE = '2026-12-13T00:00:00Z';
const source = (overrides = {}) => ({
  id: 'source-1', url: 'https://example.org/primary', title: 'Primary incident report',
  publisher: 'Example primary source', publishedAt: '2026-12-11', lineageId: 'primary-event-1', ...overrides,
});
const incident = (overrides = {}) => ({
  id: 'incident-1', title: 'Material operational incident', summary: 'Fixture: verified material operational pressure.',
  recordType: 'incident', domain: 'AI-enabled cyber misuse', tags: ['AI agents', 'cyber'], tools: ['Example Agent'],
  firstSeenAt: TIME, lastVerifiedAt: TIME, status: 'active', evidenceStatus: 'verified', confidence: 'moderate',
  severity: 'material', breadth: 'multiple-organisations', operationalRelevance: 'confirmed',
  action: 'Check actual exposure and verify the relevant controls.', sources: [source()], ...overrides,
});
const register = (overrides = {}) => ({
  schemaVersion: 1, ruleVersion: RULE_VERSION, scope: { id: 'test-ai-watch', label: 'Test AI incident scope' },
  assessedAt: TIME, reviewDue: DUE,
  coverage: { status: 'healthy', lastCheckedAt: TIME, expectedSources: 2, checkedSources: 2 },
  incidents: [incident()], ...overrides,
});
const review = (overrides = {}) => ({ reviewedAt: TIME, reviewedBy: 'Fixture reviewer', rationale: 'Fixture: examined stated harm and documented breadth.', ...overrides });
const assess = (value, now = TIME) => assessRegister(value, { now });

test('the real seed has a defensible scoped Moderate assessment and a separate uncertain inquiry', async () => {
  const seed = JSON.parse(await readFile(new URL('../ai-safety/archive/edition-24/incident-register.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateRegister(seed), []);
  const result = assess(seed, seed.assessedAt);
  assert.equal(result.currentTier, 3);
  assert.equal(result.confidence, 'moderate');
  assert.equal(result.coverage.status, 'partial');
  assert.equal(result.scope.label, 'Monitored global AI incidents');
  assert.deepEqual(result.driverIds, ['acsc-ai-ost-pattern-2026-12-03']);
  assert(result.urgentReview.includes('nhtsa-waymo-rq26006'));
  assert.equal(result.incidents.find((item) => item.id === 'nhtsa-waymo-rq26006').tier, null);
});

test('the five named levels are stable and immutable', () => {
  assert.deepEqual(LEVELS.map(({ tier, label }) => [tier, label]), [[1, 'Minimal'], [2, 'Low'], [3, 'Moderate'], [4, 'High'], [5, 'Critical']]);
  assert(Object.isFrozen(LEVELS));
  assert(LEVELS.every(Object.isFrozen));
});

test('Minimal requires healthy monitored coverage and no unresolved concerns', () => {
  assert.equal(assess(register({ incidents: [] })).tier, 1);
  for (const status of ['partial', 'unavailable']) {
    const result = assess(register({ incidents: [], coverage: { status, lastCheckedAt: TIME, expectedSources: 2, checkedSources: 0 } }));
    assert.equal(result.tier, null, status);
    assert.equal(result.state, 'pending');
  }
  assert.equal(assess({}).tier, null);
  assert.equal(assess(null).state, 'invalid');
  assert.equal(assess(register({ incidents: [], coverage: { status: 'healthy', lastCheckedAt: TIME, expectedSources: 0, checkedSources: 0 } })).state, 'invalid');
});

test('a previous Minimal cannot become a current reassurance when coverage fails', () => {
  const data = register({
    incidents: [], previousAssessment: { tier: 1, assessedAt: TIME, driverIds: [] },
    coverage: { status: 'unavailable', lastCheckedAt: TIME, expectedSources: 2, checkedSources: 0 },
  });
  const result = assess(data);
  assert.equal(result.currentTier, null);
  assert.equal(result.lastKnownTier, 1);
});

test('a source outage does not erase already verified material evidence or invent Minimal', () => {
  const data = register({ coverage: { status: 'unavailable', lastCheckedAt: TIME, expectedSources: 2, checkedSources: 0 } });
  const result = assess(data);
  assert.equal(result.currentTier, 3);
  assert.equal(result.coverage.statusLabel, 'Coverage unavailable');
  assert.equal(result.confidence, 'moderate');
});

test('urgent uncertain reports stay visible without becoming verified drivers', () => {
  const uncertain = incident({ id: 'uncertain', evidenceStatus: 'uncertain', severity: 'critical', breadth: 'widespread', urgent: true, review: review({ approvedTier: 5 }) });
  const onlyUncertain = assess(register({ incidents: [uncertain] }));
  assert.equal(onlyUncertain.tier, null);
  assert.deepEqual(onlyUncertain.urgentReview, ['uncertain']);
  const alongsideVerified = assess(register({ incidents: [incident(), uncertain] }));
  assert.equal(alongsideVerified.tier, 3);
  assert.deepEqual(alongsideVerified.driverIds, ['incident-1']);
});

test('a duplicate article is one incident and one source lineage, with no escalation or confidence inflation', () => {
  const first = incident();
  const repeated = incident({ sources: [source({ id: 'reprint-1', url: 'https://example.org/reprint', title: 'The same report repeated' })] });
  const merged = mergeIncidents([first], [repeated, repeated]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].sources.length, 2);
  const result = assess(register({ incidents: merged }));
  assert.equal(result.tier, 3);
  assert.equal(result.confidence, 'moderate');
  assert.equal(result.drivers[0].independentSourceCount, 1);
  assert.equal(result.drivers[0].sourceCount, 2);
});

test('many reports of limited harm do not escalate through article volume', () => {
  const sources = Array.from({ length: 50 }, (_, index) => source({ id: `article-${index}`, url: `https://example.org/article-${index}` }));
  const result = assess(register({ incidents: [incident({ severity: 'limited', sources })] }));
  assert.equal(result.tier, 2);
  assert.equal(result.confidence, 'moderate');
  assert.equal(result.drivers[0].independentSourceCount, 1);
});

test('two real events with the same vulnerability or lineage are not collapsed without the same incident ID', () => {
  const data = mergeIncidents([incident({ id: 'company-a', cveIds: ['CVE-2026-12345'] })], [incident({ id: 'company-b', cveIds: ['CVE-2026-12345'] })]);
  assert.equal(data.length, 2);
  assert.deepEqual(data.map((item) => item.id), ['company-a', 'company-b']);
  assert.throws(() => mergeIncidents([], [{ title: 'No explicit event identity' }]), /explicit id/);
});

test('same evidence is reproducible regardless of incident or source array order', () => {
  const additional = source({ id: 'source-2', url: 'https://example.org/independent', lineageId: 'independent-evidence' });
  const one = incident({ sources: [source(), additional] });
  const two = incident({ id: 'incident-2', severity: 'limited', sources: [source()] });
  const before = register({ incidents: [one, two] });
  const original = structuredClone(before);
  const reordered = register({ incidents: [two, { ...one, sources: [...one.sources].reverse() }] });
  assert.deepEqual(assess(before), assess(reordered));
  assert.deepEqual(before, original, 'Assessment must not mutate input evidence.');
  assert.deepEqual(assess(before), assess(before));
});

test('clock ageing marks the assessment overdue but does not resolve an old active incident', () => {
  const before = assess(register());
  const after = assess(register(), '2027-04-01T00:00:00Z');
  assert.equal(after.tier, before.tier);
  assert.deepEqual(after.driverIds, before.driverIds);
  assert.equal(after.state, 'stale');
  assert.equal(after.freshness.status, 'review-overdue');
  assert.equal(after.incidents[0].status, 'active');
});

test('High requires explicit level approval, sufficient breadth and review of the current facts', () => {
  const serious = incident({ severity: 'severe' });
  assert.equal(assess(register({ incidents: [serious] })).tier, 3);
  assert.deepEqual(assess(register({ incidents: [serious] })).urgentReview, ['incident-1']);
  assert.equal(assess(register({ incidents: [{ ...serious, review: review() }] })).tier, 3, 'A generic review is not approval for High.');
  assert.equal(assess(register({ incidents: [{ ...serious, review: review({ approvedTier: 4 }) }] })).tier, 4);
  assert.equal(assess(register({ incidents: [{ ...serious, lastVerifiedAt: LATER, review: review({ approvedTier: 4 }) }] })).tier, 3, 'Outdated approval cannot approve newer facts.');
  assert.equal(assess(register({ incidents: [{ ...serious, breadth: 'isolated', review: review({ approvedTier: 4 }) }] })).tier, 3);
  assert.equal(assess(register({ incidents: [{ ...serious, operationalRelevance: 'unknown', review: review({ approvedTier: 4 }) }] })).tier, 3);
});

test('Critical needs widespread critical impact and explicit Level 5 review; isolated harm cannot set a global Critical headline', () => {
  const critical = incident({ severity: 'critical', breadth: 'widespread', review: review({ approvedTier: 5 }) });
  assert.equal(assess(register({ incidents: [critical] })).tier, 5);
  assert.equal(assess(register({ incidents: [{ ...critical, review: review({ approvedTier: 4 }) }] })).tier, 4);
  assert.equal(assess(register({ incidents: [{ ...critical, breadth: 'multiple-organisations' }] })).tier, 4);
  assert.equal(assess(register({ incidents: [{ ...critical, breadth: 'isolated' }] })).tier, 3);
  assert.equal(assess(register({ incidents: [{ ...critical, operationalRelevance: 'potential' }] })).tier, 3);
});

test('claiming resolution without supporting evidence and review keeps the incident active', () => {
  const data = register({ incidents: [incident({ status: 'resolved', severity: 'severe', review: review({ approvedTier: 4 }) })] });
  const result = assess(data);
  assert.equal(result.tier, 4);
  assert(result.urgentReview.includes('incident-1'));
  assert.match(result.drivers[0].reason, /Closure lacks evidence/);
});

test('newer adverse evidence invalidates an old resolution review', () => {
  const data = register({ incidents: [incident({
    status: 'resolved', lastVerifiedAt: LATER,
    resolution: review({ reviewedAt: TIME, sourceIds: ['source-1'] }),
  })] });
  const result = assess(data, LATER);
  assert.equal(result.tier, 3);
  assert.deepEqual(result.urgentReview, ['incident-1']);
});

test('a supported closure still requires an explicit aggregate downgrade from a previously published level', () => {
  const closed = incident({
    status: 'resolved', severity: 'severe', lastVerifiedAt: LATER,
    resolution: review({ reviewedAt: LATER, rationale: 'Fixture: confirmed containment and restored controls.', sourceIds: ['source-1'] }),
  });
  const data = register({
    assessedAt: LATER, incidents: [closed],
    previousAssessment: { tier: 4, assessedAt: TIME, driverIds: ['incident-1'] },
  });
  const awaiting = assess(data, LATER);
  assert.equal(awaiting.tier, 4);
  assert.equal(awaiting.recommendedTier, 1);
  assert.equal(awaiting.pendingDowngrade, true);
  assert.equal(awaiting.state, 'pending');
  const approved = assess({ ...data, downgradeReview: review({ reviewedAt: LATER, fromTier: 4, toTier: 1, sourceIds: ['source-1'] }) }, LATER);
  assert.equal(approved.tier, 1);
  assert.equal(approved.pendingDowngrade, false);
  assert.equal(approved.incidents[0].status, 'resolved', 'The closed record remains available for audit.');
});

test('a supported revision can lower the level without deleting a still-monitored incident', () => {
  const revised = incident({ severity: 'limited', lastVerifiedAt: LATER, review: review({ reviewedAt: LATER }) });
  const data = register({
    assessedAt: LATER, incidents: [revised], previousAssessment: { tier: 4, assessedAt: TIME, driverIds: ['incident-1'] },
    downgradeReview: review({ reviewedAt: LATER, fromTier: 4, toTier: 2, sourceIds: ['source-1'] }),
  });
  assert.equal(assess(data, LATER).tier, 2);
  delete revised.review;
  assert.equal(assess(data, LATER).tier, 4, 'Narrative downgrade alone cannot erase an unresolved driver.');
});

test('deleting a previous driver or citing nonexistent resolution evidence fails validation', () => {
  assert.equal(assess(register({ incidents: [], previousAssessment: { tier: 4, assessedAt: TIME, driverIds: ['incident-1'] } })).state, 'invalid');
  const data = register({ incidents: [incident({ status: 'resolved', resolution: review({ sourceIds: ['invented-source'] }) })] });
  assert.equal(assess(data).tier, null);
  assert(validateRegister(data).some((error) => error.includes('resolution.sourceIds')));
});

test('a downgrade review with the wrong target or an old review cannot lower the previous level', () => {
  const closed = incident({ status: 'resolved', resolution: review({ reviewedAt: LATER, sourceIds: ['source-1'] }) });
  const data = register({ assessedAt: LATER, incidents: [closed], previousAssessment: { tier: 4, assessedAt: TIME, driverIds: ['incident-1'] } });
  assert.equal(assess({ ...data, downgradeReview: review({ reviewedAt: LATER, fromTier: 4, toTier: 2, sourceIds: ['source-1'] }) }, LATER).tier, 4);
  assert.equal(assess({ ...data, downgradeReview: review({ reviewedAt: '2026-12-11T23:00:00Z', fromTier: 4, toTier: 1, sourceIds: ['source-1'] }) }, LATER).tier, 4);
});

test('source links must be HTTPS and source dates need no invented publication time', () => {
  for (const url of ['javascript:alert(1)', 'http://example.org/report', 'https://user:secret@example.org/report']) {
    assert(validateRegister(register({ incidents: [incident({ sources: [source({ url })] })] })).some((error) => error.includes('HTTPS')));
  }
  assert.deepEqual(validateRegister(register()), []);
  assert(validateRegister(register({ incidents: [incident({ sources: [source({ publishedAt: '2026-02-30' })] })] })).some((error) => error.includes('publishedAt')));
});

test('duplicate IDs and conflicting source lineage definitions require correction', () => {
  assert(validateRegister(register({ incidents: [incident(), incident()] })).some((error) => error.includes('merge reports')));
  const second = incident({ id: 'incident-2', sources: [source({ lineageId: 'contradictory-lineage' })] });
  assert(validateRegister(register({ incidents: [incident(), second] })).some((error) => error.includes('conflicting URL or lineage')));
});

test('merging is immutable and does not let an older incoming report overwrite a newer assessment', () => {
  const latest = incident({ lastVerifiedAt: LATER, severity: 'material' });
  const earlier = incident({ severity: 'limited' });
  const copy = structuredClone(latest);
  assert.equal(mergeIncidents([latest], [earlier])[0].severity, 'material');
  assert.deepEqual(latest, copy);
  assert.deepEqual(mergeIncidents([latest], [earlier]), mergeIncidents([earlier], [latest]));
});

test('contradictory same-time updates become a review concern, not a convenient automatic rating', () => {
  const first = incident({ severity: 'limited' });
  const second = incident({ severity: 'critical', breadth: 'widespread' });
  const result = assess(register({ incidents: mergeIncidents([first], [second]) }));
  assert.equal(result.tier, null);
  assert.deepEqual(result.urgentReview, ['incident-1']);
  assert.equal(result.incidents[0].mergeConflict, true);
});

test('a contradictory closure cannot silently remove an active concern during a merge', () => {
  const active = incident();
  const closed = incident({ status: 'resolved', resolution: review({ sourceIds: ['source-1'] }) });
  const result = assess(register({ incidents: mergeIncidents([active], [closed]) }));
  assert.equal(result.tier, null);
  assert.deepEqual(result.urgentReview, ['incident-1']);
});

test('explicit use-case and tool matching never treats an absent profile as no risk', () => {
  const record = incident({ useCaseTags: ['business operations'] });
  for (const profile of [undefined, {}, { tags: [], tools: [] }]) assert.equal(matchExposure(record, profile).status, 'insufficient-info');
  assert.equal(matchExposure(record, { tags: [' AI AGENTS '] }).status, 'matched');
  assert.equal(matchExposure(record, { tags: ['business operations'] }).status, 'matched');
  assert.equal(matchExposure(record, { tools: ['Example Agent'] }).status, 'matched');
  const unmatched = matchExposure(record, { tags: ['robotics'] });
  assert.equal(unmatched.status, 'no-match');
  assert.match(unmatched.reason, /does not establish absence/);
  assert.equal(matchExposure({ tags: [], tools: [] }, { tags: ['cyber'] }).status, 'insufficient-info');
});

test('local profile matching cannot modify the published assessment', () => {
  const data = register();
  const before = assess(data);
  matchExposure(data.incidents[0], { tags: ['cyber'] });
  matchExposure(data.incidents[0], { tags: ['robotics'] });
  assert.deepEqual(assess(data), before);
});

test('an unsupported rule version and invalid assessment clock fail visibly', () => {
  assert.equal(assess(register({ ruleVersion: 'unreviewed-rules-v99' })).state, 'invalid');
  assert.equal(assess(register(), 'invalid time').state, 'invalid');
});

test('published assessment preserves the original assessment and maps its drivers to reviewed evidence', async () => {
  const current = JSON.parse(await readFile(new URL('../ai-safety/data/incident-register.json', import.meta.url), 'utf8'));
  const initial = JSON.parse(await readFile(new URL('../ai-safety/archive/edition-24/incident-register.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateRegister(current), []);
  assert.deepEqual(current.history.slice(0, initial.history.length), initial.history);
  const result = assess(current, current.assessedAt);
  assert.equal(result.state, 'current');
  assert.deepEqual(result.driverIds, current.history.at(-1).driverIds);
  assert.equal(current.coverage.expectedSources, current.feeds.length);
  for (const driver of result.drivers) {
    assert.equal(driver.evidenceStatus, 'verified');
    assert.ok(driver.sources.some(source => current.feeds.some(f => f.checkedSourceIds?.includes(source.id))));
  }
  assert.equal(assess(current, new Date(Date.parse(current.reviewDue)+1000).toISOString()).freshness.overdue, true);
});
