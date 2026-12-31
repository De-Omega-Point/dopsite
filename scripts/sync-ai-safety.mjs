#!/usr/bin/env node
// Synchronise reviewed content. Project the persistent incident assessment into
// edition compatibility fields; never invent incident evidence or advance dates.
import {readFile,writeFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {elements,escapeHTML as e,syncBindings,auditBindings} from './ai-safety-html.mjs';
import {renderPerspectives, renderBrief, renderPanels,renderSources,renderEditorial,renderReportSources} from '../ai-safety/panels.mjs';
import {validateRegister} from '../ai-safety/threat-model.mjs';
import {renderThreatPanel} from '../ai-safety/threat-panel.mjs';
import {applyThreatAssessment} from '../ai-safety/threat-state.mjs';
import {assessmentIdentity,createAssessmentSnapshot} from './threat-history.mjs';
const hp=new URL('../ai-safety/index.html',import.meta.url);
const jp=new URL('../ai-safety/data/latest.json',import.meta.url);
const rp=new URL('../ai-safety/data/incident-register.json',import.meta.url);
const originalFeed=await readFile(jp,'utf8');
const originalRegister=await readFile(rp,'utf8');
let html=await readFile(hp,'utf8');
const cachedMatch=html.match(/<script type="application\/json" id="threat-register">([\s\S]*?)<\/script>/);
const cached=cachedMatch?JSON.parse(cachedMatch[1]):null;
const baseline=cached?.assessmentId?cached:null;
const register=JSON.parse(originalRegister);
const oldHistory=register.history??[];
if(!Array.isArray(oldHistory))throw Error('Assessment history must be an array.');
if(baseline){
 if(validateRegister(baseline).length||assessmentIdentity(baseline)!==baseline.assessmentId)throw Error('The existing published snapshot needs review before replacement.');
 if(!isDeepStrictEqual(oldHistory.slice(0,baseline.history?.length??0),baseline.history))throw Error('Preserve the published assessment history; an edition cannot reset the incident register.');
 if(Date.parse(register.assessedAt)<Date.parse(baseline.assessedAt))throw Error('An older assessment cannot replace the published snapshot.');
}
const previous=baseline?.history.at(-1)??oldHistory.at(-1);
if(previous&&previous.id!==assessmentIdentity(register)&&Number.isInteger(previous.tier)){
 // Carry the actual published baseline into the rules. Omitting or replacing a
 // previous driver must not bypass evidence requirements for a downgrade.
 register.previousAssessment={tier:previous.tier,assessedAt:previous.assessedAt,driverIds:previous.driverIds};
}
const registerErrors=validateRegister(register);
if(registerErrors.length)throw Error(registerErrors.join('\n'));
const assessmentId=assessmentIdentity(register);
register.assessmentId=assessmentId;
register.history=oldHistory;
if(!oldHistory.some(entry=>entry.id===assessmentId)){
 register.history=[...oldHistory,createAssessmentSnapshot(register,previous?.tier??null)];
}
const data=applyThreatAssessment(JSON.parse(originalFeed),register,{now:register.assessedAt});
html=html.replace(/<!-- BRIEF:START -->[\s\S]*?<!-- BRIEF:END -->/,()=> '<!-- BRIEF:START -->'+renderBrief(register,data.threat,'Last verified')+'<!-- BRIEF:END -->');
if(!html.includes('<!-- PERSPECTIVES:START -->'))throw Error('Missing perspectives mount');
html=html.replace(/<!-- PERSPECTIVES:START -->[\s\S]*?<!-- PERSPECTIVES:END -->/,()=> '<!-- PERSPECTIVES:START -->'+renderPerspectives(data)+'<!-- PERSPECTIVES:END -->');
const sourceSection=elements(html).find(n=>n.attrs.id==='sources');
if(!sourceSection)throw Error('Missing evidence ledger');
const list=elements(html).find(n=>n.tag==='ol'&&n.start>sourceSection.start&&n.end<sourceSection.end);
if(!list)throw Error('Missing source list');
const rows=renderSources(data);
html=html.slice(0,list.contentStart)+'\n'+rows+'\n'+html.slice(list.end);
html=syncBindings(html,data);
if(!html.includes('<!-- THREAT:START -->'))throw Error('Missing persistent threat panel mount');
html=html.replace(/<!-- THREAT:START -->[\s\S]*?<!-- THREAT:END -->/,'<!-- THREAT:START -->'+renderThreatPanel(register,{now:register.assessedAt})+'<!-- THREAT:END -->');
html=html.replace(/(<script type="application\/json" id="threat-register">)[\s\S]*?(<\/script>)/,(_,open,close)=>open+JSON.stringify(register).replace(/</g,'\\u003c')+close);
if(!html.includes('<!-- ASSESSMENTS:START -->'))throw Error('Missing qualitative panel mount');
html=html.replace(/<!-- ASSESSMENTS:START -->[\s\S]*?<!-- ASSESSMENTS:END -->/,'<!-- ASSESSMENTS:START -->'+renderPanels(data)+'<!-- ASSESSMENTS:END -->');
html=html.replace(/<!-- EDITORIAL:START -->[\s\S]*?<!-- EDITORIAL:END -->/,'<!-- EDITORIAL:START -->'+renderEditorial(data)+'<!-- EDITORIAL:END -->');
for(let i=0;i<5;i++)html=html.replace(new RegExp('<!-- REPORT-SOURCES:'+i+':START -->[\\s\\S]*?<!-- REPORT-SOURCES:'+i+':END -->'),'<!-- REPORT-SOURCES:'+i+':START -->'+renderReportSources(data,i)+'<!-- REPORT-SOURCES:'+i+':END -->');
if(data.edition.description)html=html.replace(/<meta name="description" content="[^"]*"\s*\/>/,`<meta name="description" content="${e(data.edition.description)}" />`);
html=html.replace(/<meta name="dop-deploy" content="[^"]*"\s*\/>/,`<meta name="dop-deploy" content="edition-${data.edition.number}-${data.edition.publishedAt.slice(0,10)}" />`);
const errors=auditBindings(html,data);if(errors.length)throw Error(errors.join('\n'));
const nextFeed=JSON.stringify(data,null,2)+'\n',nextRegister=JSON.stringify(register,null,2)+'\n';
if(nextFeed!==originalFeed)await writeFile(jp,nextFeed);
if(nextRegister!==originalRegister)await writeFile(rp,nextRegister);
await writeFile(hp,html);console.log('Synced the persistent assessment, edition compatibility fields and source-backed panels.');
