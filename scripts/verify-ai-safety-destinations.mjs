#!/usr/bin/env node
// Observe BOTH destinations independently. Never infer mirror success from main.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const mirror=process.env.AI_SAFETY_MIRROR_URL;
if(!mirror || new URL(mirror).protocol!=='https:')throw new Error('Set the verified existing HTTPS mirror URL in AI_SAFETY_MIRROR_URL.');
const main=process.env.AI_SAFETY_PUBLIC_URL||'https://de-omega-point.com/ai-safety/';
if(new URL(main).origin===new URL(mirror).origin)throw new Error('Main and mirror must be different destinations.');
const feed=await readFile(new URL('../ai-safety/data/latest.json',import.meta.url));
const receipt={schemaVersion:1,checkedAt:new Date().toISOString(),edition:JSON.parse(feed).edition,feedSha256:createHash('sha256').update(feed).digest('hex'),destinations:{}};
const {edition,reviewedAt,forecasts}=JSON.parse(feed).perspectives;
receipt.perspectives={edition,reviewedAt,forecasts:forecasts.length,report:'outlook-2027/',sha256:createHash('sha256').update(await readFile(new URL('../ai-safety/outlook-2027/index.html',import.meta.url))).digest('hex')};
const register=await readFile(new URL("../ai-safety/data/incident-register.json",import.meta.url));
const {assessmentId,assessedAt,reviewDue,coverage}=JSON.parse(register);
receipt.review={assessmentId,assessedAt,reviewDue,coverage,registerSha256:createHash("sha256").update(register).digest("hex")};
for(const [name,url] of Object.entries({main,mirror})){
 const result=spawnSync(process.execPath,['scripts/verify-ai-safety.mjs','public'],{cwd:root,encoding:'utf8',env:{...process.env,AI_SAFETY_PUBLIC_URL:url},timeout:60000,maxBuffer:1024*1024});
 const record={url,status:result.status===0?'verified':'failed',exitCode:result.status,output:(result.stdout||'')+(result.stderr||''),error:result.error?.message||null};
 if(result.status===3)record.blocker='stale-repository-before-fetch';
 receipt.destinations[name]=record;
 console.log(name+': '+record.status+'\n'+record.output);
}
receipt.status=Object.values(receipt.destinations).every(x=>x.status==='verified')?'both-verified':'incomplete';
const output=resolve(process.env.AI_SAFETY_RECEIPT_PATH||'/tmp/ai-safety-publication-receipt.json');
await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(receipt,null,2)+'\n');
console.log('Receipt: '+output+' ('+receipt.status+')');
const stale=Object.values(receipt.destinations).every(x=>x.blocker==='stale-repository-before-fetch');
process.exitCode=stale?3:receipt.status==='both-verified'?0:1;
