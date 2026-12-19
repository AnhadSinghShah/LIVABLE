/* LIVABLE service worker: makes the reel installable and lets the page shell open offline.
   Database answers are never cached: stale public records would be shown as current. */
'use strict';
const V='livable-shell-v5';
const SHELL=['reel.html','reel.css','reel.js','reel-cards.js','sky.js','sky-worker.js','config.js','manifest.webmanifest','icon.svg','icon-192.png','fonts/inter-tight-latin.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return; // database calls go straight to the network
 // network first, so new cards appear at once; fall back to the cached shell offline
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
