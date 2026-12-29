/* The home page works without this. It only remembers the language, shows cases near the place this phone already gave the report form, counts the visit and keeps the page for when there is no network. */
'use strict';
(()=>{
const get=k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}},hi=document.documentElement.lang==='hi';
// addresses from before the city's news moved to /city
if(/[?&]city=/.test(location.search)||/^#(swipe|today|reps|air|numbers|map|news|next|about|pic)$/.test(location.hash))return location.replace('/city'+location.search+location.hash);
if(hi)set('livable-lang','hi');else if(get('livable-lang')==='hi')return location.replace('/hi/'+location.search);
document.addEventListener('click',e=>{if(e.target.closest('[data-lang]'))set('livable-lang','')});
if(window.LIVABLE_TALLY)LIVABLE_TALLY('home');
const at=(/^\d{6}$/.exec(get('livable-place-bhopal'))||[''])[0],near=document.getElementById('near');
if(at&&!/[?&]at=/.test(location.search))fetch(`${location.pathname}?at=${at}`).then(r=>r.ok?r.text():Promise.reject()).then(t=>{const n=new DOMParser().parseFromString(t,'text/html').getElementById('near');if(n)near.replaceChildren(...n.childNodes)}).catch(()=>{});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();
