/* LIVABLE service worker: the home page, the phone numbers and the reel open without a network after one visit.
   Database answers are never cached: stale public records would be shown as current.
   V, AROUND and REEL are written by backend/scripts/build_site_pages.py. V changes whenever one of Around's files does, and the old copies are then deleted. */
'use strict';
const V='livable-4af135745a';
const CITY={"bhopal":"b/around-bhopal.0b99f49d45.js","dehradun":"b/around-dehradun.b012cd9996.js","delhi":"b/around-delhi.168f5a38f1.js","mumbai":"b/around-mumbai.8076111d59.js","bengaluru":"b/around-bengaluru.b8fe456a6f.js","lucknow":"b/around-lucknow.f0c5648560.js"};
const AROUND=["./","b/around.5036b0ad97.css","b/answers.4856778832.css","b/config.1040f2eef9.js","b/around-bhopal.0b99f49d45.js","b/pill.dd8eb02d37.js","around.webmanifest","b/sky-worker.576bbd0de4.js","icon.svg","icon-192.png","fonts/inter-tight-latin.woff2","fonts/inter-tight-rupee.woff2","fonts/instrument-serif.woff2","fonts/instrument-serif-italic.woff2","img/city/upper-lake-band-tall.webp","b/map-data.2655b466e3.js","b/map-places.32dd0cca1f.js"];
const REEL=["reel","b/reel.2180c7734c.css","b/config.1040f2eef9.js","b/reel.c62f925a03.js","around.webmanifest","b/sky-worker.576bbd0de4.js","icon.svg","icon-192.png","fonts/inter-tight-latin.woff2"];
// Only what this phone opened is saved: the home page and the numbers, with the page and city on screen, the reel, or both.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const open=(await self.clients.matchAll({includeUncontrolled:true,type:'window'})).map(c=>new URL(c.url).pathname),had=u=>caches.match(u,{ignoreSearch:true});
 const around=open.filter(p=>/^\/(?:$|nearme|hi\/$|(?:hi\/)?(?:guide|bhopal\/(?:ward|pin)\/))/.test(p)),list=new Set();
 if(around.length||await had('./'))for(const f of [...AROUND,...around])list.add(f);
 for(const p of around){const m=/^\/nearme\/(\w+)/.exec(p);if(m)list.add(CITY[m[1]])}
 for(const p of around.filter(p=>/^\/(?:hi\/)?(?:bhopal\/|guide|$)/.test(p)&&p!=='/')){const t=await (await fetch(p)).text();for(const m of t.matchAll(/(?:src|href)="((?:\.\.\/)+b\/[^"]+)"/g))list.add(new URL(m[1],location.origin+p).pathname)} // a ward's page has its own styles
 if(open.some(p=>/^\/reel/.test(p))||await had('reel'))REEL.forEach(f=>list.add(f));
 await (await caches.open(V)).addAll([...new Set([...list].map(f=>new URL(f,location).href))]);
 await self.skipWaiting()})()));
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/rest/'))return; // database calls go straight to the network
 const mark=u.pathname.startsWith('/b/');
 // network first, so new cards appear at once; fall back to the saved copy offline
 const net=()=>fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:!mark}));
 // a file whose address carries the mark of its contents (/b/) cannot be out of date, so the saved copy is used at once; an older copy of it never is, because an old script breaks a new page
 e.respondWith(mark?caches.match(e.request).then(r=>r||net()):net());
});
// "Tell me when it changes" (track.js). The message carries nothing about the complaint, so the browser's maker learns nothing from it.
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('LIVABLE',{body:'Your complaint: is it fixed? Open it to answer or see what is new. आपकी शिकायत: क्या ठीक हुआ? खोलकर बताएं।',icon:'/icon-192.png',tag:'complaint',data:'/track'})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(e.notification.data||'/track'))});
