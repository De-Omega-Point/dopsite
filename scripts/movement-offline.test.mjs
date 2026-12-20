import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync('de-movement/'+name,'utf8');
const scope='https://example.test/de-movement/';
const html=read('yoga-mastery/index.html');
test('offline review uses canonical yoga cache for all entry URLs',async()=>{
  const listeners={},cache=new Map();
  const context=vm.createContext({
    self:{registration:{scope},addEventListener:(k,fn)=>listeners[k]=fn,skipWaiting(){}},
    location:new URL(scope),URL,Response,Request:class {constructor(path){this.url=new URL(path,scope)}},
    fetch:async req=>{
      if(req.mode==='navigate') throw Error('offline');
      return new Response(read(req.url.pathname.slice(13).replace(/\/$/,'/index.html')));
    },
    caches:{open:async version=>{
      assert.ok(html.includes("'"+version+"'"));
      return {put:(path,r)=>cache.set(new URL(path,scope).href,r),match:key=>cache.get(key),add:async()=>{}};
    }}
  });
  vm.runInContext(read('sw.js'),context);
  let result;
  listeners.install({waitUntil:p=>result=p});
  await result;
  assert.equal(cache.size,2);
  for(const path of ['yoga-mastery/','yoga-mastery/index.html','yoga-mastery']){
    const url=scope+path+'?review=1';
    listeners.fetch({request:{url,mode:'navigate',method:'GET'},respondWith:p=>result=p});
    const response=await result;
    if(path==='yoga-mastery') assert.equal(response.headers.get('location'),scope+'yoga-mastery/?review=1');
    else assert.equal(await response.clone().text(),html);
  }
});

test('readiness, SVG steps, timed transitions and local Adelaide week',()=>{
  let now=Date.parse('2026-12-20T12:00:00+10:30'), tick;
  const values=new Map();
  const element=()=>({children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},setAttribute(){}});
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],element()]));
  const ctx=vm.createContext({
    Date:class extends Date{static now(){return now}},
    localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
    document:{getElementById:k=>nodes[k],querySelector:element,createElement:element},
    location:{search:'?review=1',protocol:'file:'},window:{addEventListener(){}},
    setInterval:fn=>(tick=fn,1),clearInterval(){}
  });
  vm.runInContext(read('yoga-week.js'),ctx);
  vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx);
  assert.equal(nodes.ready.value,'rest');
  assert.ok(nodes.start.disabled);
  nodes.ready.value='ok';nodes.ready.onchange();
  assert.equal(nodes.start.disabled,false);
  for(const day of [...nodes.days.children]){
    day.onclick();
    for(const move of vm.runInContext('[...block.ids]',ctx)){
      nodes.moves.onchange({target:{value:move}});
      const frames=nodes.steps.children.map(b=>{b.onclick();return nodes.drawing.innerHTML});
      assert.equal(new Set(frames).size,3);
      frames.forEach(frame=>assert.match(frame,/^<svg/));
    }
  }
  nodes.start.onclick();now+=1000;tick();nodes.start.onclick();
  assert.equal(nodes.start.textContent,'Resume');
  nodes.start.onclick();now+=44000;tick();
  assert.equal(nodes.phase.textContent,'Rest');
  now+=15000;tick();assert.equal(nodes.phase.textContent,'Finished');
  nodes.done.onclick();assert.equal(ctx.dmYogaWeek().count,1);
  assert.equal(ctx.dmYogaWeek(Date.parse('2026-12-21T00:00:00+10:30')).count,0);
  assert.ok(values.size);
});

test('member entry loads app only for active session and hides on sign-out',async()=>{
  for(const status of [null,'pending','active']){
    const elements={'member-workspace':{hidden:true},'member-entry':{},'member-status':{}};
    const loaded=[];
    let change;
    const backend={mode:'supabase',client:{auth:{onAuthStateChange:fn=>change=fn}},
      session:async()=>status?{}:null,me:async()=>({account_status:status})};
    await vm.runInNewContext(read('member-entry.js'),{
      window:{DeMovementBackend:backend,addEventListener(){}},
      document:{getElementById:id=>elements[id],createElement:()=>({}),
        body:{append:s=>{loaded.push(s.src);s.onload()}}}
    });
    assert.equal(elements['member-workspace'].hidden,status!=='active');
    assert.deepEqual(loaded,status==='active'?['app.js','market-ready.js?v=hero-20261217']:[]);
    change('SIGNED_OUT');
    assert.equal(elements['member-workspace'].hidden,true);
  }
});
