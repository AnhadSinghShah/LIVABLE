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
let city=PAGE||(location.hash.slice(1).split('/')[0]),cat='all',area='',pick='',q=(new URLSearchParams(location.search).get('q')||'').slice(0,80),pinMsg='';
if(!D.cities[city]){try{city=localStorage.getItem('livable-city')}catch(e){city=''}}
if(!D.cities[city])city=CITIES[0];
const catName=id=>(D.cats.find(c=>c.id===id)||{}).name||id;
// PIN code to city, by the India Post ranges each city's own PINs fall in. Picks a city only; entries are not mapped to PIN areas.
// shortcut: whole-city ranges only (no village-level PINs outside them); add ranges when a city's coverage grows.
const PINS=[[462000,463999,'bhopal'],[248000,248999,'dehradun'],[110000,110099,'delhi'],[400001,400104,'mumbai'],[560000,560300,'bengaluru'],[226000,226999,'lucknow']];
const pinCity=v=>(PINS.find(([a,b])=>+v>=a&&+v<=b)||[])[2];
// the address this city has on its own page, for the address bar and for sharing
const cityUrl=c=>location.origin+'/nearme/'+c;
const go=c=>{city=c;area='';pick='';try{localStorage.setItem('livable-city',c)}catch(x){}history.replaceState(null,'',PAGE?c:'#'+c)};

