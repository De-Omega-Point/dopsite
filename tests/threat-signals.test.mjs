import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {collect, parseCatalogue, processCatalogue, MAX_BYTES, SOURCES} from '../scripts/collect-threat-signals.mjs';

const T1 = '2026-12-12T01:00:00Z', T2 = '2026-12-12T02:00:00Z';
const entry = (cveID, product = 'Example Gateway') => ({cveID, vendorProject: 'Fixture Vendor', product,
  vulnerabilityName: 'Fictional test vulnerability', shortDescription: 'Offline test data only.',
  requiredAction: 'Apply the fictional test remedy.', dateAdded: '2026-12-01', dueDate: '2026-12-20'});
const catalogue = (...vulnerabilities) => ({catalogVersion: 'fixture-1', dateReleased: T1, count: vulnerabilities.length, vulnerabilities});
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'threat-signals-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const kevFile = join(dir, 'input.json'), outputDir = join(dir, 'output');
  await writeFile(kevFile, JSON.stringify(catalogue(entry('CVE-2026-900001'))));
  return {kevFile, outputDir, products: ['Example Gateway'], now: T1};
}
const load = (options, name) => readFile(join(options.outputDir, `${name}.json`), 'utf8');

test('bootstrap filters exact product words; unrelated entries are not AI incidents', () => {
  const c = parseCatalogue(JSON.stringify(catalogue(entry('CVE-2026-900001'), entry('CVE-2026-900002', 'Mail Server'))));
  const queue = processCatalogue(c, {products: ['Example Gateway'], now: T1});
  assert.equal(queue.mode, 'bootstrap'); assert.equal(queue.matchedCount, 1);
  assert.equal(queue.candidates[0].id, 'kev:CVE-2026-900001');
  assert.equal(queue.candidates[0].exposureStatus, 'keyword-match-only');
  assert.equal(processCatalogue(c, {products: ['AI'], now: T1}).matchedCount, 0);
  assert.match(queue.note, /not evidence of low risk/);
});
test('modified values create a stable-ID changed candidate and reset review', () => {
  const c = catalogue(entry('CVE-2026-900001')), first = processCatalogue(c, {products: ['Example Gateway'], now: T1});
  first.candidates[0].reviewStatus = 'reviewed';
  c.vulnerabilities[0].requiredAction = 'New fictional remedy.';
  const next = processCatalogue(c, {products: ['Example Gateway'], previous: first, now: T2});
  assert.deepEqual(next.changes, [{id: 'kev:CVE-2026-900001', type: 'changed'}]);
  assert.equal(next.candidates[0].firstSeenAt, T1); assert.equal(next.candidates[0].updatedAt, T2);
  assert.equal(next.candidates[0].reviewStatus, 'pending');
});
test('unchanged offline runs preserve candidate file and report zero changes', async t => {
  const options = await fixture(t); await collect(options); const before = await load(options, 'candidates');
  const health = await collect({...options, now: T2});
  assert.equal(health.unchanged, true); assert.equal(health.changesThisRun, 0);
  assert.equal(await load(options, 'candidates'), before);
});
test('no exposure inventory skips requests and makes no reassuring assessment', async t => {
  const options = await fixture(t); let requested = false;
  const health = await collect({...options, kevFile: undefined, products: [], fetchImpl: async () => { requested = true; }});
  assert.equal(requested, false); assert.equal(health.status, 'skipped'); assert.equal(health.lastSuccessAt, null);
  const queue = JSON.parse(await load(options, 'candidates'));
  assert.equal(queue.mode, 'no-exposure-inventory'); assert.equal(queue.candidates.length, 0);
  assert.equal(queue.tier, undefined);
});
test('both source failures preserve cache, queue and last successful check', async t => {
  const options = await fixture(t); await collect(options);
  const queue = await load(options, 'candidates'), cache = await load(options, 'cache');
  await assert.rejects(collect({...options, kevFile: undefined, now: T2, fetchImpl: async () => { throw Error('Offline fixture failure'); }}), /Both official KEV sources failed/);
  assert.equal(await load(options, 'candidates'), queue); assert.equal(await load(options, 'cache'), cache);
  const health = JSON.parse(await load(options, 'source-health'));
  assert.equal(health.status, 'failed'); assert.equal(health.lastAttemptAt, T2); assert.equal(health.lastSuccessAt, T1);
  assert.equal(health.lastSuccessMode, 'offline-fixture'); assert.equal(health.lastNetworkSuccessAt, null);
  assert.equal(health.attempts.length, 2);
});
test('conditional HTTP 304 uses the cache without changing review work', async t => {
  const options = await fixture(t); const body = await readFile(options.kevFile, 'utf8');
  await collect({...options, kevFile: undefined, fetchImpl: async () => new Response(body, {headers: {'etag': 'fixture-etag', 'last-modified': T1}})});
  const before = await load(options, 'candidates');
  const health = await collect({...options, kevFile: undefined, now: T2, fetchImpl: async (url, request) => {
    assert.equal(url, SOURCES[0]); assert.equal(request.headers['If-None-Match'], 'fixture-etag');
    assert.equal(request.headers['If-Modified-Since'], T1); return new Response(null, {status: 304});
  }});
  assert.equal(health.unchanged, true); assert.equal(await load(options, 'candidates'), before);
});
test('malformed and oversize content fail without replacing valid state', async t => {
  assert.throws(() => parseCatalogue('{'), SyntaxError);
  assert.throws(() => parseCatalogue(' '.repeat(MAX_BYTES + 1)), /exceeds/);
  assert.throws(() => parseCatalogue(JSON.stringify({...catalogue(entry('CVE-2026-900001')), count: 5})), /schema/);
  const invalidDate = catalogue(entry('CVE-2026-900001')); invalidDate.vulnerabilities[0].dateAdded = '2026-02-31';
  assert.throws(() => parseCatalogue(JSON.stringify(invalidDate)), /date/);
  const options = await fixture(t); await collect(options); const cache = await load(options, 'cache');
  await writeFile(options.kevFile, '{bad json');
  await assert.rejects(collect({...options, now: T2}), SyntaxError);
  assert.equal(await load(options, 'cache'), cache);
});
test('upstream absence retains previous review evidence without claiming resolution', () => {
  const first = processCatalogue(catalogue(entry('CVE-2026-900001')), {products: ['Example Gateway'], now: T1});
  const next = processCatalogue(catalogue(), {products: ['Example Gateway'], previous: first, now: T2});
  assert.equal(next.matchedCount, 0); assert.equal(next.candidates.length, 1);
  assert.equal(next.candidates[0].inCurrentWatchlist, false); assert.equal(next.candidates[0].reviewStatus, 'pending');
});
test('primary failure uses only the official fallback and records provenance', async t => {
  const options = await fixture(t), body = await readFile(options.kevFile, 'utf8'), requested = [];
  const health = await collect({...options, kevFile: undefined, fetchImpl: async url => {
    requested.push(url); return url === SOURCES[0] ? new Response('Unavailable', {status: 503}) : new Response(body);
  }});
  assert.deepEqual(requested, SOURCES); assert.equal(health.sourceUrl, SOURCES[1]);
  assert.equal(health.lastSuccessMode, 'network'); assert.equal(health.lastNetworkSuccessAt, T1);
});
test('request deadlines abort each source and leave the prior queue intact', async t => {
  const options = await fixture(t); await collect(options); const before = await load(options, 'candidates');
  await assert.rejects(collect({...options, kevFile: undefined, timeoutMs: 5, fetchImpl: async (_, {signal}) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('Fixture timeout')), {once: true}))}), /Both official/);
  assert.equal(await load(options, 'candidates'), before);
});
test('restoring a watchlist after an inventory-free run rematches cached content', async t => {
  const options = await fixture(t); await collect(options);
  await collect({...options, products: [], now: T2});
  assert.equal(JSON.parse(await load(options, 'candidates')).matchedCount, 0);
  const health = await collect({...options, now: T2});
  assert.equal(health.unchanged, false); assert.equal(health.matchedCount, 1);
});
