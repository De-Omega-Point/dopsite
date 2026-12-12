import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as state from '../ai-safety/threat-state.mjs';
import { assessRegister } from '../ai-safety/threat-model.mjs';

const NOW = '2026-12-12T00:00:00Z';
const NEXT = '2026-12-12T02:00:00Z';
const DUE = '2026-12-13T00:00:00Z';
const run = promisify(execFile);
const fixtureIncident = () => ({
  id: 'verified-pressure', title: 'Verified material operational pressure', summary: 'Fixture: a reported operational pattern.',
  recordType: 'advisory', domain: 'AI-enabled cyber misuse', tags: ['business operations'], tools: [],
  firstSeenAt: NOW, lastVerifiedAt: NOW, status: 'monitoring', evidenceStatus: 'verified', confidence: 'moderate',
  severity: 'material', breadth: 'multiple-organisations', operationalRelevance: 'confirmed',
  action: 'Check exposure and verify recovery controls.',
  sources: [{ id: 'primary-source', url: 'https://example.org/advisory', title: 'Primary advisory', publisher: 'Fixture agency', publishedAt: '2026-12-11', lineageId: 'primary-advisory' }],
});
const snapshot = (overrides = {}) => ({
  id: 'assessment-current', assessedAt: NOW, previousTier: null, tier: 3, label: 'Moderate',
  confidence: 'moderate', coverage: 'partial', ruleVersion: 'dop-threat-v1',
  reason: 'Verified material pressure within the monitored scope.', driverIds: ['verified-pressure'], ...overrides,
});
const fixtureRegister = (overrides = {}) => ({
  schemaVersion: 1, ruleVersion: 'dop-threat-v1', assessmentId: 'assessment-current',
  scope: { id: 'monitored-ai', label: 'Monitored AI incidents', description: 'Fixture: limited monitored sources.' },
  assessedAt: NOW, reviewDue: DUE,
  coverage: { status: 'partial', lastCheckedAt: NOW, expectedSources: 3, checkedSources: 1 },
  incidents: [fixtureIncident()], history: [snapshot()], ...overrides,
});
const fixtureEdition = (number = 22) => ({
  edition: { number, publishedAt: '2026-12-03T06:00:00+10:30' },
  lead: { headline: 'An edition with its own reporting clock' },
  threat: { currentTier: null, currentLabel: 'Unscored', status: 'methodology-unverified' },
  metrics: Array.from({ length: 5 }, (_, index) => ({ label: `Original indicator ${index}`, value: 'UNSCORED', trend: 'NOT VERIFIED', note: `Editorial note ${index}` })),
});
const select = (current, incoming) => {
  assert.equal(typeof state.selectRegisterUpdate, 'function', 'Browser updates must use the register continuity guard.');
  return state.selectRegisterUpdate(current, incoming);
};

test('edition rollover cannot reset the persistent assessment to Unscored or Minimal', () => {
  const register = fixtureRegister();
  const oldEdition = fixtureEdition();
  const newEdition = fixtureEdition(23);
  newEdition.edition.publishedAt = '2026-12-14T06:00:00+10:30';
  newEdition.lead.headline = 'A new reporting edition';
  newEdition.threat = { currentTier: 1, currentLabel: 'Minimal', status: 'legacy-default' };
  newEdition.metrics[0].value = '1 / 5';
  const oldResult = state.applyThreatAssessment(oldEdition, register, { now: NOW });
  const newResult = state.applyThreatAssessment(newEdition, register, { now: NOW });
  assert.equal(newResult.threat.currentTier, 3);
  assert.deepEqual(newResult.threat, oldResult.threat);
  assert.deepEqual(newResult.metrics[0], oldResult.metrics[0]);
  assert.deepEqual(newResult.metrics[4], oldResult.metrics[4]);
  assert.equal(newResult.edition.number, 23);
  assert.equal(newResult.threat.assessedAt, NOW, 'The edition date is not an evidence review.');
  assert.equal(newResult.lead.headline, 'A new reporting edition');
});

