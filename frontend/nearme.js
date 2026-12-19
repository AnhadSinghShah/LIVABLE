/* Near Me: renders official public-service contacts from nearme-data.js. No network requests.
   Location, if the reader asks for it, is read once in the browser to pick the nearest city and then dropped:
   it is never sent anywhere, stored or put in the address bar. */
'use strict';
(()=>{
const D=window.LIVABLE_NEARME,box=document.getElementById('nm');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>`<span class="lab ${esc(v)}">${esc(LABELS[v]||v)}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
if(!D||!D.cities){box.innerHTML='<p class="state">The directory could not be loaded.</p>';return}
const CITIES=Object.keys(D.cities);
let city=(location.hash.slice(1).split('/')[0]),cat='all',area='';
if(!D.cities[city]){try{city=localStorage.getItem('livable-city')}catch(e){city=''}}
if(!D.cities[city])city=CITIES[0];

const card=s=>{const web=safe(s.web),first=s.phones[0];
 return `<li class="nm-c">
  <div class="nm-ch"><h3>${esc(s.name)}</h3>${lab(s.label)}</div>
  ${s.area?`<p class="small nm-area">${esc(s.area)}</p>`:''}
  ${s.address?`<p class="nm-addr">${esc(s.address)}</p>`:'<p class="small nm-miss">Address not listed by the source.</p>'}
  ${s.phones.length?`<ul class="nm-ph">${s.phones.map(p=>`<li><a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span></li>`).join('')}</ul>`:'<p class="nm-none">No verified contact found</p>'}
  <p class="small">${s.hours?esc(s.hours):'Hours not listed by the source.'}</p>
  ${s.note?`<p class="small nm-note">${esc(s.note)}</p>`:''}
  <div class="nm-acts">
   ${first?`<a class="btn sm iv" href="tel:${esc(tel(first))}">Call ${esc(first.n)}</a>`:''}
   ${s.address?`<a class="btn sm" href="https://www.google.com/maps/search/?api=1&amp;query=${esc(encodeURIComponent(s.name+', '+s.address))}" target="_blank" rel="noopener">Directions</a>`:''}
   ${web?`<a class="btn sm" href="${esc(web)}" target="_blank" rel="noopener">Official website</a>`:''}
  </div>
  <p class="small nm-src">Source: <a href="${esc(safe(s.src.url))}" target="_blank" rel="noopener">${esc(s.src.name)}</a> · checked ${day(s.checked)}</p>
 </li>`};

function render(){
 const C=D.cities[city],all=[...D.national,...C.services];
 const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort();
 if(!areas.includes(area))area='';
 const shown=all.filter(s=>!s.area||!area||s.area===area);
 document.getElementById('nmTitle').textContent=`Public services in ${C.name}`;
 document.title=`Near Me · ${C.name} · LIVABLE`;
 const cats=D.cats.filter(c=>cat==='all'||c.id===cat);
 box.innerHTML=`
 <div class="nm-ctl">
  <div class="chips" role="group" aria-label="City">${CITIES.map(c=>`<button type="button" class="chip" data-city="${c}" aria-pressed="${c===city}">${esc(D.cities[c].name)}</button>`).join('')}</div>
  <div class="nm-row">
   <button type="button" class="btn sm" id="nmLoc">Use my location</button>
   ${areas.length?`<label class="small" for="nmArea">Area</label><select id="nmArea"><option value="">Whole city</option>${areas.map(a=>`<option${a===area?' selected':''}>${esc(a)}</option>`).join('')}</select>`:`<span class="small">No area-level offices collected for ${esc(C.name)} yet; these are citywide.</span>`}
  </div>
  <p class="small" id="nmLocMsg" aria-live="polite">Your location is read once in this browser to pick the nearest city. It is not sent to LIVABLE or stored.</p>
  <div class="chips nm-cats" role="group" aria-label="Category"><button type="button" class="chip" data-cat="all" aria-pressed="${cat==='all'}">All</button>${D.cats.map(c=>`<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${c.id===cat}">${esc(c.name)}</button>`).join('')}</div>
 </div>
 ${cats.map(c=>{const list=shown.filter(s=>s.cat===c.id);return `
 <section class="nm-sec" aria-labelledby="nm-${c.id}">
  <h2 id="nm-${c.id}">${esc(c.name)} <span class="small">${list.length||''}</span></h2>
  ${list.length?`<ul class="nm-list">${list.map(card).join('')}</ul>`:`<div class="nm-c nm-empty"><p class="nm-none">No verified contact found</p><p class="small">LIVABLE has not yet found an official ${esc(c.name.toLowerCase())} contact for ${esc(C.name)}${area?` in ${esc(area)}`:''} that it could check. ${c.id==='garbage'||c.id==='water'?'Your municipal corporation, if listed above, may handle it. ':''}Nothing is filled in by guesswork.</p></div>`}
 </section>`}).join('')}
 <section class="nm-sec">
  <h2>Citizen submissions</h2>
  ${C.submitted.length?`<ul class="nm-list">${C.submitted.map(card).join('')}</ul>`:`<p class="small">None yet. When residents send contacts, they will appear here, labelled ${lab('citizen_submitted')}, kept apart from official entries until checked. To send one, see <a href="corrections.html">Corrections</a>.</p>`}
 </section>
 <section class="nm-sec">
  <h2>How this list is made</h2>
  <p class="small">Every entry is copied by hand from a government, municipal, utility or public-hospital website, linked under it. ${lab('officially_reported')} means the official page says so; LIVABLE has not called the number to confirm it, which is what ${lab('verified')} would need. Numbers are shown exactly as printed. Government services are never paid placements and are never ranked by payment: order follows the source. Last full check: ${day(D.checked)}. Found a wrong number? <a href="corrections.html">Tell us</a>.</p>
 </section>`;
}
box.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.city){city=b.dataset.city;area='';try{localStorage.setItem('livable-city',city)}catch(x){}history.replaceState(null,'','#'+city);render();box.querySelector(`[data-city="${city}"]`).focus()}
 else if(b.dataset.cat){cat=b.dataset.cat;render();box.querySelector(`[data-cat="${cat}"]`).focus()}
 else if(b.id==='nmLoc')locate(b);
});
box.addEventListener('change',e=>{if(e.target.id==='nmArea'){area=e.target.value;render();document.getElementById('nmArea').focus()}});
function locate(b){
 const msg=document.getElementById('nmLocMsg');
 if(!navigator.geolocation){msg.textContent='This browser cannot share location. Pick your city above.';return}
 b.disabled=true;msg.textContent='Asking your browser for your location…';
 navigator.geolocation.getCurrentPosition(p=>{
  const r=Math.PI/180,{latitude:la,longitude:lo}=p.coords;
  const km=c=>{const[a,o]=D.cities[c].centre;return 6371*2*Math.asin(Math.sqrt(Math.sin((a-la)*r/2)**2+Math.cos(la*r)*Math.cos(a*r)*Math.sin((o-lo)*r/2)**2))};
  const near=CITIES.reduce((x,c)=>km(c)<km(x)?c:x);
  if(km(near)>80){b.disabled=false;msg.textContent=`You seem to be outside the ${CITIES.length} cities LIVABLE covers. Pick one above.`;return}
  city=near;area='';history.replaceState(null,'','#'+city);render();
  document.getElementById('nmLocMsg').textContent=`Showing ${D.cities[city].name}, the nearest city LIVABLE covers. Your location was not saved.`;
 },()=>{b.disabled=false;msg.textContent='Location not shared. Pick your city above.'},{enableHighAccuracy:false,timeout:10000,maximumAge:600000});
}
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(D.cities[c]&&c!==city){city=c;area='';render()}});
render();
})();
