import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync, existsSync} from 'node:fs';
import {join} from 'node:path';

test('De-Movement has a home tab and a live portal entry',()=>{
  for(const file of ['app/page.tsx','index.html','404.html']){
    const page=readFileSync(file,'utf8');
    assert.equal(page.match(/href="\/de-movement\/">De-Movement<\/a>/g)?.length,2);
  }
  for(const file of ['public/apps/index.html','apps/index.html']){
    const [live,planned]=readFileSync(file,'utf8').split('id="planned"');
    assert.match(live,/href="\/de-movement\/"/);
    assert.doesNotMatch(planned,/De-Movement/);
  }
});

test('Static export matches the public app and local routes resolve',()=>{
  for(const path of readdirSync('public/de-movement',{recursive:true})){
    const file=join('de-movement',path);
    if(statSync(file).isFile())assert.deepEqual(readFileSync(file),readFileSync(join('public',file)),file);
  }
  const html=readFileSync('de-movement/index.html','utf8');
  for(const [,path] of html.matchAll(/(?:href|src)="([^"/#:]+[^":]*)"/g)){
    assert.ok(existsSync(join('de-movement',path)),path);
  }
  assert.ok(existsSync('de-movement/intake.html'));
});

test('Intake is reachable and keeps responses out of addresses and storage',()=>{
 const load=name=>readFileSync('de-movement/'+name,'utf8');
 for(const file of ['index.html','market-ready.js'])assert.match(load(file),/href="intake.html"/);
 const script=load('intake.js');
 assert.doesNotMatch(script,/localStorage|sessionStorage|fetch\(|&body=|@de-omega-point\.com/);
 assert.match(script,/clipboard.write/);
 assert.match(script,/window.print/);
});