test('the projected threat, card and confidence share the model assessment without mutating reporting or evidence', () => {
  const register = fixtureRegister();
  const edition = fixtureEdition();
  const originalRegister = structuredClone(register);
  const originalEdition = structuredClone(edition);
  const expected = assessRegister(register, { now: NOW });
  const result = state.applyThreatAssessment(edition, register, { now: NOW });
  assert.equal(result.threat.currentTier, expected.currentTier);
  assert.equal(result.threat.currentLabel, expected.currentLabel);
  assert.equal(result.threat.confidence, expected.confidence);
  assert.equal(result.threat.scope, expected.scope.label);
  assert.equal(result.metrics[0].value, '3 / 5 · Moderate');
  assert.equal(result.metrics[4].value, 'Moderate');
  for (const index of [1, 2, 3]) assert.deepEqual(result.metrics[index], edition.metrics[index]);
  assert.deepEqual(register, originalRegister);
  assert.deepEqual(edition, originalEdition);
});

test('overdue review changes status in both headline projection and card without ageing away evidence', () => {
  const register = fixtureRegister();
  const current = state.threatPresentation(register, { now: NOW });
  const overdue = state.threatPresentation(register, { now: '2026-12-15T00:00:00Z' });
  assert.equal(overdue.threat.currentTier, current.threat.currentTier);
  assert.equal(overdue.metric.value, current.metric.value);
  assert.equal(overdue.threat.status, 'review-overdue');
  assert.equal(overdue.metric.trend, 'REVIEW OVERDUE');
  assert.match(overdue.threat.disclaimer, /review overdue/i);
  assert.doesNotMatch(overdue.threat.disclaimer, /Current assessment/);
  assert.equal(overdue.assessment.freshness.status, 'review-overdue');
});

test('failed fetch and unavailable coverage retain the same evidence-based tier but suppress a current claim', () => {
  for (const [register, options] of [
    [fixtureRegister(), { now: NOW, feedError: true }],
    [fixtureRegister({ coverage: { status: 'unavailable', lastCheckedAt: NOW, expectedSources: 3, checkedSources: 0 } }), { now: NOW }],
  ]) {
    const result = state.threatPresentation(register, options);
    assert.equal(result.threat.currentTier, 3);
    assert.equal(result.metric.value, '3 / 5 · Moderate');
    assert.equal(result.threat.status, 'update-unavailable');
    assert.equal(result.metric.trend, 'UPDATE UNAVAILABLE');
    assert.doesNotMatch(result.threat.disclaimer, /Current assessment/);
  }
});

test('a blocked downgrade has a retained level and review-required status everywhere', () => {
  const register = fixtureRegister({
    assessedAt: NEXT,
    previousAssessment: { tier: 4, assessedAt: NOW, driverIds: ['verified-pressure'] },
  });
  const result = state.threatPresentation(register, { now: NEXT });
  assert.equal(result.assessment.pendingDowngrade, true);
  assert.equal(result.assessment.recommendedTier, 3);
  assert.equal(result.threat.currentTier, 4);
  assert.equal(result.threat.currentLabel, 'High');
  assert.equal(result.metric.value, '4 / 5 · High');
  assert.equal(result.threat.status, 'review-required');
  assert.equal(result.metric.trend, 'REVIEW REQUIRED');
  assert.doesNotMatch(result.threat.disclaimer, /Current assessment/);
  assert.match(result.threat.disclaimer, /downgrade review required/);
});

test('empty limited coverage cannot manufacture a Minimal headline during projection', () => {
  const register = fixtureRegister({ incidents: [], history: [] });
  const result = state.threatPresentation(register, { now: NOW });
  assert.equal(result.threat.currentTier, null);
  assert.equal(result.threat.currentLabel, 'Assessment pending');
  assert.equal(result.threat.status, 'assessment-pending');
  assert.equal(result.metric.value, 'Pending');
});

test('the same valid register may be fetched again without replacing its evidence', () => {
  const current = fixtureRegister();
  const incoming = structuredClone(current);
  const result = select(current, incoming);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.register, current);
  assert(!result.error);
});

test('a first validated register is accepted when no cached register is available', () => {
  const incoming = fixtureRegister();
  const result = select(null, incoming);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.register, incoming);
});

test('an older response cannot roll back the newer embedded assessment even if it claims history continuity', () => {
  const current = fixtureRegister();
  const incoming = fixtureRegister({
    assessmentId: 'assessment-older', assessedAt: '2026-12-11T00:00:00Z',
    history: [snapshot(), snapshot({ id: 'assessment-older', assessedAt: '2026-12-11T00:00:00Z' })],
  });
  const result = select(current, incoming);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.register, current);
  assert(result.error);
});

