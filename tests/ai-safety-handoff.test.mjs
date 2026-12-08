import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
test('release payload preserves canonical bytes and hashes without publication claims',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'safety-handoff-'));const out=join(dir,'release');
 try{
  execFileSync(process.execPath,['scripts/prepare-ai-safety-release.mjs',out],{cwd:root});
  const m=JSON.parse(await readFile(join(out,'release-manifest.json'),'utf8'));
  assert.equal(m.kind,'prepared-not-published');assert.equal(m.publication.mirror,'not-verified');
  for(const f of m.files){const b=await readFile(join(out,'site',f.path));assert.equal(b.length,f.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);}
  assert.deepEqual(await readFile(join(out,'site/data/latest.json')),await readFile(new URL('ai-safety/data/latest.json',root)));
  const repeat=spawnSync(process.execPath,['scripts/prepare-ai-safety-release.mjs',out],{cwd:root});assert.notEqual(repeat.status,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('preparation refuses output inside checkout',()=>{const r=spawnSync(process.execPath,['scripts/prepare-ai-safety-release.mjs','..evil-output'],{cwd:root});assert.notEqual(r.status,0);});
test('dual verification refuses omitted and same-origin mirror',()=>{for(const url of ['', 'https://de-omega-point.com/ai-safety/']){const r=spawnSync(process.execPath,['scripts/verify-ai-safety-destinations.mjs'],{cwd:root,env:{...process.env,AI_SAFETY_MIRROR_URL:url}});assert.notEqual(r.status,0);}});

test('overdue repository blocks both probes before network access',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'stale-gate-'));
 try {
  const path=join(dir,'receipt.json');
  const feed=JSON.parse(await readFile(new URL('ai-safety/data/latest.json',root)));
  const future=Date.parse(feed.edition.publishedAt)+8*86400000;
  const mock=`globalThis.Date=class extends Date{constructor(...a){super(...(a.length?a:[${future}]))}};globalThis.fetch=()=>process.exit(99)`;
  const r=spawnSync(process.execPath,['scripts/verify-ai-safety-destinations.mjs'],{cwd:root,
   env:{...process.env,NODE_OPTIONS:'--import=data:text/javascript,'+encodeURIComponent(mock),
    AI_SAFETY_RECEIPT_PATH:path,AI_SAFETY_MIRROR_URL:'https://mirror.invalid/',AI_SAFETY_PUBLIC_URL:'https://main.invalid/'}});
  assert.equal(r.status,3,r.stderr.toString());
  const receipt=JSON.parse(await readFile(path));
  assert.equal(receipt.status,'incomplete');
  for(const name of ['main','mirror']){
   assert.equal(receipt.destinations[name].status,'failed');
   assert.equal(receipt.destinations[name].blocker,'stale-repository-before-fetch');
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('alert handling has a time budget and requires a retained current receipt',async()=>{
 const workflow=await readFile(new URL('.github/workflows/ai-safety-publication.yml',root),'utf8');
 assert.match(workflow,/ref: main/);
 assert.match(workflow,/if-no-files-found: error/);
 assert.match(workflow,/SECONDS >= 140/);
 assert.match(workflow,/timeout-minutes: 5/);
 assert.match(workflow,/timeout-minutes: 8/);
 assert.match(workflow,/feedSha256/);
 assert.match(workflow,/latest.json\?ref=main/);
 assert.ok(workflow.indexOf('if-no-files-found: error')<workflow.indexOf('feedSha256'));
 assert.ok(workflow.indexOf('feedSha256')<workflow.indexOf('gh issue close'));
});

test('December incident blocks at the Adelaide review boundary',async()=>{
 const feed=JSON.parse(await readFile(new URL('ai-safety/data/latest.json',root)));
 if(feed.edition.number!==22)return;
 for(const [iso,code] of [['2026-12-06T19:29:59Z',91],['2026-12-06T19:30:00Z',3],['2026-12-09T19:30:00Z',3]]){
  const mock=`globalThis.Date=class extends Date{constructor(...a){super(...(a.length?a:['${iso}']))}};globalThis.fetch=()=>process.exit(91)`;
  const r=spawnSync(process.execPath,['--import=data:text/javascript,'+encodeURIComponent(mock),'scripts/verify-ai-safety.mjs','public'],{cwd:root});
  assert.equal(r.status,code,r.stderr.toString());
  if(code===3)assert.match(r.stderr.toString(),/expected 2026-12-(07|10)/);
 }
});
