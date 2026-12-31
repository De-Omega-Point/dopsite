import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkFeed, checkPacket, requiredRoles, verifyLive } from '../scripts/check-ai-safety-package.mjs';

const feed = {
  edition: { number: 18, publishedAt: '2026-11-18T19:30:00Z', scheduledFor: '2026-11-18T19:30:00Z', displayDate:'Published 19 November 2026' },
  ...Object.fromEntries(['outlook','lead','reportRail','focusAreas','roboticsAssessment','humanAgencyTracker','methodology'].map(k => [k,{ value: true }])),
  voices: [], incidents: [], investigativeSummary:'Sourced summary.',
  report: {sections: Array.from({length:5},()=>({sourceIds:['source']}))},
  sources:[{id:'source'}]
};

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(),'package-test-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const manifest = {edition:18, feed:'latest.json', review:{editorial:'passed',visualBrand:'passed'}, artifacts:[]};
  await writeFile(join(dir,'latest.json'),JSON.stringify(feed));
  for(const role of requiredRoles(feed, [{role:'whitePaper'}])) {
    const visual = ['banner','infographic'].includes(role);
    const bytes = visual ? Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001000000000000000000','hex') : Buffer.from(role);
    if(role === 'infographic') bytes[19] = 2;
    const file = role + (visual ? '.png' : '.md');
    await writeFile(join(dir,file),bytes);
    manifest.artifacts.push({role,file,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  const path = join(dir,'manifest.json');
  const save = () => writeFile(path,JSON.stringify(manifest));
  await save();
  return {dir,path,manifest,save};
}

test('rejects missing feed sections, draft status and unmapped sources', () => {
  assert.throws(() => checkFeed({...feed,reportRail:null},18), /reportRail/);
  assert.throws(() => checkFeed({...feed,editorialStatus:'Draft candidate'},18), /Draft/);
  assert.throws(() => checkFeed({...feed,sources:[]},18), /source mapping/);
});
test('Thursday preflight verifies six distinct artifacts but does not claim publication', async t => {
  const {path} = await fixture(t);
  assert.equal((await checkPacket(path)).publicationVerified,false);
});
test('refuses a changed or missing artifact', async t => {
  const {path,dir,manifest,save} = await fixture(t);
  await writeFile(join(dir,'report.md'),'changed');
  await assert.rejects(checkPacket(path),/altered artifact|altered or duplicated/);
  manifest.artifacts.pop();
  await save();
  await assert.rejects(checkPacket(path),/Incomplete or unexpected artifact manifest/);
});
test('requires exact edition feed and matching HTML at both destinations', async t => {
  const {path} = await fixture(t);
  const packet = await checkPacket(path);
  const live = async url => url.pathname.endsWith('.json') ?
    Response.json(feed) : new Response('Published 19 November 2026 "datePublished": "2026-11-19"');
  const result = await verifyLive(path,packet,live);
  assert.equal(result.publicationVerified,true);
  assert.equal(result.receipts.length,2);
  assert.equal(new Set(result.receipts.map(receipt => receipt.target)).size,2);
  await assert.rejects(verifyLive(path,packet,async url => url.host.endsWith('chatgpt.site') ?
    Response.json({edition:{number:17}}) : live(url)),/does not match/);
});

test('Adelaide Monday accepts a continuity note without demanding a podcast', async t => {
  const {path,dir,manifest,save} = await fixture(t);
  const monday = {...feed, edition:{...feed.edition,scheduledFor:'2026-11-22T19:30:00Z'}};
  await writeFile(join(dir,'latest.json'),JSON.stringify(monday));
  manifest.artifacts = manifest.artifacts.filter(a => a.role !== 'podcastSynthesis');
  manifest.artifacts.find(a => a.role === 'whitePaper').role = 'researchContinuity';
  await save();
  assert.equal((await checkPacket(path)).packageChecked,true);
  manifest.artifacts.push({...manifest.artifacts.find(a => a.role === 'researchContinuity'),role:'whitePaper'});
  await save();
  await assert.rejects(checkPacket(path),/one standalone white paper or research continuity note/);
});
test('Thursday rejects missing podcast and ambiguous schedule timestamps', async t => {
  const {path,manifest,save} = await fixture(t);
  manifest.artifacts = manifest.artifacts.filter(a => a.role !== 'podcastSynthesis');
  await save();
  await assert.rejects(checkPacket(path),/Incomplete or unexpected artifact manifest/);
  assert.throws(() => requiredRoles({...feed,edition:{...feed.edition,scheduledFor:'2026-11-19T06:00:00'}},manifest.artifacts),/invalid zoned/);
});

import { mkdir } from 'node:fs/promises';
import { checkHandoff } from '../scripts/check-ai-safety-handoff.mjs';

test('reject draft metadata in the canonical publication manifest', () => {
  assert.throws(() => checkFeed({...feed, publicationManifest:{editorialStatus:'Draft'}},18), /Draft/);
});

test('handoff matches the scheduled slot, editorial files and exact site bytes', async t => {
  const {dir,manifest}=await fixture(t);
  const preparedDir=join(dir,'prepared');
  await mkdir(join(preparedDir,'site','data'),{recursive:true});
  const hash=b=>createHash('sha256').update(b).digest('hex');
  const files=[];
  await writeFile(join(dir,'release-manifest.json'),JSON.stringify(manifest));
  await writeFile(join(dir,'website.html'),'Sample report');
  for(const [path,data] of [['data/latest.json',JSON.stringify(feed)],['index.html','Sample report']]){
    await writeFile(join(preparedDir,'site',path),data);
    files.push({path,bytes:Buffer.byteLength(data),sha256:hash(data)});
  }
  await writeFile(join(preparedDir,'release-manifest.json'),JSON.stringify({
    schemaVersion:1,kind:'prepared-not-published',edition:feed.edition,files,payloadSha256:hash(JSON.stringify(files))
  }));
  const args={editorialDir:dir,preparedDir,expectedEdition:18,expectedScheduledFor:feed.edition.scheduledFor};
  assert.equal((await checkHandoff(args)).publicationVerified,false);
  await assert.rejects(checkHandoff({...args,expectedScheduledFor:'2026-11-25T19:30:00Z'}),/different scheduled/);
  await writeFile(join(dir,'website.html'),'Mismatched report');
  await assert.rejects(checkHandoff(args),/Prepared HTML/);
});