test('a newly dated register with missing history cannot replace the published assessment', () => {
  const current = fixtureRegister();
  const incoming = fixtureRegister({
    assessmentId: 'assessment-new', assessedAt: NEXT,
    history: [snapshot({ id: 'assessment-new', assessedAt: NEXT })],
  });
  const result = select(current, incoming);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.register, current);
  assert(result.error);
});

test('a later reviewed update with the cached assessment in its history is accepted', () => {
  const current = fixtureRegister();
  const incoming = fixtureRegister({
    assessmentId: 'assessment-new', assessedAt: NEXT,
    history: [snapshot(), snapshot({ id: 'assessment-new', assessedAt: NEXT, previousTier: 3 })],
  });
  const result = select(current, incoming);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.register, incoming);
});

test('same-time revised snapshots need continuity; a new identifier alone is insufficient', () => {
  const current = fixtureRegister();
  const incoming = fixtureRegister({ assessmentId: 'same-time-revision', history: [snapshot({ id: 'same-time-revision' })] });
  assert.equal(select(current, incoming).accepted, false);
  incoming.history.unshift(snapshot());
  assert.equal(select(current, incoming).accepted, true);
});

test('a reused assessment ID cannot smuggle changed severity or evidence into the current display', () => {
  const current = fixtureRegister();
  const incoming = structuredClone(current);
  incoming.incidents[0].severity = 'limited';
  incoming.incidents[0].summary = 'Changed claims under the old snapshot identity.';
  const result = select(current, incoming);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.register, current);
  assert(result.error);
});

test('invalid incoming evidence leaves the cached verified record available', () => {
  const current = fixtureRegister();
  const incoming = structuredClone(current);
  incoming.incidents[0].sources[0].url = 'javascript:alert(1)';
  const result = select(current, incoming);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.register, current);
  assert(result.error);
});

test('malformed fetched history is rejected without throwing or losing the verified tier', () => {
  const current = fixtureRegister();
  for (const history of [{ unexpected: 'shape' }, null, 'not an array', [null], [null, snapshot()]]) {
    const incoming = fixtureRegister({ history });
    let result;
    assert.doesNotThrow(() => { result = select(current, incoming); });
    assert.equal(result.accepted, false);
    assert.strictEqual(result.register, current);
    assert.match(result.error, /history/i);
    const displayed = state.threatPresentation(result.register, { now: NOW, feedError: !result.accepted });
    assert.equal(displayed.threat.currentTier, 3);
    assert.equal(displayed.threat.status, 'update-unavailable');
    assert.doesNotMatch(displayed.threat.disclaimer, /Current assessment/);
  }
});

test('history continuity alone cannot authorise a lower browser assessment', () => {
  const current = fixtureRegister();
  const lower = fixtureIncident();
  lower.severity = 'limited';
  lower.lastVerifiedAt = NEXT;
  const incoming = fixtureRegister({
    assessmentId: 'unreviewed-downgrade', assessedAt: NEXT, incidents: [lower],
    history: [snapshot(), snapshot({ id: 'unreviewed-downgrade', assessedAt: NEXT, tier: 2, label: 'Low', previousTier: 3 })],
  });
  assert.equal(assessRegister(incoming, { now: NEXT }).currentTier, 2, 'The fixture deliberately omits its previous-assessment guard.');
  const result = select(current, incoming);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.register, current);
  assert(result.error);
});

test('a documented supported downgrade with preserved history may update the browser', () => {
  const current = fixtureRegister();
  const lower = fixtureIncident();
  lower.severity = 'limited';
  lower.lastVerifiedAt = NEXT;
  lower.review = { reviewedAt: NEXT, reviewedBy: 'Fixture reviewer', rationale: 'A reviewed correction narrows the impact; the incident remains monitored.' };
  const incoming = fixtureRegister({
    assessmentId: 'reviewed-downgrade', assessedAt: NEXT, incidents: [lower],
    previousAssessment: { tier: 3, assessedAt: NOW, driverIds: ['verified-pressure'] },
    downgradeReview: { fromTier: 3, toTier: 2, reviewedAt: NEXT, reviewedBy: 'Fixture reviewer', rationale: 'Supporting evidence establishes limited scope.', sourceIds: ['primary-source'] },
    history: [snapshot(), snapshot({ id: 'reviewed-downgrade', assessedAt: NEXT, tier: 2, label: 'Low', previousTier: 3 })],
  });
  const result = select(current, incoming);
  assert.equal(result.accepted, true);
  assert.equal(assessRegister(result.register, { now: NEXT }).currentTier, 2);
});

