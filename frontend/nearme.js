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
let city=PAGE||(location.hash.slice(1).split('/')[0]),area='',pick='',q=(new URLSearchParams(location.search).get('q')||'').slice(0,80),pinMsg='';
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
// What a problem row says under its name: who handles it (Bhopal's guides) or the city's own official entry of that kind.
const whoFor=(g,all)=>{if(g.authority)return g.authority;const l=intentList(g,all).filter(s=>!s.area);
 if(g.id==='hospital')return l.length?`${l.length} listed`:'None listed yet';const ok=l.filter(s=>!(g.not&&g.not(s.name)));
 return ok.length===1?ok[0].name:ok.length?`${ok.length} official contacts`:'No official contact yet'};
const probs=(C,all)=>asks(C).map(g=>`<li><button type="button" class="nm-pq" data-g="${esc(g.id)}" aria-pressed="${g.id===pick}"><span class="nm-pq-t">${esc(SAY[g.id]||g.title)}</span><span class="nm-pq-w">${esc(whoFor(g,all))}</span><span class="nm-pq-a" aria-hidden="true">→</span></button></li>`).join('');
const intentHit=(i,T)=>T.some(vs=>vs.some(v=>v.length>2&&i.words.some(w=>w.includes(v)||v.includes(w)&&w.length>3)));
// One plain line under each category, for people who do not know how the city's services are split.
const ABOUT={emergency:'Police, fire, ambulance and helplines. 112 works everywhere in India.',health:'Government and public hospitals, as official pages list them.',municipal:'The city’s municipal body: it usually looks after garbage, drains, local roads and streetlights.',utilities:'Who supplies water and electricity, and their complaint numbers.'};
const intentList=(i,all)=>all.filter(s=>i.cats.includes(s.cat)).sort((a,b)=>i.cats.indexOf(a.cat)-i.cats.indexOf(b.cat)||!!a.area-!!b.area);
const row=(k,v)=>`<div class="nm-r"><dt>${k}</dt><dd>${v}</dd></div>`;
const callBtn=p=>`<a class="btn sm nm-call" href="tel:${esc(tel(p))}">Call ${esc(p.n)}</a>`;
const callRow=p=>`<div class="nm-callrow"><p><a class="nm-num" href="tel:${esc(tel(p))}">${esc(p.n)}</a><span class="small">${esc(p.label)}</span></p>${callBtn(p)}</div>`;
const foot=(label,checked,srcs)=>`<p class="pn-f nm-foot">${lab(label)}<span>Checked ${day(checked)}</span>${srcs.map(x=>`<a href="${esc(safe(x.url))}" target="_blank" rel="noopener">${esc(srcs.length>1?x.name:'Source')}</a>`).join('')}</p>`;
const backBtn=C=>`<button type="button" class="linkb nm-back" id="nmBack">All of ${esc(C.name)}</button>`;

// Which officer in a zone office fits which problem, as Bhopal's guide steps name them
// (water and sewage: the water works engineer; garbage: the sanitation in-charge; the rest: the zonal officer).
const ROLE={water:/water works/i,sewage:/water works/i,garbage:/sanitation/i,drainage:/zonal officer/i,roads:/zonal officer/i,streetlight:/zonal officer/i,other:/zonal officer/i};
// A written guide (Bhopal): who handles it, the right person to call, what if it is not fixed. Steps and gaps fold away.
function guideAns(g,C){
 const zs=C.services.filter(s=>/^zone\b/i.test(s.area||'')),re=ROLE[g.id];
 const zoned=re&&zs.length&&/zone/i.test(g.steps.join(' '));
 // the officer's role as the directory prints it, without the name: "Water works and sewage, assistant engineer" -> "assistant engineer for water works and sewage"
 const role=zoned&&((zs[0].phones.find(p=>re.test(p.label))||{}).label||'').replace(/,\s*(श्री|श्रीमती).*$/,'').replace(/^(.+?), (assistant engineer)$/,'$2 for $1').replace(/\b[A-Z](?=[a-z])/g,m=>m.toLowerCase());
 const z=zoned&&zs.find(s=>s.area===area),zp=z&&z.phones.find(p=>re.test(p.label));
 const help=g.phones.length?`${g.phones.map(p=>`<a href="tel:${esc(tel(p))}">${esc(p.n)}</a>`).join(' or ')} (${esc(g.phones[0].label)})`:'';
 const what=zoned&&role?`<p class="nm-do">Call your zone’s ${esc(role)}.</p>
   <label class="nm-zl" for="nmGZ">Your zone</label>
   <select id="nmGZ"><option value="">Choose your zone</option>${zs.map(s=>`<option${s.area===area?' selected':''}>${esc(s.area)}</option>`).join('')}</select>
   ${zp?callRow(zp):''}
   ${help?`<p class="small nm-help">${zp?'Or call':'Not sure of your zone? Ask'} ${help}. The corporation’s website does not say which complaints these numbers take.</p>`:''}`
  :g.phones.length?callRow(g.phones[0])+g.phones.slice(1).map(p=>`<p class="small">Also <a href="tel:${esc(tel(p))}">${esc(p.n)}</a> ${esc(p.label)}</p>`).join(''):'';
 return `<section class="pn nm-ans" aria-labelledby="nmAnsH">
  <div class="pn-h"><span class="nm-k">${esc(SAY[g.id]||'Problem')}</span>${pick?backBtn(C):''}</div>
  <h2 id="nmAnsH">${esc(g.title)}</h2>
  <dl class="nm-rows">${row('Who handles it',esc(g.authority))}${row('What to do',what)}${row('If it is not fixed',esc(g.escalate))}</dl>
  <details class="nm-more"><summary>Steps, and what LIVABLE could not find</summary><ol>${g.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="small nm-miss">Not found yet: ${esc(g.gap)}</p></details>
  ${foot('officially_reported',g.checked,g.src)}
 </section>`}
