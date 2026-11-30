const CACHE='venue-mapper-build-040-tab-foundation';
const FILES=['./','./index.html','./fish-stocks.css','./fish-stocks.js','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('venue-mapper-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  e.respondWith(caches.open(CACHE).then(async cache=>{
    const cached=await cache.match(e.request);
    if(cached)return cached;
    try{return await fetch(e.request)}catch(error){
      if(e.request.mode==='navigate'){
        const app=await cache.match('./index.html');
        if(app)return app;
      }
      throw error;
    }
  }));
});