// End-to-end synchroniser tests use only a disposable, minimal copy of the
// actual publication assets. They never change the production working tree.
async function isolatedSynchroniser(t) {
  const directory = await mkdtemp(join(tmpdir(), 'dop-threat-integration-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const paths = [
    'scripts/sync-ai-safety.mjs', 'scripts/ai-safety-html.mjs', 'scripts/threat-history.mjs',
    'ai-safety/panels.mjs', 'ai-safety/threat-model.mjs', 'ai-safety/threat-panel.mjs', 'ai-safety/threat-state.mjs',
    'ai-safety/index.html', 'ai-safety/data/latest.json', 'ai-safety/data/incident-register.json',
  ];
  await Promise.all(paths.map(async (path) => {
    const target = join(directory, path);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(new URL(`../${path}`, import.meta.url), target);
  }));
  return {
    directory,
    read: async (path) => readFile(join(directory, path), 'utf8'),
    readJSON: async (path) => JSON.parse(await readFile(join(directory, path), 'utf8')),
    writeJSON: async (path, value) => writeFile(join(directory, path), `${JSON.stringify(value, null, 2)}\n`),
    sync: () => run(process.execPath, ['scripts/sync-ai-safety.mjs'], { cwd: directory, maxBuffer: 1024 * 1024 }),
  };
}

test('synchronisation rejects a cleared incident history before changing published output', async (t) => {
  const copy = await isolatedSynchroniser(t);
  const originalHTML = await copy.read('ai-safety/index.html');
  const originalFeed = await copy.read('ai-safety/data/latest.json');
  const incoming = await copy.readJSON('ai-safety/data/incident-register.json');
  assert(incoming.history.length > 0, 'The publication must provide an existing baseline.');
  incoming.history = [];
  delete incoming.previousAssessment;
  incoming.incidents = [];
  incoming.coverage = { status: 'healthy', lastCheckedAt: incoming.assessedAt, expectedSources: 2, checkedSources: 2 };
  await copy.writeJSON('ai-safety/data/incident-register.json', incoming);
  await assert.rejects(copy.sync(), (error) => /history|baseline|preserv/i.test(error.stderr || error.message));
  assert.equal(await copy.read('ai-safety/index.html'), originalHTML);
  assert.equal(await copy.read('ai-safety/data/latest.json'), originalFeed);
});

test('synchronisation rejects rewritten previous history even when the old identifier is retained', async (t) => {
  const copy = await isolatedSynchroniser(t);
  const incoming = await copy.readJSON('ai-safety/data/incident-register.json');
  assert(incoming.history.length > 0);
  incoming.history[0].tier = 1;
  incoming.history[0].label = 'Minimal';
  incoming.history[0].driverIds = [];
  await copy.writeJSON('ai-safety/data/incident-register.json', incoming);
  await assert.rejects(copy.sync(), (error) => /history|baseline|preserv/i.test(error.stderr || error.message));
});

test('actual synchronisation repairs legacy edition threat values from the preserved register', async (t) => {
  const copy = await isolatedSynchroniser(t);
  const register = await copy.readJSON('ai-safety/data/incident-register.json');
  const expected = state.threatPresentation(register, { now: register.assessedAt });
  const edition = await copy.readJSON('ai-safety/data/latest.json');
  edition.threat = { currentTier: 1, currentLabel: 'Minimal', status: 'legacy-default' };
  edition.metrics[0].value = '1 / 5';
  edition.metrics[4].value = 'Unscored';
  await copy.writeJSON('ai-safety/data/latest.json', edition);
  await copy.sync();
  const synchronised = await copy.readJSON('ai-safety/data/latest.json');
  const retained = await copy.readJSON('ai-safety/data/incident-register.json');
  assert.deepEqual(synchronised.threat, expected.threat);
  assert.deepEqual(synchronised.metrics[0], expected.metric);
  assert.deepEqual(synchronised.metrics[4], expected.confidenceMetric);
  assert.deepEqual(retained.history.slice(0, register.history.length), register.history);
  assert.deepEqual(retained.incidents, register.incidents);
});
