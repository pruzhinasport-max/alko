const C='alko-v64';
const FILES=['./','index.html','manifest.json','manifest-uk.json','icon-192.png','icon-512.png','icon-maskable.png'].concat([1,2,3,4,5,6,7,8,9,10].flatMap(i=>['img/s'+i+'.webp','img/w'+i+'.webp','img/h'+i+'.webp','img/hw'+i+'.webp'])).concat(['beer','vodka','wine','fort','whisky','cognac','rum','teq','gin','liq','abs','cock','champ','mojito','cuba','gt','screw','lit','marg','cosmo','pina','mary','wrus','aperol','sunrise','samb','jag','b52','hiro','boyar','mex','jbomb','bomb','wcola','beton'].map(n=>'img/d/'+n+'.webp'));
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||e.request.url.endsWith('.mp4'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});
