import test from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {exportMovement} from './movement-export.mjs';

test('Pages uses the checked export and preserves both entry points',async t=>{
  const root=await mkdtemp(join(tmpdir(),'dm-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  for(const path of ['de-movement','public/de-movement']) await cp(path,join(root,path),{recursive:true});
  assert.match(await readFile('scripts/export-github-pages.mjs','utf8'),/await exportMovement\(projectRoot\)/);
  await exportMovement(root);
  const read=name=>readFile(join(root,'de-movement',name),'utf8');
  assert.match(await read('index.html'),/community\.html/);
  const training=await read('training.html');
  for(const marker of ['member-workspace" hidden','member-entry.js','yoga-progress','yoga-week.js']) assert.ok(training.includes(marker));
  assert.doesNotMatch(training,/src="app.js"/);
  assert.match(await read('intake-direct.js'),/!inviteWellFormed \|\| !googleAction/);
  const worker=await read('sw.js');
  await writeFile(join(root,'public/de-movement/sw.js'),'stale');
  await assert.rejects(exportMovement(root),/mismatch in sw.js/);
  assert.equal(await read('sw.js'),worker);
  await writeFile(join(root,'public/de-movement/sw.js'),worker);
  await rm(join(root,'public/de-movement/yoga-week.js'));
  await assert.rejects(exportMovement(root),/ENOENT.*yoga-week/);
});
