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
  return {week,day,blocks,count:blocks.reduce((sum,b)=>sum+b.count,0)};
 }
 root.dmYogaWeek=plan;
})(globalThis);
