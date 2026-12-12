#!/usr/bin/env node
// Read remote evidence; write a local review queue only. Never changes a threat rating.
import {readFile, writeFile, mkdir, rename, stat} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

export const SOURCES = [
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
  'https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json',
];
export const MAX_BYTES = 5 * 1024 * 1024;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NOTE = 'Review candidates only. A keyword match does not establish asset exposure or an AI incident. No matches is not evidence of low risk.';
const hash = (value) => createHash('sha256').update(value).digest('hex');
const normalise = (value) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const stable = (value) => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function productKeywords(values = []) {
  if (!Array.isArray(values) || values.length > 50 || values.some(v => typeof v !== 'string' || v.length > 100)) throw Error('Supply at most 50 product keywords, each no longer than 100 characters.');
  const result = [...new Set(values.map(normalise).filter(Boolean))].sort();
  if (result.some(v => v.length < 2)) throw Error('Product keywords must contain at least two characters.');
  return result;
}

export function parseCatalogue(text) {
  if (Buffer.byteLength(text) > MAX_BYTES) throw Error('Catalogue exceeds the 5 MiB limit.');
  const c = JSON.parse(text);
  if (!c || typeof c.catalogVersion !== 'string' || !c.catalogVersion || typeof c.dateReleased !== 'string' || !Number.isFinite(Date.parse(c.dateReleased)) || !Array.isArray(c.vulnerabilities) || !Number.isInteger(c.count) || c.count !== c.vulnerabilities.length || c.count > 20000) throw Error('Invalid KEV catalogue schema/count.');
  const ids = new Set();
  for (const entry of c.vulnerabilities) {
    if (!entry || !/^CVE-\d{4}-\d{4,}$/.test(entry.cveID) || ids.has(entry.cveID)) throw Error('Invalid or duplicate CVE identifier.');
    for (const key of ['vendorProject', 'product', 'vulnerabilityName', 'shortDescription', 'requiredAction', 'dateAdded', 'dueDate']) {
      if (typeof entry[key] !== 'string' || !entry[key].trim() || entry[key].length > 20000) throw Error(`Invalid KEV field: ${key}.`);
    }
    for (const key of ['dateAdded', 'dueDate']) if (!validDate(entry[key])) throw Error(`Invalid KEV date: ${key}.`);
    ids.add(entry.cveID);
  }
  return c;
}

export function processCatalogue(catalogue, {products = [], previous = null, now = new Date().toISOString(), sourceMode = 'network'} = {}) {
  const keywords = productKeywords(products), old = new Map((previous?.candidates || []).map(c => [c.id, c]));
  const candidates = [], changes = [];
  for (const entry of catalogue.vulnerabilities) {
    const haystack = ` ${normalise(`${entry.vendorProject} ${entry.product}`)} `;
    const matches = keywords.filter(word => haystack.includes(` ${word} `));
    if (!matches.length) continue;
    const id = `kev:${entry.cveID}`, entryHash = hash(stable(entry)), prior = old.get(id);
    const changed = !prior || prior.entryHash !== entryHash;
    const candidate = {...prior, id, cveID: entry.cveID, product: entry.product, vendor: entry.vendorProject,
      title: entry.vulnerabilityName, description: entry.shortDescription, requiredAction: entry.requiredAction,
      dateAdded: entry.dateAdded, dueDate: entry.dueDate, sourceEntry: entry, entryHash,
      sourceLineage: 'cisa-kev', sourceUrl: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog', sourceMode,
      matchedProducts: matches, exposureStatus: 'keyword-match-only', inCurrentWatchlist: true,
      firstSeenAt: prior?.firstSeenAt || now, updatedAt: changed ? now : prior.updatedAt,
      changeType: changed ? (prior ? 'changed' : 'new') : prior.changeType,
      reviewStatus: changed ? 'pending' : prior.reviewStatus};
    candidates.push(candidate); old.delete(id);
    if (changed) changes.push({id, type: candidate.changeType});
  }
  // Preserve older review work, but mark it out of the current matching set. Absence is not resolution.
  for (const prior of old.values()) candidates.push({...prior, inCurrentWatchlist: false});
  return {schemaVersion: 1, source: 'cisa-kev', sourceMode, products: keywords, generatedAt: now,
    mode: !keywords.length ? 'no-exposure-inventory' : previous ? 'incremental' : 'bootstrap',
    note: NOTE, countMeaning: 'New means new to this local review queue, not a new exploitation event.',
    matchedCount: candidates.filter(c => c.inCurrentWatchlist).length, changes, candidates};
}