// An everyday problem with no written guide: the city's own official entries of that kind, stated gaps, nothing picked for you.
function intentAns(i,C,all){
 const l=intentList(i,all),whole=l.filter(s=>!s.area),list=whole.filter(s=>!(i.not&&i.not(s.name))),skip=whole.filter(s=>i.not&&i.not(s.name)),areaN=l.filter(s=>s.area).length;
 const kind=/^zone/i.test((l.find(s=>s.area)||{}).area||'')?'zone':'area';
 const head=i.id==='hospital'?`Government hospitals in ${C.name}`:list.length===1?list[0].name:list.length?`${list.length} official ${i.what} contacts in ${C.name}`:`No official ${i.what} contact in ${C.name} yet`;
 const shared=list.length>1&&list.every(s=>s.note&&s.note===list[0].note)?list[0].note:'';
 const ent=s=>{const p=s.phones[0],web=safe(s.web);return `<li class="nm-ent">
   ${list.length>1||i.id==='hospital'?`<h3>${esc(s.name)}</h3>`:''}
   ${s.address?`<p class="nm-addr">${esc(s.address)}</p>`:''}
   ${p?callRow(p)+s.phones.slice(1).map(x=>`<p class="small">Also <a href="tel:${esc(tel(x))}">${esc(x.n)}</a> ${esc(x.label)}</p>`).join(''):'<p class="nm-none">No verified phone number found</p>'}
   <p class="nm-links">${s.address?`<a class="nm-lk" href="${esc(dirUrl(s))}" target="_blank" rel="noopener">Directions <span aria-hidden="true">↗</span></a>`:''}${web?`<a class="nm-lk" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))} <span aria-hidden="true">↗</span></a>`:''}</p>
   ${foot(s.label,s.checked,[s.src])}</li>`};
 return `<section class="pn nm-ans" aria-labelledby="nmAnsH">
  <div class="pn-h"><span class="nm-k">${esc(SAY[i.id])}</span>${pick?backBtn(C):''}</div>
  <h2 id="nmAnsH">${esc(head)}</h2>
  ${list.length&&i.id!=='hospital'?`<dl class="nm-rows">${row('Listed under',esc(catName(list[0].cat)))}${shared?row('Which one',esc(shared)):''}</dl>`:''}
  ${list.length?`<ul class="nm-ents">${list.map(ent).join('')}</ul>`:`<p class="nm-do">LIVABLE has not found one on an official page.${skip.length?` It has only ${esc(skip.map(s=>s.name).join(', '))}, which is for sewerage, not supply: see ${esc(catName(skip[0].cat))} below.`:''} In an emergency, call <a href="tel:112">112</a>.</p>`}
  ${areaN?`<p class="small">${areaN} ${kind} offices too: <a href="#zones">find yours</a>.</p>`:''}
  ${i.id!=='hospital'?`<p class="small nm-miss">${i.id==='garbage'&&list[0]&&list[0].cat!=='garbage'?`LIVABLE has no separate garbage contact for ${esc(C.name)}. `:''}LIVABLE has no step-by-step complaint guide for ${esc(C.name)} yet.</p>`:''}
 </section>`}
