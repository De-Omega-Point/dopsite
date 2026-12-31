// Same renderer is used at publication time and in the browser.
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(s){try{if(new URL(s.url).protocol!=='https:'||!s.title)return '';return `<a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.title)}</a>`;}catch{return '';}}
function renderRobotics(p,id){
 const news=(Array.isArray(p?.news)?p.news:[]).filter(n=>n?.title&&n.date&&n.what&&n.safety&&n.agency&&(n.sources||[]).some(s=>link(s)));
 const body=news.map(n=>'<details class="row assessment-card"><summary><span><small>'+e(n.label||'Robotics news')+' · '+e(n.date)+'</small>'+e(n.title)+'</span></summary><div class="copy"><p>'+e(n.what)+'</p><p><strong>Safety:</strong> '+e(n.safety)+'</p><p><strong>Human agency:</strong> '+e(n.agency)+'</p><p><strong>Sources:</strong> '+n.sources.map(link).filter(Boolean).join(' · ')+'</p>'+ (n.clips||[]).filter(x=>x.credit&&x.context&&link(x)).map(x=>'<p class="robotics-clip"><strong>Video:</strong> '+link(x)+' <span>('+e(x.credit)+')</span><br>'+e(x.context)+'</p>').join('')+'</div></details>').join('');
 const watch=(p?.watchlist||[]).filter(x=>x.summary&&link(x)).map(x=>'<p><strong>Watchlist:</strong> '+link(x)+' · '+e(x.summary)+'</p>').join('');
 return '<section class="block" id="'+id+'" aria-labelledby="'+id+'-title"><h2 id="'+id+'-title">Robotics &amp; physical AI</h2>'+(p?.newsCheckedAt?'<p><strong>News last checked:</strong> '+e(p.newsCheckedAt)+'</p>':'')+(body||'<p>No new robotics or physical AI development met our reporting threshold for this edition.</p>')+watch+'</section>';
}
export function renderPanels(data){return [['roboticsAssessment','robotics-assessment','Robotics News & Safety'],['humanAgencyTracker','human-agency-tracker','Human Agency Tracker']].map(([key,id,title])=>{
 const p=data[key];if(key==='roboticsAssessment')return renderRobotics(p,id);let body;
 if(!p?.scope||!p?.assessedAt||!p?.status)body='<p>NOT VERIFIED THIS RUN · Assessment metadata unavailable.</p>';
 else{body=`<details class="scope"><summary>Scope and evidence</summary><p><strong>${e(p.status)}</strong></p><p>${e(p.scope)}</p><p>Assessed: ${e(p.assessedAt)}</p><p>${e(p.methodologyNote||'Qualitative assessment; no numeric score assigned.')}</p></details>`;
 body+=(p.entries||[]).map(x=>{const sources=(x.sources||[]).map(link).filter(Boolean);return `<details class="row assessment-card"><summary><span><small>${e(x.affectedGroup)}</small>${e(x.title)}</span></summary><div class="copy">${['id','affectedGroup','finding','evidenceStatus','controlGap','nextVerification'].filter(k=>x[k]).map(k=>`<p><strong>${e({id:'Case',affectedGroup:'Affected people',finding:'Finding',evidenceStatus:'Evidence',controlGap:'Control gap',nextVerification:'Next verification'}[k])}:</strong> ${e(x[k])}</p>`).join('')}<p>${sources.length?sources.join(' · '):'EVIDENCE LINK MISSING · Not publication-ready.'}</p></div></details>`;}).join('');
 if(!p.entries?.length)body+='<p>INSUFFICIENT EVIDENCE · No assessed cases supplied.</p>';}
 return `<section class="block" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${title}</h2>${body}</section>`;
}).join('\n');}
export function renderSources(data){return (data.sources||[]).map((s,i)=>{
 let url='';try{if(new URL(s.url).protocol==='https:')url=s.url;}catch{}
 return `<li data-source-index="${i}"><span>${String(i+1).padStart(2,'0')}</span><a data-bind-href="sources.${i}.url"${url?` href="${e(url)}"`:''} target="_blank" rel="noopener noreferrer"><strong data-bind="sources.${i}.publisher">${e(s.publisher)}</strong><em data-bind="sources.${i}.title">${e(s.title)}</em><small data-bind="sources.${i}.date">${e(s.date)}</small></a></li>`;
}).join('\n');}
export function renderEditorial(data){
 const voice=(data.voices||[]).map(v=>`<article><h3>${e(v.speaker)}</h3><small>${e(v.role)} · ${e(v.date)}</small><blockquote>“${e(v.quote)}”</blockquote><p>${e(v.context)}</p>${v.url?.startsWith('#')?`<a href="${e(v.url==='#human-agency'?'#human-agency-tracker':v.url)}">Read the agency assessment</a>`:link({url:v.url,title:'Verify original evidence ↗'})}</article>`).join('');
 const incidents=(data.incidents||[]).map(v=>`<article><h3>${e(v.name)}</h3><small>${e(v.date)}</small><div><span class="tag">${e(v.classification)}</span><span class="tag">${e(v.severity)}</span></div><p><b>Known:</b> ${e(v.known)}</p><p><b>Uncertain:</b> ${e(v.unknown)}</p><p><b>Control lesson:</b> ${e(v.lesson)}</p>${link({url:v.url,title:'Original evidence ↗'})}</article>`).join('');
 return `<section class="dop-editorial" id="community-voices"><div class="k">Evidence and perspective</div><h2>Source perspectives and DΩP analysis</h2><div class="g">${voice}</div></section><section class="dop-editorial" id="incident-watch"><div class="k">Incident watch</div><h2>Current Incident Watch</h2><p>Event dates, disclosure dates and remediation are distinct. The persistent assessment uses the documented five-level response scale.</p><div class="g">${incidents}</div>${incidents ? '' : '<p>Read the current monitored records, uncertainty and actions in the <a href="#threat-levels">persistent threat assessment</a>.</p>'}</section><section class="dop-editorial" id="investigative-summary"><div class="k">Source-based investigative brief</div><h2>A scoped review, not a comprehensive product audit</h2><p>${e(data.investigativeSummary)}</p></section>`;
}
export function renderReportSources(data,index){return (data.report?.sections?.[index]?.sourceIds||[]).map(id=>{const s=data.sources.find(s=>s.id===id);return s?link({url:s.url,title:s.publisher}):`<strong>MISSING SOURCE: ${e(id)}</strong>`;}).join(' · ');}

