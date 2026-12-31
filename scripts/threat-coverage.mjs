import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Australia/Adelaide', dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23'
});
const families = ['acsc','aiid','cisa-kev','google','nhtsa','oecd-aim','sg'];
function instant(value) {
  assert(/(Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value)), 'Missing dated evidence');
  return Date.parse(value);
}

// Calendar arithmetic on Adelaide wall dates avoids fixed UTC offsets across DST.
export function reviewWindow(now) {
  const wall = clock.format(now);
  const date = new Date(wall.slice(0,10) + 'T00:00:00Z');
  const slot = () => date.toISOString().slice(0,10) + ' 06:00:00';
  while (![1,4].includes(date.getUTCDay()) || slot() > wall) date.setUTCDate(date.getUTCDate()-1);
  const start = slot();
  date.setUTCDate(date.getUTCDate() + (date.getUTCDay() === 1 ? 3 : 4));
  return {start, next:slot()};
}

export function verifyReview(r, now = new Date()) {
  const {start,next} = reviewWindow(now);
  const assessed = instant(r.assessedAt);
  const checked = t => clock.format(instant(t)) >= start && instant(t) <= assessed;
  assert(assessed <= now.getTime() && checked(r.assessedAt), 'Assessment outside current review window');
  assert.equal(clock.format(instant(r.reviewDue)), next, 'Incorrect next Adelaide review');
  assert.deepEqual(r.feeds.map(f=>f.id).sort(), families, 'Expected seven distinct monitored families');
  assert(r.coverage.status === 'healthy' && r.coverage.checkedSources === 7 && r.coverage.expectedSources === 7);
  for (const f of r.feeds) {
    assert(checked(f.lastSuccessfulCheckAt) && f.lastCheckedAt === f.lastSuccessfulCheckAt &&
      ['manually-reviewed','network-reviewed'].includes(f.status) && new URL(f.url).protocol === 'https:' &&
      f.note.trim() && f.checkedSourceIds.length && f.checkedSourceIds.every(id=>id.trim()), 'Incomplete review for '+f.id);
    if (f.id === 'cisa-kev') assert(/^[0-9a-f]{64}$/.test(f.catalogueSha256), 'Missing KEV catalogue digest');
  }
  assert.equal(instant(r.coverage.lastCheckedAt), Math.max(...r.feeds.map(f=>instant(f.lastCheckedAt))));
  for (const i of r.incidents) {
    assert(checked(i.lastVerifiedAt) && instant(i.reviewDue) === instant(r.reviewDue) &&
      i.sources.every(s=>checked(s.retrievedAt)), 'Incident needs review: '+i.id);
  }
  return {start,next,assessmentId:r.assessmentId,checked:7};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(verifyReview(JSON.parse(await readFile(new URL('../ai-safety/data/incident-register.json',import.meta.url)))));
}