// Four groups on screen (Emergency, Healthcare, Municipal, Utilities); the data keeps its finer categories.
const GROUPS=D.groups||D.cats.map(c=>({id:c.id,name:c.name,cats:[c.id]}));
const groupOf=s=>(GROUPS.find(g=>g.cats.includes(s.cat))||GROUPS[0]).id;
const dirUrl=s=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name+', '+s.address)}`;
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return ''}};
// One quiet line per card: label, date checked, source. Notes and gaps sit behind "More".
const srcLine=(label,checked,srcs)=>`<p class="small nm-src">${lab(label)} · checked ${day(checked)} · ${srcs.map(x=>`<a href="${esc(safe(x.url))}" target="_blank" rel="noopener">${srcs.length>1?esc(x.name):'Source'}</a>`).join(', ')}</p>`;
// Order inside a card: name, numbers you can tap, actions, where, then the quiet source line.
const card=s=>{const web=safe(s.web),first=s.phones[0];
 const missing=[!s.address&&'address',!s.hours&&'hours'].filter(Boolean);
 const more=[s.note&&esc(s.note),missing.length&&`Not listed by the source: ${missing.join(' or ')}.`,`Source page: <a href="${esc(safe(s.src.url))}" target="_blank" rel="noopener">${esc(s.src.name)}</a>`].filter(Boolean);
 return `<li class="nm-c">
  <h3>${esc(s.name)}</h3>
  ${s.area?`<p class="small nm-area">${esc(s.area)}</p>`:''}
  ${s.phones.length?`<ul class="nm-ph">${s.phones.map(p=>`<li><a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span></li>`).join('')}</ul>`:'<p class="nm-none">No verified contact found</p>'}
  ${s.address?`<p class="nm-addr">${esc(s.address)}</p>`:''}
  ${s.hours?`<p class="small">${esc(s.hours)}</p>`:''}
  <div class="nm-acts">
   ${first?`<a class="btn sm iv" href="tel:${esc(tel(first))}">Call ${esc(first.n)}</a>`:''}
   ${s.address?`<a class="nm-lk" href="${esc(dirUrl(s))}" target="_blank" rel="noopener">Directions <span aria-hidden="true">↗</span></a>`:''}
   ${web?`<a class="nm-lk" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))} <span aria-hidden="true">↗</span></a>`:''}
  </div>
  ${srcLine(s.label,s.checked,[s.src])}
  <details class="nm-more"><summary>More</summary>${more.map(x=>`<p class="small">${x}</p>`).join('')}</details>
 </li>`};
// Search reads a problem the way people say it ("Government hospital kahan hai?", "naali overflow ho rahi hai").
// Filler words are dropped so the problem word decides. Every entry here is a government service, so "government" adds nothing.
const STOP=new Set('kahan kaha kahaan kidhar hai hain h nahi nahin na aa raha rahi rahe gaya gayi gaye ho hua hui kya ka ki ke ko se mein me main par pe karun karu kare karein karna kaise kab mera meri mere hamara hamare humara yahan wahan bhi please plz pls where is are was the a an my our not no how to do does i in on of for at near me nearby find number contact complaint complain shikayat report government govt sarkari nagar कहाँ कहां है हैं नहीं में का की के को से मेरा मेरी शिकायत सरकारी'.split(' '));
// everyday words, mapped to the word the entries themselves use (the typed word still counts too)
const ALIAS={aspatal:'hospital',aspataal:'hospital','अस्पताल':'hospital',hospitals:'hospital',doctor:'hospital',dawakhana:'hospital',thana:'police','थाना':'police','पुलिस':'police',nigam:'municipal','निगम':'municipal',bmc:'municipal',corporation:'municipal',naali:'nali',nala:'nali',naala:'nali',drain:'nali',kooda:'kachra',kuda:'kachra',gaddha:'gadda',bijlee:'bijli',paani:'water',pani:'water'};
const terms=t=>t.toLowerCase().split(/[\s,.?!।/]+/).filter(w=>w&&!STOP.has(w)).map(w=>[w,ALIAS[w]].filter(Boolean));
const hay=s=>[s.name,s.area,s.address,s.web,s.src.name,catName(s.cat),(GROUPS.find(g=>g.id===groupOf(s))||{}).name,...s.phones.flatMap(p=>[p.n,p.label])].join(' ').toLowerCase();
const has=(h,vs)=>vs.some(v=>h.includes(v)||h.replace(/[\s-]/g,'').includes(v.replace(/[\s-]/g,'')));
// strict: every word somewhere in the entry; loose (only when strict finds nothing): any longer word
const matches=(s,T,loose)=>loose?T.some(vs=>vs[0].length>3&&has(hay(s),vs)):T.length>0&&T.every(vs=>has(hay(s),vs));
// The guides as residents would say them. Wording for the buttons only; the guide itself is unchanged.
const SAY={water:'Paani nahi aa raha',sewage:'Naali / sewer overflow',garbage:'Kachra nahi utha',power:'Bijli chali gayi',drainage:'Paani bhar gaya',roads:'Sadak mein gaddha',streetlight:'Streetlight band hai',other:'Park, toilet, atikraman'};
// Every city: an everyday problem leads to the city's own official entries of that kind (by the data's category).
// Where a city also has a written guide (Bhopal), the guide answers instead. Keyword matching, nothing cleverer.
const INTENTS=[
 {id:'water',cats:['water'],what:'water',not:n=>/sewer/i.test(n)&&!/water|jal/i.test(n),words:['water','paani','pani','पानी','nal','नल','tap','supply','jal','जल','tanker']},
 {id:'garbage',cats:['garbage','municipal'],what:'garbage or municipal',words:['garbage','kachra','kachara','कचरा','kooda','kuda','waste','safai','सफाई','sanitation','dustbin']},
 {id:'power',cats:['electricity'],what:'electricity',words:['electricity','bijli','बिजली','bijlee','power','outage','current','meter','light gayi']},
 {id:'sewage',cats:['water'],what:'water and sewage',words:['sewage','sewer','सीवर','gutter','nali','naali','नाली','nala','overflow','manhole']},
 {id:'hospital',cats:['hospital'],what:'government hospitals',words:['hospital','aspatal','aspataal','अस्पताल','doctor','dawakhana','ilaj','इलाज']}];
SAY.hospital='Government hospital';SAY.sewage='Naali / sewer overflow';
const ORDER=['water','garbage','power','sewage','hospital','drainage','roads','streetlight','other'];
// the problem buttons a city gets: its guides, plus the everyday problems no guide covers
const asks=C=>{const gs=C.guides||[];return ORDER.map(id=>gs.find(g=>g.id===id)||(!gs.some(g=>g.id===id)&&INTENTS.find(i=>i.id===id))).filter(Boolean)
 .concat(gs.filter(g=>!ORDER.includes(g.id)))};
const probs=C=>asks(C).map(g=>`<button type="button" class="nm-pq" data-g="${esc(g.id)}" aria-pressed="${g.id===pick}">${esc(SAY[g.id]||g.title)}<span aria-hidden="true">→</span></button>`).join('');
const intentHit=(i,T)=>T.some(vs=>vs.some(v=>v.length>2&&i.words.some(w=>w.includes(v)||v.includes(w)&&w.length>3)));
// An everyday problem in a city without a guide: the official contact first, the gap stated plainly.
// One plain line under each category, for people who do not know how the city's services are split.
const ABOUT={emergency:'Police, fire, ambulance and helplines. 112 works everywhere in India.',health:'Government and public hospitals, as official pages list them.',municipal:'The city’s municipal body: it usually looks after garbage, drains, local roads and streetlights.',utilities:'Who supplies water and electricity, and their complaint numbers.'};
const intentList=(i,all)=>all.filter(s=>i.cats.includes(s.cat)).sort((a,b)=>i.cats.indexOf(a.cat)-i.cats.indexOf(b.cat)||!!a.area-!!b.area);
const lead=(i,list)=>list.find(s=>!(i.not&&i.not(s.name)));
const answer=(i,C,list)=>{const s=lead(i,list),p=s&&s.phones[0];
 return `<li class="nm-gi nm-hit">
  <p class="small nm-say">${esc(SAY[i.id])}</p>
  <h3>${s?esc(s.name):`No official ${esc(i.what)} contact in ${esc(C.name)} yet`}</h3>
  ${!s&&list.length?`<p class="small">LIVABLE has only a ${esc(catName(list[0].cat).toLowerCase())} line that is not for ${esc(i.what)} supply; it is below.</p>`:''}
  ${s?`<p class="nm-who"><span class="small">Official contact, listed under</span>${esc(catName(s.cat))}${s.area?` · ${esc(s.area)}`:''}</p>
  <div class="nm-acts">${p?`<a class="btn sm iv" href="tel:${esc(tel(p))}">Call ${esc(p.n)}</a>`:''}${safe(s.web)?`<a class="nm-lk" href="${esc(safe(s.web))}" target="_blank" rel="noopener">${esc(host(safe(s.web)))} <span aria-hidden="true">↗</span></a>`:''}</div>
  ${p?`<p class="small nm-also">${esc(p.label)}${s.phones.slice(1).map(x=>` · also <a href="tel:${esc(tel(x))}">${esc(x.n)}</a> ${esc(x.label)}`).join('')}</p>`:'<p class="nm-none">No verified phone number found</p>'}
  ${srcLine(s.label,s.checked,[s.src])}`:`<p class="small">LIVABLE has not found one on an official page. In an emergency, call <a href="tel:112">112</a>.</p>`}
  <p class="small nm-miss">${i.id==='garbage'&&s&&s.cat!=='garbage'?`LIVABLE has no separate garbage contact for ${esc(C.name)}. `:''}LIVABLE has no step-by-step complaint guide for ${esc(C.name)} yet, so this is the official contact it has${list.length>(s?1:0)?`, with ${list.length-(s?1:0)} more below`:''}.</p>
 </li>`};

// A civic problem: issue, who handles it and what to do stay visible; steps, escalation, gaps and sources fold away.
// In search results (hit) the card leads with the action: who handles it, a Call button, the zone office.
const guide=(g,hit)=>{const p=g.phones[0],zoned=/zone/i.test(g.steps.join(' '))&&D.cities[city].services.some(s=>s.area);
 return hit?`<li class="nm-gi nm-hit">
  <p class="small nm-say">${esc(SAY[g.id]||'')}</p>
  <h3>${esc(g.title)}</h3>
  <p class="nm-who"><span class="small">Who handles it</span> ${esc(g.authority)}</p>
  <div class="nm-acts">${p?`<a class="btn sm iv" href="tel:${esc(tel(p))}">Call ${esc(p.n)}</a>`:''}${zoned?`<a class="nm-lk" href="#zones">Find your zone office <span aria-hidden="true">↓</span></a>`:''}</div>
  ${p?`<p class="small nm-also">${esc(p.label)}${g.phones.slice(1).map(x=>` · also <a href="tel:${esc(tel(x))}">${esc(x.n)}</a> ${esc(x.label)}`).join('')}</p>`:''}
  <p class="small nm-src">${lab('officially_reported')} · checked ${day(g.checked)} · ${g.src.length} official ${g.src.length===1?'source':'sources'} below</p>
  <details class="nm-more"><summary>Steps, if it is not fixed, and sources</summary>`:`<li class="nm-gi" id="g-${esc(g.id)}">
  <h3>${esc(g.title)}</h3>
  <dl class="nm-g3"><div><dt>Who handles it</dt><dd>${esc(g.authority)}</dd></div>
  <div><dt>What to do</dt><dd>${p?`Call <a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span>`:''}${zoned?`<span class="small"> or your <a href="#zones">zone office</a></span>`:''}</dd></div></dl>
  <details class="nm-more"><summary>Steps, escalation and sources</summary>
   <ol>${g.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
   ${g.phones.length>1?`<ul class="nm-ph">${g.phones.map(p=>`<li><a href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span class="small">${esc(p.label)}</span></li>`).join('')}</ul>`:''}
   <p><b>If it is not fixed:</b> ${esc(g.escalate)}</p>
   <p class="small nm-miss">Not found yet: ${esc(g.gap)}</p>
   ${srcLine('officially_reported',g.checked,g.src)}
  </details>
 </li>`};
const guideHit=(g,T)=>{const t=[g.title,...g.words].join(' ').toLowerCase();return T.some(vs=>vs.some(v=>v.length>2&&t.includes(v)))};

// Controls are drawn on city change only, so typing in the search box never loses focus.
function render(){
 const C=D.cities[city],all=[...D.national,...C.services];
 const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(!areas.includes(area))area='';
 const have=GROUPS.filter(g=>all.some(s=>groupOf(s)===g.id));
 if(cat!=='all'&&!have.some(g=>g.id===cat))cat='all';
 const zones=areas.length&&areas.every(a=>/^zone\b/i.test(a));
  document.getElementById('nmSub').innerHTML=`Official numbers for emergencies, government hospitals, the municipal corporation, water and electricity in <b>${esc(C.name)}</b>. Ask the way you would say it, like <i>paani nahi aa raha</i> or <i>bijli chali gayi</i>.`;
 const s0=document.getElementById('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 document.title=`Near Me: public services in ${C.name} · LIVABLE`;
 document.getElementById('nmTitle').textContent=`Find help in ${C.name}`;
 // the city's own Dial 100 / 101 / 108 style numbers, exactly as its helpline entry prints them
 const quick=(C.services.find(s=>s.cat==='emergency')||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 box.innerHTML=`
 <div class="nm-ctl">
  <div class="nm-sos" role="group" aria-label="Emergency numbers"><a class="btn sm iv" href="tel:112">Emergency: call 112</a>${quick.map(p=>`<a class="nm-sosn" href="tel:${esc(tel(p))}" aria-label="${esc(p.label)}: call ${esc(p.n)}">${esc(p.label.replace(/\s*\(.*\)/,''))} <b>${esc(p.n)}</b></a>`).join('')}</div>
  <div class="nm-search">
   <label class="nm-qlab" for="nmQ">What do you need help with?</label>
   <input id="nmQ" type="search" placeholder="Paani nahi aa raha, hospital, kachra…" autocomplete="off" enterkeyhint="search" value="${esc(q)}">
  </div>
  <div class="nm-probs"><p class="small" id="nmPrL">Or tap one</p><div class="nm-pqs" role="group" aria-labelledby="nmPrL">${probs(C)}</div></div>
  <details class="nm-city"><summary>Showing <b>${esc(C.name)}</b> <span class="small">· change city, use location or PIN</span></summary>
  <div class="nm-row nm-loc">
   <label class="sr" for="nmCity">City</label><select id="nmCity">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${esc(D.cities[c].name)}</option>`).join('')}</select>
   <button type="button" class="btn sm" id="nmLoc" aria-expanded="false" aria-controls="nmAsk">My location</button>
   <label class="sr" for="nmPin">PIN code</label><input id="nmPin" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="PIN code" autocomplete="postal-code">
  </div>
  <div class="nm-ask" id="nmAsk" hidden>
   <p>LIVABLE uses your location once, in this browser, only to pick the nearest of the ${CITIES.length} cities it covers. It is never sent, saved or put in the link. Offices have no map positions yet, so nothing is sorted by distance.</p>
   <div class="nm-row"><button type="button" class="btn sm iv" id="nmLocGo">Share my location once</button><button type="button" class="btn sm" id="nmLocNo">Pick a city instead</button></div>
  </div>
  </details>
  <p class="small" id="nmLocMsg" aria-live="polite">${esc(pinMsg)}</p>
  <p class="small nm-browse">Or browse official numbers</p><div class="nm-cats" role="group" aria-label="Category"><button type="button" class="nm-tab" data-cat="all" aria-pressed="${cat==='all'}">All</button>${have.map(g=>`<button type="button" class="nm-tab" data-cat="${g.id}" aria-pressed="${g.id===cat}">${esc(g.name)}</button>`).join('')}</div>
  <p class="nm-where" id="nmWhere" aria-live="polite"></p>
 </div>
 <div id="nmRes"></div>
 ${areas.length?`<details class="nm-sec nm-zone" id="zones"${area?' open':''}>
  <summary><h2>${zones?'Find my municipal zone':'Find my area office'}</h2><span class="small">${areas.length} ${zones?'zones':'areas'}</span></summary>
  <p class="small">${zones?`Each zone office lists its zonal officer, sanitation and garbage in-charge, and water and sewage engineer. LIVABLE has not yet found an official list of which localities fall in each zone; the municipal helpline can tell you yours.`:'Offices that serve one part of the city, as the source lists them.'}</p>
  <label class="sr" for="nmArea">${zones?'Zone':'Area'}</label><select id="nmArea"><option value="">Choose ${zones?'a zone':'an area'}</option>${areas.map(a=>`<option${a===area?' selected':''}>${esc(a)}</option>`).join('')}</select>
  <ul class="nm-list" id="nmZone"></ul>
 </details>`:''}
 ${(C.guides||[]).length?`<section class="nm-sec nm-guides" id="report" aria-labelledby="nm-report">
  <h2 id="nm-report">Report a problem in ${esc(C.name)}</h2>
  <p class="small">Who handles common problems and whom to call. LIVABLE does not file complaints for you.</p>
  <ul class="nm-gl">${C.guides.map(g=>guide(g)).join('')}</ul>
 </section>`:''}
 <section class="nm-sec nm-quiet">
  <h2>Citizen submissions</h2>
  ${C.submitted.length?`<ul class="nm-list">${C.submitted.map(card).join('')}</ul>`:`<p class="small">None yet. When residents send contacts, they will appear here, labelled ${lab('citizen_submitted')}, kept apart from official entries until checked. To send one, see <a href="corrections.html">Corrections</a>.</p>`}
 </section>
 <section class="nm-sec nm-quiet">
  <h2>How this list is made</h2>
  <p class="small">Every entry is copied by hand from a government, municipal, utility or public-hospital website, linked under it. ${lab('officially_reported')} means the official page says so; LIVABLE has not called the number to confirm it, which is what ${lab('verified')} would need. Numbers are shown exactly as printed. Government services are never paid placements and are never ranked by payment: order follows the source. Opening hours are shown only when the source prints them; LIVABLE never says a place is open now. Last full check: ${day(D.checked)}. Found a wrong number? <a href="corrections.html">Tell us</a>.</p>
  <p><button type="button" class="btn sm" id="nmShare">Share this page</button></p>
 </section>`;
 results();zone();
}
function zone(){const z=document.getElementById('nmZone');if(!z)return;
 z.innerHTML=area?D.cities[city].services.filter(s=>s.area===area).map(card).join(''):''}