export function renderBrief(register, threat, trend) {
 const date=(value,showTime=false)=>new Intl.DateTimeFormat('en-AU',{
   timeZone:'Australia/Adelaide',day:'numeric',month:'short',year:'numeric',
   ...(showTime?{hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{})
 }).format(new Date(value));
 const {checkedSources,expectedSources}=register.coverage;
 const fact=(label,value)=>`<div class="spread"><span>${label}</span><b>${e(value)}</b></div>`;
 return `<small>Incident threat assessment</small>
 <div class="spread"><h2>${e(threat.currentLabel)}</h2><b class="score">${e(threat.score)}</b></div>
 <div class="scale" aria-hidden="true">${[1,2,3,4,5].map(i=>i<=threat.currentTier?'<i></i>':'<i class="empty"></i>').join('')}</div>
 ${fact('Sources checked',checkedSources+' of '+expectedSources)}
 ${fact('Confidence',threat.confidence)}
 ${fact('Reviewed',date(register.assessedAt))}
 ${fact('Next review',date(register.reviewDue,true))}
 <p role="status">${e(trend)} · Selected public reports. Global prevalence remains unknown.</p>
 <a href="#threat-levels">What drives the rating? ↓</a>`;
}

export function renderPerspectives(data) {
 const p=data.perspectives;
 const date=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Adelaide',dateStyle:'medium'});
 const forecasts=p.forecasts.map(f=>{
   const refs=f.sourceIds.map(id=>data.sources.find(s=>s.id===id));
   if(!refs.length || refs.some(s=>!s || !link(s)))throw Error('Forecast needs a linked source');
   return `<details class="row"><summary><span><small>${e(f.horizon)} · ${e(f.confidence)} confidence</small>${e(f.title)}</span></summary>
   <div class="copy"><p>${e(f.forecast)}</p><p><b>What we’ll watch</b> · ${e(f.signal)}</p>
   <p><b>Evidence</b> · ${e(f.review)}</p>${refs.map(link).join(' · ')}</div></details>`;
 }).join('');
 return `<section class="block perspectives" id="perspectives" aria-labelledby="perspectives-title">
 <h2 id="perspectives-title">DΩP Perspectives &amp; Forecasts</h2>
 <div class="grid"><div><small>Our view · Edition ${e(p.edition)} · <time datetime="${e(p.reviewedAt)}">${e(date.format(new Date(p.reviewedAt)))}</time></small>
 <h3>${e(p.headline)}</h3><p>${e(p.analysis)}</p>
 <a class="source" href="outlook-2027/">Read the 2027 Outlook ↗</a></div>
 <div><small>Forecasts · Editorial judgement</small>${forecasts}</div></div></section>`;
}