const guideHit=(g,T)=>{const t=[g.title,...g.words].join(' ').toLowerCase();return T.some(vs=>vs.some(v=>v.length>2&&t.includes(v)))};
// The four categories as panels. Whole-city entries only; zone and area offices have their own finder.
const panels=(C,all,list,full)=>GROUPS.map(g=>{const l=list.filter(s=>groupOf(s)===g.id);if(!full&&!l.length)return '';
 return `<section class="pn dkp nm-grp" aria-labelledby="nm-${g.id}">
  <div class="pn-h"><h2 id="nm-${g.id}">${esc(g.name)}</h2><span class="small">${l.length||'None yet'}</span></div>
  ${full&&ABOUT[g.id]?`<p class="small nm-about">${ABOUT[g.id]}</p>`:''}
  ${g.id==='emergency'&&full&&!all.some(s=>s.cat==='police'&&s.phones.length)?`<p class="small nm-miss">Local police station numbers are not listed for ${esc(C.name)}: LIVABLE has not copied them from an official page. For police, call <a href="tel:112">112</a>.</p>`:''}
  ${l.length?`<ul class="nm-list">${l.map(card).join('')}</ul>`:`<p class="small nm-miss">Not found yet for ${esc(C.name)}. Nothing is filled in by guesswork.</p>`}
 </section>`}).join('');