function results(){
 const C=D.cities[city],all=[...D.national,...C.services],T=terms(q),guides=C.guides||[];
 const pool=all.filter(s=>cat==='all'||groupOf(s)===cat);
 // a tapped problem shows its guide alone; typed words show guides first, then entries
 const gh=pick?guides.filter(g=>g.id===pick):q?guides.filter(g=>guideHit(g,T)):[];
 // an everyday problem with no written guide in this city: that kind of official entry, whole-city first
 const it=gh.length?null:pick?INTENTS.find(i=>i.id===pick):q?INTENTS.find(i=>!guides.some(g=>g.id===i.id)&&intentHit(i,T)):null;
 const il=it?intentList(it,all):[];
 // one clear answer only when the city has exactly one whole-city contact of that kind (Delhi has three power companies)
 const ok=il.filter(s=>s.cat===it?.cats[0]&&!s.area&&!(it.not&&it.not(s.name)));
 const one=it&&it.id!=='hospital'&&ok.length<=1; // none: say so plainly; several (Delhi's three power companies): list them, pick none
 const ld=one?lead(it,il):null;
 // area offices live in "Find my zone"; a search finds them too
 let shown=it?il.filter(s=>s!==ld):pick?[]:q?pool.filter(s=>matches(s,T)):pool.filter(s=>!s.area),loose=false,zoneHits=0;
 const zq=/\bzone\s*(\d{1,2})\b/i.exec(q);
 if(zq&&!pick)shown=pool.filter(s=>(s.area||'').toLowerCase()==='zone '+(+zq[1])); // "zone 5" is that zone, not every number with a 5
 if(q&&!pick&&!shown.length&&!gh.length&&!it){shown=pool.filter(s=>matches(s,T,true));loose=shown.length>0}
 // 21 zone cards for "municipal" bury the answer: fold them into one line unless a zone or number was asked for
 if(q&&!/zone|\d/i.test(q)){const z=shown.filter(s=>s.area);if(z.length>3){zoneHits=z.length;shown=shown.filter(s=>!s.area)}}
 const secs=GROUPS.map(g=>[g,shown.filter(s=>groupOf(s)===g.id)]).filter(([,l])=>l.length);
 const empty=GROUPS.filter(g=>!all.some(s=>groupOf(s)===g.id));
 const n=secs.reduce((k,[,l])=>k+l.length,0);
 const rep=document.getElementById('report');if(rep)rep.hidden=!!q;
 // while typing, the problem buttons step aside so the answer sits right under the search box
 const back=pick?`<p class="small"><button type="button" class="linkb" id="nmBack">See all official numbers in ${esc(C.name)}</button></p>`:'';
 const pr=box.querySelector('.nm-ctl>.nm-probs');if(pr)pr.hidden=!!q&&!pick;
 document.getElementById('nmWhere').innerHTML=pick?'':`<b>${esc(C.name)}</b>${cat!=='all'?` · ${esc((GROUPS.find(g=>g.id===cat)||{}).name)}`:''}${q?` · matching “${esc(q)}”`:''} <span class="small">${n} ${n===1?'entry':'entries'}${loose?', closest matches':''}</span>`;
 const which=q&&!gh.length&&!it&&/complain|shikayat|शिकायत|report|problem/i.test(q);
 document.getElementById('nmRes').innerHTML=`${gh.length?`<section class="nm-sec nm-guides nm-hits" aria-label="Who handles it"><ul class="nm-gl">${gh.map(g=>guide(g,true)).join('')}</ul></section>`:''}
 ${which?`<div class="nm-probs nm-which"><p>Which problem is it?</p><div class="nm-pqs">${probs(C)}</div></div>`:''}
 ${it&&one?`<section class="nm-sec nm-guides nm-hits" aria-label="Official contact"><ul class="nm-gl">${answer(it,C,il)}</ul></section>`:''}
 ${it&&!one&&il.length?`<p class="nm-zonehits">${esc(C.name)} has ${il.filter(s=>!s.area).length} official ${it.id==='hospital'?'government and public hospitals listed':`contacts for ${esc(it.what)}`}. ${it.id==='hospital'?'Each card has its number, address and source.':il.every(s=>s.note&&s.note===il[0].note)?esc(il[0].note):'If you are not sure which one serves you, each card’s “More” has what the source says.'}</p>`:''}
 ${zoneHits?`<p class="nm-zonehits">${zoneHits} ${/^zone/i.test(all.find(s=>s.area).area)?'zone':'area'} offices also match. <a href="#zones">Find your ${/^zone/i.test(all.find(s=>s.area).area)?'zone':'area'} office</a></p>`:''}
 ${secs.length?secs.map(([g,list])=>`
 <section class="nm-sec" aria-labelledby="nm-${g.id}">
  <h2 id="nm-${g.id}">${esc(g.name)} <span class="small">${list.length}</span></h2>
  ${!q&&ABOUT[g.id]?`<p class="small nm-about">${ABOUT[g.id]}</p>`:''}
  ${g.id==='emergency'&&!q&&!all.some(s=>s.cat==='police'&&s.phones.length)?`<p class="small nm-miss">Local police station numbers: not listed yet for ${esc(C.name)}, because LIVABLE has not copied them from an official page. For police, call <a href="tel:112">112</a>.</p>`:''}
  <ul class="nm-list">${list.map(card).join('')}</ul>
 </section>`).join(''):gh.length||which||zoneHits||it?'':`<div class="nm-c nm-empty"><p class="nm-none">Nothing matches${q?` “${esc(q)}”`:''} in ${esc(C.name)}.</p><p class="small">Try one simple word, like paani, kachra, bijli or hospital${cat!=='all'?', or choose “All”':''}, or tap one of these. In an emergency, call <a href="tel:112">112</a>.</p><div class="nm-pqs">${probs(C)}</div></div>`}
 ${back}
 ${empty.length&&cat==='all'&&!q?`<p class="small nm-notyet">Not found yet for ${esc(C.name)}: ${esc(empty.map(g=>g.name).join(', '))}. Nothing is filled in by guesswork.</p>`:''}`;
}
const still=matchMedia('(prefers-reduced-motion: reduce)');
box.addEventListener('click',e=>{
 if(e.target.closest('a[href="#zones"]')){const z=document.getElementById('zones');if(z)z.open=true}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.g){pick=b.dataset.g;q=SAY[pick]||((D.cities[city].guides||[]).find(x=>x.id===pick)||{}).title||pick;document.getElementById('nmQ').value=q;
  for(const c of box.querySelectorAll('.nm-probs [data-g]'))c.setAttribute('aria-pressed',c.dataset.g===pick);
  results();document.getElementById('nmRes').scrollIntoView({behavior:still.matches?'auto':'smooth',block:'start'})}
 else if(b.id==='nmBack'){pick='';q='';document.getElementById('nmQ').value='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false');results()}
 else if(b.dataset.cat){cat=b.dataset.cat;if(pick){pick='';q='';document.getElementById('nmQ').value='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false')}for(const c of box.querySelectorAll('[data-cat]'))c.setAttribute('aria-pressed',c===b);results()}
 else if(b.id==='nmLoc'){const a=document.getElementById('nmAsk'),open=a.hidden;a.hidden=!open;b.setAttribute('aria-expanded',open);if(open)document.getElementById('nmLocGo').focus()}
 else if(b.id==='nmLocGo'){document.getElementById('nmAsk').hidden=true;locate(document.getElementById('nmLoc'))}
 else if(b.id==='nmLocNo'){document.getElementById('nmAsk').hidden=true;document.getElementById('nmLoc').setAttribute('aria-expanded','false');document.getElementById('nmCity').focus()}
 else if(b.id==='nmShare')share();
});
box.addEventListener('change',e=>{if(e.target.id==='nmArea'){area=e.target.value;zone()}
 else if(e.target.id==='nmCity'){go(e.target.value);pinMsg='';render();document.getElementById('nmCity').focus()}});
box.addEventListener('input',e=>{if(e.target.id==='nmQ'){q=e.target.value.trim();if(pick){pick='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false')}results()}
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
const fallback=box.innerHTML;
const safeRender=()=>{try{render()}catch(err){box.innerHTML=fallback;console.error('Near Me could not draw the search; showing the plain list.',err)}};
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city){city=c;area='';safeRender()}});
safeRender();
})();
