/* Near Me: renders official public-service contacts from nearme-data.js. No network requests.
   Location, if the reader asks for it, is read once in the browser to pick the nearest city and then dropped:
   it is never sent anywhere, stored or put in the address bar. */
'use strict';
document.documentElement.classList.add('js');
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
const PAGE=document.body.dataset.city||''; // set on the per-city pages, nearme/<city>.html
let city=PAGE||(location.hash.slice(1).split('/')[0]),cat='all',area='',q=(new URLSearchParams(location.search).get('q')||'').slice(0,80),pinMsg='';
if(!D.cities[city]){try{city=localStorage.getItem('livable-city')}catch(e){city=''}}
if(!D.cities[city])city=CITIES[0];
const catName=id=>(D.cats.find(c=>c.id===id)||{}).name||id;
// PIN code to city, by the India Post ranges each city's own PINs fall in. Picks a city only; entries are not mapped to PIN areas.
// shortcut: whole-city ranges only (no village-level PINs outside them); add ranges when a city's coverage grows.
const PINS=[[462000,463999,'bhopal'],[248000,248999,'dehradun'],[110000,110099,'delhi'],[400001,400104,'mumbai'],[560000,560300,'bengaluru'],[226000,226999,'lucknow']];
const pinCity=v=>(PINS.find(([a,b])=>+v>=a&&+v<=b)||[])[2];
// the address this city has on its own page, for the address bar and for sharing
const cityUrl=c=>location.origin+'/nearme/'+c;
const go=c=>{city=c;area='';try{localStorage.setItem('livable-city',c)}catch(x){}history.replaceState(null,'',PAGE?c:'#'+c)};

// Order inside a card: what you need in a hurry (numbers, call), then where, then the source.
const card=s=>{const web=safe(s.web),first=s.phones[0];
 const missing=[!s.address&&'address',!s.hours&&'hours'].filter(Boolean);
 return `<li class="nm-c">
  <div class="nm-ch"><h3>${esc(s.name)}</h3>${lab(s.label)}</div>
  ${s.area?`<p class="small nm-area">${esc(s.area)}</p>`:''}
  ${s.phones.length?`<ul class="nm-ph">${s.phones.map(p=>`<li><a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span></li>`).join('')}</ul>`:'<p class="nm-none">No verified contact found</p>'}
  <div class="nm-acts">
   ${first?`<a class="btn sm iv" href="tel:${esc(tel(first))}">Call ${esc(first.n)}</a>`:''}
   ${s.address?`<a class="btn sm" href="https://www.google.com/maps/search/?api=1&amp;query=${esc(encodeURIComponent(s.name+', '+s.address))}" target="_blank" rel="noopener">Directions</a>`:''}
   ${web?`<a class="btn sm" href="${esc(web)}" target="_blank" rel="noopener">Official website</a>`:''}
  </div>
  ${s.address?`<p class="nm-addr">${esc(s.address)}</p>`:''}
  ${s.hours?`<p class="small">${esc(s.hours)}</p>`:''}
  ${s.note?`<p class="small nm-note">${esc(s.note)}</p>`:''}
  ${missing.length?`<p class="small nm-miss">Not listed by the source: ${missing.join(' or ')}.</p>`:''}
  <p class="small nm-src">Source: <a href="${esc(safe(s.src.url))}" target="_blank" rel="noopener">${esc(s.src.name)}</a> · checked ${day(s.checked)}</p>
 </li>`};
// Search: every word must appear somewhere in the entry (name, area, address, website, source, numbers, their labels, category).
const hay=s=>[s.name,s.area,s.address,s.web,s.src.name,catName(s.cat),...s.phones.flatMap(p=>[p.n,p.label])].join(' ').toLowerCase();
const matches=s=>q.toLowerCase().split(/\s+/).filter(Boolean).every(w=>hay(s).includes(w)||hay(s).replace(/[\s-]/g,'').includes(w.replace(/[\s-]/g,'')));

