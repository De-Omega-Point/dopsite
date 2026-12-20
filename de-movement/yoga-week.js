(function(root){
 function plan(now=Date.now()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Adelaide',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const date=new Date(Date.UTC(+p.year,+p.month-1,+p.day)),day=(date.getUTCDay()+6)%7;
  date.setUTCDate(date.getUTCDate()-day);
  const week=date.toISOString().slice(0,10);
  const blocks=[[0,'Pike control','fhLRy'],[1,'Alignment','fmwhb'],[3,'Compression','fhLRy'],[5,'Integration','fwhLR']].map(([offset,title,ids])=>{
   const key='dm-yfm-1:'+week+':'+offset;
   let log={};
   try{log=JSON.parse(localStorage.getItem(key))||{}}catch{}
   return {offset,title,ids,key,log,count:[...ids].filter(id=>log[id]===true).length};
  });
  const checks=blocks.flatMap(b=>Object.values(b.log.zones||{}));
  try{
   for(const mode of ['core','flow']){
    const peak=Number(localStorage.getItem('dm-yfm-1:'+week+':'+mode));
    if(peak>=2)checks.push({peak});
   }
  }catch{}
  const zoneAdvice=checks.some(c=>c?.peak===3)?'Stop flagged · review symptoms before returning':
   checks.some(c=>c?.peak===2)?'Caution logged · ease back and reassess':
   checks.some(c=>c?.after===1)?'Maintain until two controlled sessions and normal next-morning recovery. Then consider one small change.':
   'Check control before and after each exercise.';
  return {week,day,blocks,zoneAdvice,count:blocks.reduce((sum,b)=>sum+b.count,0)};
 }
 root.dmYogaWeek=plan;
})(globalThis);

(function(root){
 const labels=['Preparation','Winning Zone','Caution','Stop'];
 const colours=['#91d4ff','#bcf77c','#ffbc70','#ff939d'];
 const cues=['Warm up gently. Check your breathing and control.','Keep breathing normally. Maintain a comfortable range and steady form.','Pause. Reduce range or effort. Recheck before continuing.','End this session. Seek assessment for pain, numbness or weakness.'];
 const badge=z=>'<b style="display:block;padding:6px 10px;border-radius:10px;background:'+colours[z]+';color:#102027">'+labels[z]+'</b>';
 function panel(el,change){
  el.innerHTML='<div style="padding:12px;background:#10292c;color:white;border-radius:15px"><strong>Winning Zone · self-check</strong><div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">'+labels.map((s,i)=>'<button type="button" style="flex:1 1 105px;min-height:46px;border-radius:10px;background:'+colours[i]+';color:#102027;font-weight:bold">'+s+'</button>').join('')+'</div><div role="status"></div><small>Blue · easy warm-up / Green · steady breathing and control / Orange · shaking or straining / Red · pain or numbness</small></div>';
  const buttons=Array.from(el.querySelectorAll('button'));
  function paint(z){
   buttons.forEach((b,i)=>{b.setAttribute('aria-pressed',i===z);b.style.outline=i===z?'2px solid white':'none';b.style.outlineOffset='1px';b.disabled=z===3});
   el.querySelector('[role=status]').textContent=labels[z]+' · '+cues[z];
  }
  buttons.forEach((b,i)=>b.onclick=()=>{paint(i);change(i)});
  paint(0);return paint;
 }
 root.dmZone={badge,panel};
})(globalThis);