// Controls are drawn on city change only, so typing in the search box never loses focus.
function render(){
 const C=D.cities[city],all=[...D.national,...C.services];
 const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(!areas.includes(area)){try{area=localStorage.getItem('livable-zone-'+city)||''}catch(e){area=''}if(!areas.includes(area))area=''}
 const zones=areas.length&&areas.every(a=>/^zone\b/i.test(a));
 document.getElementById('nmSub').innerHTML=`Official numbers for emergencies, government hospitals, the municipal corporation, water and electricity in <b>${esc(C.name)}</b>. Ask the way you would say it, like <i>paani nahi aa raha</i> or <i>bijli chali gayi</i>.`;
 const s0=document.getElementById('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 document.title=`Near Me: public services in ${C.name} · LIVABLE`;
 document.getElementById('nmTitle').textContent=`Find help in ${C.name}`;
 // the city's own Dial 100 / 101 / 108 style numbers, exactly as its helpline entry prints them
 const em=C.services.find(s=>s.cat==='emergency'),quick=(em||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 box.innerHTML=`
 <div class="nm-top">
  <section class="pn rust nm-em" aria-labelledby="nmEmH">
   <h2 class="nm-k" id="nmEmH">Emergency</h2>
   <a class="nm-112" href="tel:112" aria-label="Call 112, emergency"><span class="big">112</span><span class="nm-112t">Police, fire and ambulance. Works anywhere in India.</span></a>
   ${quick.length?`<ul class="nm-emr">${quick.map(p=>`<li><a href="tel:${esc(tel(p))}" aria-label="${esc(p.label)}: call ${esc(p.n)}"><span>${esc(p.label.replace(/\s*\(.*\)/,''))}</span><b>${esc(p.n)}</b></a></li>`).join('')}</ul>`:''}
   <p class="pn-f">From 112.gov.in${em?` and ${esc(em.src.name)}`:''} · checked ${day(em?em.checked:D.national[0].checked)}</p>
  </section>
  <section class="pn nm-help" aria-labelledby="nmQL">
   <label class="nm-qlab" id="nmQL" for="nmQ">What do you need help with?</label>
   <input id="nmQ" type="search" placeholder="Paani nahi aa raha, hospital, kachra…" autocomplete="off" enterkeyhint="search" value="${esc(q)}">
   <ul class="nm-pqs nm-few" id="nmPqs" aria-label="Common problems">${probs(C,all)}</ul>
   ${asks(C).length>6?`<button type="button" class="linkb nm-allp" id="nmAllP" aria-controls="nmPqs" aria-expanded="false">All ${asks(C).length} problems</button>`:''}
  </section>
 </div>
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
 <p class="nm-where" id="nmWhere" aria-live="polite"></p>
 <div id="nmRes"></div>
 ${areas.length?`<details class="pn dkp nm-zone" id="zones"${area?' open':''}>
  <summary><h2>${zones?'Find my municipal zone':'Find my area office'}</h2><span class="small">${areas.length} ${zones?'zones':'areas'}</span></summary>
  <p class="small">${zones?`Each zone office lists its zonal officer, sanitation and garbage in-charge, and water and sewage engineer. LIVABLE has not yet found an official list of which localities fall in each zone; the municipal helpline can tell you yours.`:'Offices that serve one part of the city, as the source lists them.'}</p>
  <label class="sr" for="nmArea">${zones?'Zone':'Area'}</label><select id="nmArea"><option value="">Choose ${zones?'a zone':'an area'}</option>${areas.map(a=>`<option${a===area?' selected':''}>${esc(a)}</option>`).join('')}</select>
  <ul class="nm-list" id="nmZone"></ul>
 </details>`:''}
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
 // a tapped problem shows its answer alone; typed words show the answer first, then matching entries
 const g=pick?guides.find(x=>x.id===pick):q?guides.find(x=>guideHit(x,T)):null;
 const it=g?null:pick?INTENTS.find(i=>i.id===pick):q?INTENTS.find(i=>!guides.some(x=>x.id===i.id)&&intentHit(i,T)):null;
 let shown=pick||it||g?[]:q?all.filter(s=>matches(s,T)):all.filter(s=>!s.area),loose=false,zoneHits=0;
 const zq=/\bzone\s*(\d{1,2})\b/i.exec(q);
 if(zq&&!pick)shown=all.filter(s=>(s.area||'').toLowerCase()==='zone '+(+zq[1])); // "zone 5" is that zone, not every number with a 5
 if(q&&!pick&&!shown.length&&!g&&!it){shown=all.filter(s=>matches(s,T,true));loose=shown.length>0}
 // 21 zone cards for "municipal" bury the answer: fold them into one line unless a zone or number was asked for
 if(q&&!/zone|\d/i.test(q)){const z=shown.filter(s=>s.area);if(z.length>3){zoneHits=z.length;shown=shown.filter(s=>!s.area)}}
 const n=shown.length;
 // while typing, the problem rows step aside so the answer sits right under the search box
 const pq=box.querySelector('.nm-help .nm-pqs');if(pq)pq.hidden=!!q&&!pick;const ap=document.getElementById('nmAllP');if(ap)ap.hidden=!!q&&!pick;
 document.getElementById('nmWhere').innerHTML=!q||pick?'':`<b>${esc(C.name)}</b> · matching “${esc(q)}” <span class="small">${n} ${n===1?'entry':'entries'}${loose?', closest matches':''}</span>${backBtn(C)}`;
 const which=q&&!g&&!it&&/complain|shikayat|शिकायत|report|problem/i.test(q);
 document.getElementById('nmRes').innerHTML=`${g?guideAns(g,C):it?intentAns(it,C,all):''}
 ${which?`<section class="pn nm-which"><h2>Which problem is it?</h2><ul class="nm-pqs">${probs(C,all)}</ul></section>`:''}
 ${zoneHits?`<p class="nm-zonehits">${zoneHits} ${/^zone/i.test(all.find(s=>s.area).area)?'zone':'area'} offices also match. <a href="#zones">Find your ${/^zone/i.test(all.find(s=>s.area).area)?'zone':'area'} office</a></p>`:''}
 ${pick||it?'':q?(n?`<div class="nm-grid">${panels(C,all,shown,false)}</div>`:g||which||zoneHits?'':`<section class="pn dkp nm-empty"><h2>Nothing matches “${esc(q)}” in ${esc(C.name)}</h2><p class="small">Try one simple word, like paani, kachra, bijli or hospital, or tap one of these. In an emergency, call <a href="tel:112">112</a>.</p><ul class="nm-pqs">${probs(C,all)}</ul></section>`)
  :`<h2 class="nm-gh">Official numbers in ${esc(C.name)}</h2><div class="nm-grid">${panels(C,all,shown,true)}</div>`}`;
}
const still=matchMedia('(prefers-reduced-motion: reduce)');
box.addEventListener('click',e=>{
 if(e.target.closest('a[href="#zones"]')){const z=document.getElementById('zones');if(z)z.open=true}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.g){pick=b.dataset.g;q=SAY[pick]||((D.cities[city].guides||[]).find(x=>x.id===pick)||{}).title||pick;document.getElementById('nmQ').value=q;
  for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed',c.dataset.g===pick);
  results();document.getElementById('nmRes').scrollIntoView({behavior:still.matches?'auto':'smooth',block:'start'})}
 else if(b.id==='nmBack'){pick='';q='';document.getElementById('nmQ').value='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false');results()}
 else if(b.id==='nmLoc'){const a=document.getElementById('nmAsk'),open=a.hidden;a.hidden=!open;b.setAttribute('aria-expanded',open);if(open)document.getElementById('nmLocGo').focus()}
 else if(b.id==='nmLocGo'){document.getElementById('nmAsk').hidden=true;locate(document.getElementById('nmLoc'))}
 else if(b.id==='nmLocNo'){document.getElementById('nmAsk').hidden=true;document.getElementById('nmLoc').setAttribute('aria-expanded','false');document.getElementById('nmCity').focus()}
 else if(b.id==='nmShare')share();
 else if(b.id==='nmAllP'){const u=document.getElementById('nmPqs'),open=u.classList.toggle('nm-few')===false;b.setAttribute('aria-expanded',open);b.textContent=open?'Fewer problems':`All ${u.children.length} problems`}
});
const keepZone=()=>{try{area?localStorage.setItem('livable-zone-'+city,area):localStorage.removeItem('livable-zone-'+city)}catch(x){}};
box.addEventListener('change',e=>{if(e.target.id==='nmArea'){area=e.target.value;keepZone();zone()}
 else if(e.target.id==='nmGZ'){area=e.target.value;keepZone();const za=document.getElementById('nmArea');if(za)za.value=area;zone();results();document.getElementById('nmGZ').focus()}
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
