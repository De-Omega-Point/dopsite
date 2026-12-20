const VERSION='demovement-yoga-hero-rc1';
const CORE=[
  './','./index.html','./training.html','./community.html','./community.js','./member-entry.js','./styles.css','./engine.js','./movements.js','./composer.js','./runner.js',
  './paths.js','./passport.js','./flow.js','./training-data.js','./training-intelligence.js',
  './assistant-engine.js','./config.js','./supabase-adapter.js','./app.js','./market-ready.js?v=hero-20261217',
  './manifest.webmanifest','./app-icon.svg','./account.html','./account.js?v=community-20261217','./platform.css',
  './coach.html','./coach.js','./administrator.html','./administrator.js','./invite.html','./invite.js',
  './intake.html','./intake.html?preview=1','./intake-direct.js?v=cta-20261217','./preferences.js?v=prefs-20261217','./handstand/','./privacy.html','./terms.html','./yoga/','./yoga-mastery/','./yoga-mastery/index.html','./yoga-week.js','./knee-yoga/',
  './dashboard.html','./bones-of-steel/','./bones-of-steel/index.html','./press-lab/','./press-lab/index.html','./press-lab/press-control.css','./press-lab/press-control.js','./press-lab/classic.html'
];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    const required=['./yoga-mastery/','./yoga-week.js'];
    await Promise.all(required.map(async path=>{
      const response=await fetch(new Request(path,{cache:'reload'}));
      const marker=path.endsWith('.js')?'root.dmYogaWeek':'id="drawing"';
      if(!response.ok || !(await response.clone().text()).includes(marker)) throw Error('Incomplete yoga cache');
      await cache.put(path,response);
    }));
    await Promise.allSettled(CORE.filter(x=>!required.includes(x)).map(url=>cache.add(new Request(url,{cache:'reload'}))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(x=>x.startsWith('demovement-')&&x!==VERSION).map(x=>caches.delete(x)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);

  if(url.origin===location.origin){
    if(!url.href.startsWith(self.registration.scope))return;
    const yoga=new URL('yoga-mastery/',self.registration.scope);
    const isYoga=[yoga.pathname,yoga.pathname+'index.html',yoga.pathname.slice(0,-1)].includes(url.pathname);
    if(req.mode==='navigate' && url.pathname===yoga.pathname.slice(0,-1)){
      yoga.search=url.search;
      event.respondWith(Response.redirect(yoga.href));
      return;
    }
    if(req.mode==='navigate'){
      event.respondWith((async()=>{
        try{
          const fresh=await fetch(req);
          if(isYoga && !fresh.ok) throw Error('Yoga unavailable');
          const cache=await caches.open(VERSION);
          if(fresh.ok && !isYoga) cache.put(req,fresh.clone()).catch(()=>{});
          return fresh;
        }catch{
          if(isYoga) return (await (await caches.open(VERSION)).match(yoga.href)) || Response.error();
          return (await caches.match(req))||(await caches.match('./index.html'));
        }
      })());
      return;
    }
    event.respondWith((async()=>{
      const cached=await caches.match(req);
      if(cached)return cached;
      try{
        const fresh=await fetch(req);
        const cache=await caches.open(VERSION);
        cache.put(req,fresh.clone());
        return fresh;
      }catch{
        return new Response('',{status:503,statusText:'Offline'});
      }
    })());
    return;
  }

  if(url.hostname==='cdn.jsdelivr.net'){
    event.respondWith((async()=>{
      const cached=await caches.match(req);
      if(cached)return cached;
      const fresh=await fetch(req);
      const cache=await caches.open(VERSION);
      cache.put(req,fresh.clone());
      return fresh;
    })());
  }
});

self.addEventListener('message',event=>{
  if(event.data==='SKIP_WAITING')self.skipWaiting();
});

