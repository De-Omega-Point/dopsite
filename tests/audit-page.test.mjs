import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page = readFileSync('ai-visibility/index.html','utf8');
test('public homepage links directly to the audit page',()=>{
 for(const path of ['index.html','app/page.tsx']) assert.match(readFileSync(path,'utf8'),/href="\/ai-visibility\/"/);
 assert.ok(!page.includes('chatgpt.site'));
});
test('requests are separate, addressed and prefilled',()=>{
 const links = [...page.matchAll(/href="(mailto:[^"]+\?[^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')));
 assert.deepEqual(links.map(l=>l.searchParams.get('subject')),['Free headline rewrite','A$99 homepage audit request']);
 for(const link of links){
  assert.equal(link.pathname,'deomegapoint@gmail.com');
  assert.match(link.searchParams.get('body'),/Website:.*\r\nMain service:.*\r\nIdeal customer:/);
 }
});
