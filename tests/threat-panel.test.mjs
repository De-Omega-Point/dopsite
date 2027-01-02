import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { actionKey, formatThreatTime, getProfileChoices, renderThreatPanel } from '../ai-safety/threat-panel.mjs';
import { buildActionExport, createLocalStore, sanitiseLocalState, THREAT_LOCAL_KEY } from '../ai-safety/threat-panel.js';

const now = '2026-12-12T02:00:00Z';
function fixture() {
  return {
    schemaVersion: 1, ruleVersion: 'dop-threat-v1', assessmentId: 'panel-test',
    scope: { id: 'test-scope', label: 'Test monitored scope', description: 'A scoped test assessment.' },
    assessedAt: '2026-12-12T01:00:00Z', reviewDue: '2026-12-13T01:00:00Z',
    coverage: { status: 'partial', lastCheckedAt: '2026-12-12T01:00:00Z', expectedSources: 3, checkedSources: 2 },
    incidents: [{
      id: 'incident-1', title: 'A reviewed incident', summary: 'A material issue is documented.', domain: 'AI agents', tags: ['AI agents'], tools: ['Example tool'],
      firstSeenAt: '2026-12-11T01:00:00Z', lastVerifiedAt: '2026-12-12T01:00:00Z',
      status: 'active', evidenceStatus: 'verified', confidence: 'moderate', severity: 'material', breadth: 'isolated', operationalRelevance: 'potential',
      action: 'Check whether the affected tool is in use.',
      known: ['The published report identifies the affected configuration.'], unknown: ['Your organisation’s exposure is unknown.'],
      sources: [{ id: 'source-1', url: 'https://example.org/report', title: 'Original report', publisher: 'Example publisher', publishedAt: '2026-12-11', lineageId: 'source-1' }],
      actions: [{ id: 'check-use', title: 'Check the deployed tool.', ownerRole: 'Workflow owner', verification: 'Record the installed version and result.' }]
    }]
  };
}

