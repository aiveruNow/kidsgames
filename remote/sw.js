const cacheName='kp-remote-17';
const assets=['./','./manifest.webmanifest','./remote-180.png','./remote-192.png','./remote-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kp-remote-')&&k!==cacheName).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!assets.some(a=>new URL(a,self.registration.scope).href===req.url.split('#')[0]))return;
 e.respondWith(fetch(req).then(async r=>{
  if(r.ok)await (await caches.open(cacheName)).put(req,r.clone());
  return r;
 }).catch(()=>caches.open(cacheName).then(c=>c.match(req))));
});
