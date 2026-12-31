import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reviewWindow,verifyReview} from '../scripts/threat-coverage.mjs';

test('Adelaide changes review at 06 on Mondays and Thursdays across DST',()=>{
  for(const [utc,day] of [['2027-01-03T19:30Z','2027-01-04'],['2027-01-06T19:30Z','2027-01-07'],
    ['2027-04-04T20:30Z','2027-04-05'],['2027-10-03T19:30Z','2027-10-04']]){
    const boundary=day+' 06:00:00';
    assert.equal(reviewWindow(new Date(Date.parse(utc)-1000)).next,boundary);
    assert.equal(reviewWindow(new Date(utc)).start,boundary);
  }
});
test('a current report cannot mask old, duplicate or missing source checks',async()=>{
  const r=JSON.parse(await readFile(new URL('../ai-safety/data/incident-register.json',import.meta.url)));
  const now=new Date(r.assessedAt);
  assert.equal(verifyReview(r,now).checked,7);
  assert.throws(()=>verifyReview(r,new Date(r.reviewDue)));
  for(const change of [x=>x.feeds[0].checkedSourceIds=[],x=>x.feeds[1]=x.feeds[0],
    x=>x.feeds[0].lastSuccessfulCheckAt='2000-01-01T00:00Z',x=>x.incidents[0].lastVerifiedAt='2000-01-01T00:00Z',
    x=>x.coverage.checkedSources=4,x=>x.reviewDue=x.assessedAt]){
    const copy=structuredClone(r);
    change(copy);
    assert.throws(()=>verifyReview(copy,now));
  }
});

test('perspectives must have current analysis, dated forecasts and traceable evidence',async()=>{
 const {verifyPerspectives}=await import('../scripts/threat-coverage.mjs');
 const feed=JSON.parse(await readFile(new URL('../ai-safety/data/latest.json',import.meta.url)));
 const now=new Date(feed.edition.lastUpdatedAt);
 assert.equal(verifyPerspectives(feed,now).edition,feed.edition.number);
 assert.throws(()=>verifyPerspectives(feed,new Date(feed.threat.reviewDue)));
 for(const change of [p=>p.edition--,p=>p.reviewedAt='2020-01-01T12:00:00Z',p=>p.forecasts=[],
   p=>p.forecasts[0].sourceIds=['missing'],p=>p.forecasts[0].signal='',p=>p.forecasts[0].confidence='']){
   const copy=structuredClone(feed);
   change(copy.perspectives);
   assert.throws(()=>verifyPerspectives(copy,now));
 }
});