test('five levels retain one highlighted LAST VERIFIED snapshot and useful no-JavaScript content', () => {
  const html = renderThreatPanel(fixture(), { now });
  assert.equal((html.match(/data-tier="/g) || []).length, 5);
  assert.equal((html.match(/class="tp-level current"/g) || []).length, 1);
  assert.match(html, /data-tier="3" class="tp-level current"/);
  assert.match(html, />LAST VERIFIED<\/em>/);
  assert.match(html, /Published assessment snapshot/);
  assert.doesNotMatch(html, />CURRENT<\/em>|Within review window/);
  assert.match(html, /Check the deployed tool\./);
  assert.match(html, /https:\/\/example.org\/report/);
  assert.match(html, /<noscript>/);
  for (const control of html.match(/<(?:input|textarea|button)\b[^>]*>/g) || []) assert.match(control, /\bdisabled\b/);
});

test('only an interactive fresh assessment shows CURRENT and enables local controls', () => {
  const html = renderThreatPanel(fixture(), { now, interactive: true });
  assert.match(html, />CURRENT<\/em>/);
  assert.match(html, /Within review window/);
  for (const control of html.match(/<(?:input|textarea|button)\b[^>]*>/g) || []) assert.doesNotMatch(control, /\bdisabled\b/);
});

test('a date-only source date never acquires an invented publication time', () => {
  assert.equal(formatThreatTime('2026-12-03'), '3 Dec 2026');
  assert.doesNotMatch(formatThreatTime('2026-12-03'), /AM|PM|am|pm|10:30|ACDT/);
  assert.match(formatThreatTime(now), /12 Dec 2026/);
});

test('profile choices prefer use cases over incidental topic or country tags', () => {
  const register = fixture();
  register.incidents[0].tags = ['Australia', 'cyber'];
  register.incidents[0].useCaseTags = ['business operations', 'cloud administration'];
  assert.deepEqual(getProfileChoices(register), ['business operations', 'cloud administration']);
});

test('coverage history and human-control details are available with safe links and text', () => {
  const register = fixture();
  register.feeds = [{ id: 'agency', name: 'Agency feed', url: 'https://example.org/feed', status: 'manually-reviewed', mode: 'manual-review', lastCheckedAt: now, note: 'No unattended connection.' }];
  register.history = [{ id: 'initial', assessedAt: now, previousTier: null, tier: 3, label: 'Moderate', confidence: 'moderate', coverage: 'partial', ruleVersion: 'dop-threat-v1', reason: 'Reviewed evidence established material pressure.', driverIds: ['incident-1'] }];
  Object.assign(register.incidents[0], { intervention: 'Ask the workflow owner to pause the run.', fallback: 'Use the tested manual route.', correction: 'Record the correction and its evidence.' });
  const html = renderThreatPanel(register, { now });
  assert.match(html, /Source coverage and assessment history/);
  assert.match(html, /No unattended connection\./);
  assert.match(html, /Initial assessment\./);
  assert.match(html, /Use the tested manual route\./);
});

test('stale or failed updates retain the last tier without a CURRENT claim', () => {
  for (const options of [{ now: '2026-12-14T01:00:00Z' }, { now, feedError: true }]) {
    const html = renderThreatPanel(fixture(), { ...options, interactive: true });
    assert.match(html, /data-tier="3" class="tp-level current"/);
    assert.match(html, />LAST VERIFIED<\/em>/);
    assert.doesNotMatch(html, />CURRENT<\/em>/);
    assert.match(html, /Last verified assessment/);
  }
});

test('unavailable coverage cannot show the existing tier as current', () => {
  const register = fixture(); register.coverage.status = 'unavailable';
  const html = renderThreatPanel(register, { now, interactive: true });
  assert.match(html, />LAST VERIFIED<\/em>/);
  assert.match(html, /Source coverage unavailable/);
  assert.doesNotMatch(html, />CURRENT<\/em>/);
});

test('urgent uncertain concern remains visible before the expandable evidence panel', () => {
  const register = fixture();
  register.incidents[0].evidenceStatus = 'uncertain'; register.incidents[0].severity = 'critical';
  const html = renderThreatPanel(register, { now });
  assert.match(html, /Assessment pending/);
  assert.match(html, /Urgent checks/);
  assert(html.indexOf('class="tp-urgent"') < html.indexOf('id="tp-evidence"'));
  assert.doesNotMatch(html, /class="tp-level current"/);
});

test('closing a record without supported resolution retains its action checklist', () => {
  const register = fixture(); register.incidents[0].status = 'resolved';
  const html = renderThreatPanel(register, { now });
  assert.match(html, /data-tp-action-group="incident-1"/);
  assert.match(html, /Check the deployed tool\./);
});

test('untrusted evidence and local notes are escaped; invalid URLs never become links', () => {
  const register = fixture();
  register.incidents[0].title = '<img src=x onerror="alert(1)">';
  register.incidents[0].known = ['<script>alert(2)</script>'];
  register.incidents[0].sources[0].title = '<svg onload="alert(3)">';
  const key = actionKey(register.incidents[0], register.incidents[0].actions[0]);
  const localState = sanitiseLocalState({ schemaVersion: 1, profile: { tags: [], tools: [] }, actions: { [key]: { owner: '"><script>alert(4)</script>', notes: '</textarea><script>alert(5)</script>' } } });
  const html = renderThreatPanel(register, { now, localState });
  assert.doesNotMatch(html, /<script|<img|<svg/);
  assert.match(html, /&lt;img/);
  assert.match(html, /&lt;\/textarea&gt;/);
  register.incidents[0].sources[0].url = 'javascript:alert(6)';
  assert.doesNotMatch(renderThreatPanel(register, { now }), /href="javascript:|class="tp-level current"/);
});

test('null or malformed register fails closed into an explanatory assessment state', () => {
  for (const register of [null, { incidents: [null] }, {}]) {
    const html = renderThreatPanel(register, { now });
    assert.match(html, /Assessment pending/);
    assert.doesNotMatch(html, /class="tp-level current"/);
  }
});

test('changed action instructions cannot inherit an old completed checkbox', () => {
  const register = fixture(); const incident = register.incidents[0]; const action = incident.actions[0];
  const key = actionKey(incident, action);
  const state = sanitiseLocalState({ schemaVersion: 1, actions: { [key]: { completed: true, completedAt: now } } });
  action.title = 'Perform a materially different check.';
  assert.notEqual(actionKey(incident, action), key);
  const html = renderThreatPanel(register, { now, localState: state });
  assert.doesNotMatch(html, /data-tp-field="completed" checked/);
});

test('blocked writes keep the action in memory and explain that persistence failed', () => {
  const store = createLocalStore({ getItem() { return null; }, setItem() { throw new Error('Quota blocked'); }, removeItem() {} });
  store.state.profile.tags.push('AI agents');
  assert.equal(store.save(), false);
  assert.deepEqual(store.state.profile.tags, ['AI agents']);
  assert.match(store.status, /only in this open page/);
  assert.match(store.status, /could not save/);
});

test('corrupt saved state is not silently overwritten and reset touches only this panel key', () => {
  const calls = [];
  const store = createLocalStore({ getItem() { return '{bad json'; }, setItem() { calls.push('write'); }, removeItem(key) { calls.push(key); } });
  store.state.profile.tags.push('AI agents');
  store.save();
  assert.deepEqual(calls, []);
  assert.equal(store.reset(), true);
  assert.deepEqual(calls, [THREAT_LOCAL_KEY]);
  assert.deepEqual(store.state.profile.tags, []);
});

test('action export identifies the assessed scope and distinguishes completion from risk reduction', () => {
  const register = fixture();
  const action = register.incidents[0].actions[0];
  const key = actionKey(register.incidents[0], action);
  const state = sanitiseLocalState({ schemaVersion: 1, profile: { tags: ['AI agents'], tools: ['Example tool'] }, actions: { [key]: { completed: true, completedAt: now, owner: 'Local owner', notes: 'Checked version.' } } });
  const result = buildActionExport(register, state, now);
  assert.equal(result.assessment.id, 'panel-test');
  assert.equal(result.actions[0].completed, true);
  assert.equal(result.actions[0].owner, 'Local owner');
  assert.match(result.actions[0].evidenceStatus, /risk reduction not independently verified/);
  assert.match(result.note, /does not change/);
});

// The component must own its layout, even if the Observatory stylesheet changes.
test('threat scale owns its grid, wrapping and print selection styles', () => {
  const css = readFileSync(new URL('../ai-safety/threat-panel.css', import.meta.url), 'utf8');
  const list = css.match(/#threat-levels \.threat-list\s*\{([^}]+)\}/)?.[1];
  const row = css.match(/#threat-levels \.threat-list > div\s*\{([^}]+)\}/)?.[1];
  const cells = css.match(/#threat-levels \.threat-list > div > \*\s*\{([^}]+)\}/)?.[1];
  assert.match(list || '', /display:\s*grid\b/);
  assert.match(row || '', /display:\s*grid\b/);
  assert.match(row || '', /grid-template-columns:[^;]*minmax\(0,\s*1fr\)/);
  assert.match(cells || '', /min-width:\s*0\b/);
  assert.match(cells || '', /overflow-wrap:\s*anywhere\b/);
  const print = css.slice(css.indexOf('@media print'));
  assert.match(print, /#threat-levels \.threat-list > div,[\s\S]*?break-inside:\s*avoid/);
  assert.match(print, /#threat-levels \.threat-list \.current\s*\{[^}]*border-color:\s*#111/);
});