async function jsonFile(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
async function save(path, value) {
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`); await rename(temp, path);
}
async function limitedBody(response) {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw Error('Catalogue exceeds the 5 MiB limit.');
  if (!response.body) throw Error('Empty catalogue response.');
  const reader = response.body.getReader(), chunks = []; let bytes = 0;
  while (true) {
    const {done, value} = await reader.read(); if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) { await reader.cancel(); throw Error('Catalogue exceeds the 5 MiB limit.'); }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function retrieve(cache, {fetchImpl, timeoutMs}, attempts) {
  for (const url of SOURCES) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = {'Accept': 'application/json', 'User-Agent': 'De-Omega-Point-Threat-Review/1.0 (+https://de-omega-point.com/ai-safety/)'};
      if (cache?.sourceUrl === url) {
        if (cache.etag) headers['If-None-Match'] = cache.etag;
        if (cache.lastModified) headers['If-Modified-Since'] = cache.lastModified;
      }
      const response = await fetchImpl(url, {headers, signal: controller.signal, redirect: 'error'});
      if (response.status === 304 && cache?.sourceUrl === url && cache.catalogue) {
        attempts.push({url, status: 'not-modified'}); return {...cache, notModified: true};
      }
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const text = await limitedBody(response), bodyHash = hash(text);
      const catalogue = bodyHash === cache?.hash ? cache.catalogue : parseCatalogue(text);
      attempts.push({url, status: 'success'});
      return {sourceUrl: url, hash: bodyHash, catalogue, etag: response.headers.get('etag'), lastModified: response.headers.get('last-modified')};
    } catch (e) { attempts.push({url, status: 'failed', error: String(e.message).slice(0, 300)}); }
    finally { clearTimeout(timer); controller.abort(); }
  }
  throw Error('Both official KEV sources failed; the previous review queue and cache were preserved.');
}

export async function collect({outputDir = resolve(ROOT, 'work/threat-signals'), kevFile, products,
  registerPath = resolve(ROOT, 'ai-safety/data/incident-register.json'), fetchImpl = globalThis.fetch,
  timeoutMs = 10000, now = new Date().toISOString()} = {}) {
  const dir = resolve(outputDir);
  for (const name of ['ai-safety', 'public', 'dist', '.git']) {
    const protectedPath = resolve(ROOT, name);
    if (dir === protectedPath || dir.startsWith(`${protectedPath}/`)) throw Error('Review output cannot be written into a published or Git metadata directory.');
  }
  await mkdir(dir, {recursive: true});
  const path = name => resolve(dir, `${name}.json`), attempts = [];
  const priorHealth = await jsonFile(path('source-health'));
  const health = {schemaVersion: 1, source: 'cisa-kev', lastAttemptAt: now, lastSuccessAt: priorHealth?.lastSuccessAt || null,
    lastSuccessMode: priorHealth?.lastSuccessMode || null, lastNetworkSuccessAt: priorHealth?.lastNetworkSuccessAt || null,
    status: 'failed', sourceMode: kevFile ? 'offline-fixture' : 'network', unattended: false, attempts, note: NOTE};
  try {
    const cache = await jsonFile(path('cache')), previous = await jsonFile(path('candidates'));
    if (cache) {
      if (cache.schemaVersion !== 1 || !/^[a-f0-9]{64}$/.test(cache.hash) || !Array.isArray(cache.products)) throw Error('Invalid local cache; preserve it for inspection before retrying.');
      parseCatalogue(JSON.stringify(cache.catalogue));
    }
    if (products === undefined) {
      const register = await jsonFile(registerPath);
      products = (register?.incidents || []).filter(i => i.evidenceStatus === 'verified' && i.review?.reviewedAt).flatMap(i => i.tools || []);
    }
    const keywords = productKeywords(products);
    if (!keywords.length) {
      await save(path('candidates'), processCatalogue({vulnerabilities: []}, {products: [], previous, now, sourceMode: health.sourceMode}));
      Object.assign(health, {status: 'skipped', reason: 'No product watchlist or reviewed incident tools; no source request was made.'});
      await save(path('source-health'), health); return health;
    }
    let result;
    if (kevFile) {
      if ((await stat(kevFile)).size > MAX_BYTES) throw Error('Catalogue exceeds the 5 MiB limit.');
      const text = await readFile(kevFile, 'utf8');
      result = {sourceUrl: `file:${resolve(kevFile)}`, hash: hash(text), catalogue: parseCatalogue(text), etag: null, lastModified: null};
    } else result = await retrieve(cache, {fetchImpl, timeoutMs}, attempts);
    const unchanged = Boolean(cache && result.hash === cache.hash && cache.sourceMode === health.sourceMode && JSON.stringify(keywords) === JSON.stringify(cache.products) && JSON.stringify(keywords) === JSON.stringify(previous?.products));
    const queue = unchanged ? previous : processCatalogue(result.catalogue, {products: keywords, previous, now, sourceMode: health.sourceMode});
    if (!unchanged) await save(path('candidates'), queue);
    await save(path('cache'), {schemaVersion: 1, ...result, sourceMode: health.sourceMode, products: keywords, fetchedAt: now});
    Object.assign(health, {status: 'success', lastSuccessAt: now, lastSuccessMode: health.sourceMode,
      lastNetworkSuccessAt: kevFile ? health.lastNetworkSuccessAt : now, sourceUrl: result.sourceUrl,
      catalogueReleasedAt: result.catalogue.dateReleased, catalogueVersion: result.catalogue.catalogVersion,
      unchanged, products: keywords, matchedCount: queue.matchedCount, changesThisRun: unchanged ? 0 : queue.changes.length});
    await save(path('source-health'), health); return health;
  } catch (e) {
    health.error = String(e.message).slice(0, 500); await save(path('source-health'), health); throw e;
  }
}

function argumentsFor(argv) {
  const options = {}, names = {'--output-dir': 'outputDir', '--kev-file': 'kevFile', '--register': 'registerPath', '--products': 'products'};
  for (let i = 0; i < argv.length; i++) {
    const name = names[argv[i]];
    if (!name || argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw Error('Usage: node scripts/collect-threat-signals.mjs [--products "Product,Vendor Product"] [--kev-file file.json] [--register file.json] [--output-dir work/threat-signals]');
    const value = argv[++i]; options[name] = name === 'products' ? value.split(',') : value;
  }
  return options;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await collect(argumentsFor(process.argv.slice(2))), null, 2)); }
  catch (e) { console.error(`Threat signal collection failed: ${e.message}`); process.exitCode = 1; }
}