// Controls are drawn on city change only, so typing in the search box never loses focus.
function render(){
 const C=D.cities[city],all=[...D.national,...C.services];
 const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(!areas.includes(area))area='';
 const have=D.cats.filter(c=>all.some(s=>s.cat===c.id));
 if(cat!=='all'&&!have.some(c=>c.id===cat))cat='all';
 document.getElementById('nmSub').innerHTML=`Official numbers for emergencies, government hospitals, the municipal corporation, water and electricity in <b>${esc(C.name)}</b>, each with its source and the day LIVABLE checked it.`;
 document.title=`Near Me: public services in ${C.name} · LIVABLE`;
 if(PAGE)document.getElementById('nmTitle').textContent=`Find what you need nearby in ${C.name}`;
 // the city's own Dial 100 / 101 / 108 style numbers, exactly as its helpline entry prints them
 const quick=(C.services.find(s=>s.cat==='emergency')||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 box.innerHTML=`
 <div class="nm-ctl">
  <div class="nm-row nm-search">
   <label class="sr" for="nmQ">Search public services in ${esc(C.name)}</label>
   <input id="nmQ" type="search" placeholder="Hospital, electricity, AIIMS, 1912, an area…" autocomplete="off" enterkeyhint="search" value="${esc(q)}">
  </div>
  <div class="nm-sos"><a class="btn sm iv" href="tel:112">Emergency: call 112</a>${quick.map(p=>`<a class="nm-sosn" href="tel:${esc(tel(p))}">${esc(p.label.replace(/\s*\(.*\)/,''))} <b>${esc(p.n)}</b></a>`).join('')}</div>
  <p class="nm-where" id="nmWhere" aria-live="polite"></p>
  <div class="nm-row nm-cities">
   <div class="chips" role="group" aria-label="City">${CITIES.map(c=>`<button type="button" class="chip" data-city="${c}" aria-pressed="${c===city}">${esc(D.cities[c].name)}</button>`).join('')}</div>
  </div>
  <div class="nm-row nm-loc">
   <button type="button" class="btn sm" id="nmLoc" aria-expanded="false" aria-controls="nmAsk">Use my location</button>
   <label class="sr" for="nmPin">PIN code</label><input id="nmPin" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="PIN code" autocomplete="postal-code">
   ${areas.length?`<label class="sr" for="nmArea">Locality</label><select id="nmArea"><option value="">Whole city</option>${areas.map(a=>`<option${a===area?' selected':''}>${esc(a)}</option>`).join('')}</select>`:''}
   <button type="button" class="btn sm" id="nmShare">Share this page</button>
  </div>
  <div class="nm-ask" id="nmAsk" hidden>
   <p>LIVABLE uses your location once, in this browser, only to pick the nearest of the ${CITIES.length} cities it covers. It is never sent, saved or put in the link. Offices have no map positions yet, so nothing is sorted by distance.</p>
   <div class="nm-row"><button type="button" class="btn sm iv" id="nmLocGo">Share my location once</button><button type="button" class="btn sm" id="nmLocNo">Pick a city instead</button></div>
  </div>
  <p class="small" id="nmLocMsg" aria-live="polite">${esc(pinMsg)}</p>
  <div class="chips nm-cats" role="group" aria-label="Category"><button type="button" class="chip" data-cat="all" aria-pressed="${cat==='all'}">All</button>${have.map(c=>`<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${c.id===cat}">${esc(c.name)}</button>`).join('')}</div>
 </div>
 <div id="nmRes"></div>
 ${(C.guides||[]).length?`<section class="nm-sec nm-guides" id="report" aria-labelledby="nm-report">
  <h2 id="nm-report">Report a problem in ${esc(C.name)}</h2>
  <p class="small">Who handles common problems, the official numbers to call, and what LIVABLE could not find. LIVABLE does not file complaints for you.</p>
  ${C.guides.map(guide).join('')}
 </section>`:''}
 <section class="nm-sec">
  <h2>Citizen submissions</h2>
  ${C.submitted.length?`<ul class="nm-list">${C.submitted.map(card).join('')}</ul>`:`<p class="small">None yet. When residents send contacts, they will appear here, labelled ${lab('citizen_submitted')}, kept apart from official entries until checked. To send one, see <a href="corrections.html">Corrections</a>.</p>`}
 </section>
 <section class="nm-sec">
  <h2>How this list is made</h2>
  <p class="small">Every entry is copied by hand from a government, municipal, utility or public-hospital website, linked under it. ${lab('officially_reported')} means the official page says so; LIVABLE has not called the number to confirm it, which is what ${lab('verified')} would need. Numbers are shown exactly as printed. Government services are never paid placements and are never ranked by payment: order follows the source. Opening hours are shown only when the source prints them; LIVABLE never says a place is open now. Last full check: ${day(D.checked)}. Found a wrong number? <a href="corrections.html">Tell us</a>.</p>
 </section>`;
 results();
}
// Many area offices in one category (Bhopal's 21 zones) fold into one list in the whole-city view, so the city-wide numbers stay on top.
const group=list=>{const zoned=area||q?[]:list.filter(s=>s.area);
 if(zoned.length<=12)return `<ul class="nm-list">${list.map(card).join('')}</ul>`;
 const rest=list.filter(s=>!s.area);
 return `${rest.length?`<ul class="nm-list">${rest.map(card).join('')}</ul>`:''}<details class="nm-zones"><summary>${zoned.length} area offices. Open the list, or pick your area above.</summary><ul class="nm-list">${zoned.map(card).join('')}</ul></details>`};
// A civic problem guide: steps and numbers exactly as the data gives them, then what is missing and the sources.
const guide=g=>`<details class="nm-g" id="g-${esc(g.id)}"><summary>${esc(g.title)}</summary>
 <p><b>Who handles it:</b> ${esc(g.authority)}</p>
 <ol>${g.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
 ${g.phones.length?`<ul class="nm-ph">${g.phones.map(p=>`<li><a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span></li>`).join('')}</ul>`:''}
 <p><b>If it is not fixed:</b> ${esc(g.escalate)}</p>
 <p class="small nm-miss">Not found yet: ${esc(g.gap)}</p>
 <p class="small nm-src">Sources: ${g.src.map(x=>`<a href="${esc(safe(x.url))}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join(' · ')} · checked ${day(g.checked)} ${lab('officially_reported')}</p>
</details>`;
const guideHit=g=>q.toLowerCase().split(/\s+/).filter(Boolean).some(w=>w.length>2&&[g.title,...g.words].join(' ').toLowerCase().includes(w));
function results(){
 const C=D.cities[city],all=[...D.national,...C.services];
 const shown=all.filter(s=>(!s.area||!area||s.area===area)&&(!q||matches(s)));
 const cats=D.cats.filter(c=>cat==='all'||c.id===cat);
 const secs=cats.map(c=>[c,shown.filter(s=>s.cat===c.id)]).filter(([,l])=>l.length);
 const empty=D.cats.filter(c=>!all.some(s=>s.cat===c.id));
 const n=secs.reduce((k,[,l])=>k+l.length,0);
 document.getElementById('nmWhere').innerHTML=`Showing <b>${esc(C.name)}</b>, ${area?esc(area):'whole city'}${cat!=='all'?` · ${esc(catName(cat))}`:''}${q?` · matching “${esc(q)}”`:''} <span class="small">${n} ${n===1?'entry':'entries'}</span>`;
 const gh=q?(C.guides||[]).filter(guideHit):[];
 document.getElementById('nmRes').innerHTML=`${gh.length?`<section class="nm-sec nm-guides"><h2>How to report it</h2>${gh.map(g=>guide(g).replace('<details','<details open').replace(` id="g-${esc(g.id)}"`,'')).join('')}</section>`:''}
 ${secs.length?secs.map(([c,list])=>`
 <section class="nm-sec" aria-labelledby="nm-${c.id}">
  <h2 id="nm-${c.id}">${esc(c.name)} <span class="small">${list.length}</span></h2>
  ${group(list)}
 </section>`).join(''):`<div class="nm-c nm-empty"><p class="nm-none">Nothing matches${q?` “${esc(q)}”`:''} in ${esc(C.name)}${area?`, ${esc(area)}`:''}.</p><p class="small">Try another word or category${area?', or the whole city':''}. In an emergency, call <a href="tel:112">112</a>.</p></div>`}
 ${empty.length&&cat==='all'&&!q?`<div class="nm-c nm-empty"><p class="nm-none">Not found yet for ${esc(C.name)}: ${esc(empty.map(c=>c.name).join(', '))}</p><p class="small">LIVABLE has not yet found an official contact for these that it could check. ${empty.some(c=>c.id==='garbage'||c.id==='water')&&all.some(s=>s.cat==='municipal')?'Your municipal corporation, listed above, may handle water or garbage. ':''}Nothing is filled in by guesswork.</p></div>`:''}`;
}
box.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.city){go(b.dataset.city);pinMsg='';render();box.querySelector(`[data-city="${city}"]`).focus()}
 else if(b.dataset.cat){cat=b.dataset.cat;for(const c of box.querySelectorAll('[data-cat]'))c.setAttribute('aria-pressed',c===b);results()}
 else if(b.id==='nmLoc'){const a=document.getElementById('nmAsk'),open=a.hidden;a.hidden=!open;b.setAttribute('aria-expanded',open);if(open)document.getElementById('nmLocGo').focus()}
 else if(b.id==='nmLocGo'){document.getElementById('nmAsk').hidden=true;locate(document.getElementById('nmLoc'))}
 else if(b.id==='nmLocNo'){document.getElementById('nmAsk').hidden=true;document.getElementById('nmLoc').setAttribute('aria-expanded','false');box.querySelector('[data-city][aria-pressed="true"]').focus()}
 else if(b.id==='nmShare')share();
});
box.addEventListener('change',e=>{if(e.target.id==='nmArea'){area=e.target.value;results()}});
box.addEventListener('input',e=>{if(e.target.id==='nmQ'){q=e.target.value.trim();results()}
 else if(e.target.id==='nmPin'){const v=e.target.value.replace(/\D/g,'');e.target.value=v;if(v.length===6)pin(v)}});
function pin(v){const c=pinCity(v),msg=document.getElementById('nmLocMsg');
 if(!c){msg.textContent=`PIN ${v} is not in the ${CITIES.length} cities LIVABLE covers yet. Pick a city above.`;return}
 const hits=[...D.national,...D.cities[c].services].filter(s=>(s.address||'').includes(v)).length;
 pinMsg=`PIN ${v} is in ${D.cities[c].name}. Showing the whole city: offices are not mapped to PIN areas yet${hits?`, though ${hits} ${hits===1?'entry lists':'entries list'} this PIN in ${hits===1?'its':'their'} address`:''}.`;
 if(c!==city){go(c);render()}else msg.textContent=pinMsg}
async function share(){const C=D.cities[city],url=cityUrl(city),msg=document.getElementById('nmLocMsg');
 const data={title:`Public services in ${C.name} · LIVABLE`,text:`Official emergency, hospital, municipal, water and electricity numbers for ${C.name}, each with its source.`,url};
 try{if(navigator.share){await navigator.share(data);return}await navigator.clipboard.writeText(url);msg.textContent=`Link copied: ${url}`}
 catch(e){if(e&&e.name!=='AbortError')msg.textContent=`Copy this link to share: ${url}`}}
function locate(b){
 const msg=document.getElementById('nmLocMsg');
 if(!navigator.geolocation){msg.textContent='This browser cannot share location. Pick your city above.';return}
 b.disabled=true;msg.textContent='Asking your browser for your location…';
 navigator.geolocation.getCurrentPosition(p=>{
  const r=Math.PI/180,{latitude:la,longitude:lo}=p.coords;
  const km=c=>{const[a,o]=D.cities[c].centre;return 6371*2*Math.asin(Math.sqrt(Math.sin((a-la)*r/2)**2+Math.cos(la*r)*Math.cos(a*r)*Math.sin((o-lo)*r/2)**2))};
  const near=CITIES.reduce((x,c)=>km(c)<km(x)?c:x);
  if(km(near)>80){b.disabled=false;msg.textContent=`You seem to be outside the ${CITIES.length} cities LIVABLE covers. Pick one above.`;return}
  go(near);pinMsg='';render();
  document.getElementById('nmLocMsg').textContent=`Showing ${D.cities[city].name}, the nearest city LIVABLE covers. Your location was not saved.`;
 },e=>{b.disabled=false;msg.textContent=e&&e.code===1?'Location not shared. Pick your city above, or type your PIN code.':'Your location could not be found. Pick your city above, or type your PIN code.'},{enableHighAccuracy:false,timeout:10000,maximumAge:600000});
}
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city){city=c;area='';render()}});
render();
})();
