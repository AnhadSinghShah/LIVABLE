/* LIVABLE service worker: Around and the reel open without a network after one visit.
   Database answers are never cached: stale public records would be shown as current.
   V, AROUND and REEL are written by backend/scripts/build_site_pages.py. V changes whenever one of Around's files does, and the old copies are then deleted. */
'use strict';
const V='livable-3d836c235d';
const AROUND=["./","around.css?v=5039eb0fd8","home.css?v=a863c611e1","config.js?v=eabd97075e","nearme-data.js?v=595dd574a7","nearme-data/bhopal.js?v=8019a4928f","nearme-services.js?v=8c38b86be2","nearme-areas.js?v=09fa0eceeb","nearme-needs.js?v=3856dfa5fb","nearme-ads.js?v=973907d030","nearme.js?v=76dd8797a2","sky.js?v=74edde8df9","reel-cards.js?v=dbdb146d28","hero.js?v=ed575bc0c9","pill.js?v=a698c07062","home.js?v=3dc3af645b","around.webmanifest","sky-worker.js?v=e39c86be50","sky.js?v=e39c86be50","icon.svg","icon-192.png","fonts/inter-tight-latin.woff2","fonts/inter-tight-rupee.woff2"];
const REEL=["reel","reel.css?v=15facc16b7","config.js?v=eabd97075e","reel-cards.js?v=dbdb146d28","sky.js?v=74edde8df9","reel.js?v=c03d1ec17b","pill.js?v=a698c07062","manifest.webmanifest","sky-worker.js?v=e39c86be50","sky.js?v=e39c86be50","icon.svg","icon-192.png","fonts/inter-tight-latin.woff2"];
// Only what this phone opened is saved: Around with the page and city on screen, the reel, or both.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const open=(await self.clients.matchAll({includeUncontrolled:true,type:'window'})).map(c=>new URL(c.url).pathname),had=u=>caches.match(u,{ignoreSearch:true});
 const around=open.filter(p=>/^\/(?:$|nearme|(?:hi\/)?fix\/)/.test(p)),list=new Set();
 if(around.length||await had('around.css'))for(const f of [...AROUND,...around])list.add(f);
 for(const p of around){const m=/^\/nearme\/(\w+)/.exec(p);if(m)list.add(`nearme-data/${m[1]}.js`)}
 if(open.some(p=>/^\/reel/.test(p))||await had('reel'))REEL.forEach(f=>list.add(f));
 await (await caches.open(V)).addAll([...new Set([...list].map(f=>new URL(f,location).href))]);
 await self.skipWaiting()})()));
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return; // database calls go straight to the network
 const mark=/^\?v=[0-9a-f]{10}$/.test(u.search);
 // network first, so new cards appear at once; fall back to the saved copy offline
 const net=()=>fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:!mark}));
 // a file whose address carries the mark of its contents (?v=) cannot be out of date, so the saved copy is used at once; an older copy of it never is, because an old script breaks a new page
 e.respondWith(mark?caches.match(e.request).then(r=>r||net()):net());
});
// "Tell me when it changes" (track.js). The message carries nothing about the complaint, so the browser's maker learns nothing from it.
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('LIVABLE Fix It',{body:'Your complaint: is it fixed? Open it to answer or see what is new. आपकी शिकायत: क्या ठीक हुआ? खोलकर बताएं।',icon:'/icon-192.png',tag:'complaint',data:'/track'})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(e.notification.data||'/track'))});
