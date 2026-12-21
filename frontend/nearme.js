/* Around (called Near Me until December 2026; file names and addresses keep it): renders official public-service contacts from nearme-data.js. No network requests.
   Location, if the reader asks for it, is read once in the browser to pick the nearest city and then dropped:
   it is never sent anywhere, stored or put in the address bar. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const D=window.LIVABLE_NEARME,N=window.LIVABLE_NEEDS,box=document.getElementById('nm');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>`<span class="lab ${esc(v)}">${esc(LABELS[v]||v)}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
if(!D||!D.cities||!N){if(box.querySelector('.state'))box.innerHTML='<p class="state">The directory could not be loaded.</p>';return} // a city page keeps its plain list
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
// a contact nobody has re-read for this long is marked, so an old number does not pass for a fresh one
const due=v=>Date.now()-Date.parse(v)>D.recheck_days*864e5?' · due for a re-check':'';
const srcLine=(label,checked,srcs)=>`<p class="small nm-src">${lab(label)} · checked ${day(checked)}${due(checked)} · ${srcs.map(x=>`<a href="${esc(safe(x.url))}" target="_blank" rel="noopener">${srcs.length>1?esc(x.name):'Source'}</a>`).join(', ')}</p>`;
// Order inside a card: name, numbers you can tap, actions, where, then the quiet source line.
const card=s=>{const web=safe(s.web),first=s.phones[0];
 const missing=[!s.address&&'address',!s.hours&&'hours',!s.covers&&!s.area&&'area covered'].filter(Boolean);
 const more=[s.note&&esc(s.note),s.covers&&`Covers: ${esc(s.covers)}`,missing.length&&`Not listed by the source: ${missing.join(', ')}.`,`Source page: <a href="${esc(safe(s.src.url))}" target="_blank" rel="noopener">${esc(s.src.name)}</a>`].filter(Boolean);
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
// What was typed is read as a need by nearme-needs.js; a need leads to services by category, and a service to its numbers.
const {NEEDS,find,split,byId}=N;
const ORDER=['water','garbage','power','sewage','hospital','drainage','roads','streetlight','other'];
const cityList=C=>[...D.national,...C.services];
// Which of the city's own entries answer a need. An entry whose name, note or number label says so beats one that is
// only in the right category. When there is none, "ask" is the municipal corporation, offered as a place to ask, never as the answer.
const proofPhone=(n,s)=>n.proof&&s.phones.find(p=>n.proof.test(p.label));
const proven=(n,s)=>!!n.proof&&(!!proofPhone(n,s)||n.proof.test(s.name)||n.proof.test(s.note));
function serve(n,C){
 const all=cityList(C).filter(s=>n.cats.includes(s.cat)).sort((a,b)=>n.cats.indexOf(a.cat)-n.cats.indexOf(b.cat));
 const whole=all.filter(s=>!s.area&&!(n.not&&n.not(s.name))&&!((n.strict||[]).includes(s.cat)&&!proven(n,s))),sure=n.id==='power'?[]:whole.filter(s=>proven(n,s));
 const list=sure.length?sure:whole,cat=list[0]&&list[0].cat;
 const ask=list.length?null:C.services.find(s=>s.cat==='municipal'&&!s.area);
 return {list:list.filter(s=>s.cat===cat),areas:all.filter(s=>s.area),ask}}
// the problem buttons a city gets, and who handles each
const asks=()=>ORDER.map(byId);
const guideOf=(n,C)=>(C.guides||[]).find(g=>g.id===n.id);
const whoFor=(n,C)=>{const g=guideOf(n,C);if(g)return g.authority;const {list}=serve(n,C);
 if(n.id==='hospital')return list.length?`${list.length} listed`:'None listed yet';
 return list.length===1?list[0].name:list.length?`${list.length} official contacts`:'No official contact yet'};
const probs=C=>asks().map(n=>`<li><button type="button" class="nm-pq" data-g="${esc(n.id)}" aria-pressed="${n.id===pick}"><span class="nm-pq-t">${esc(n.say)}</span><span class="nm-pq-w">${esc(whoFor(n,C))}</span><span class="nm-pq-a" aria-hidden="true">→</span></button></li>`).join('');
// One plain line under each category, for people who do not know how the city's services are split.
const ABOUT={emergency:'Police, fire, ambulance and helplines. 112 works everywhere in India.',health:'Government and public hospitals, as official pages list them.',municipal:'The city’s municipal body: it usually looks after garbage, drains, local roads and streetlights.',utilities:'Who supplies water and electricity, and their complaint numbers.'};
const row=(k,v)=>`<div class="nm-r"><dt>${k}</dt><dd>${v}</dd></div>`;
const callBtn=p=>`<a class="btn sm nm-call" href="tel:${esc(tel(p))}">Call ${esc(p.n)}</a>`;
const callRow=p=>`<div class="nm-callrow"><p><a class="nm-num" href="tel:${esc(tel(p))}">${esc(p.n)}</a><span class="small">${esc(p.label)}</span></p>${callBtn(p)}</div>`;
const alsoRow=p=>`<p class="small">Also <a href="tel:${esc(tel(p))}">${esc(p.n)}</a> ${esc(p.label)}</p>`;
const foot=(label,checked,srcs)=>`<p class="pn-f nm-foot">${lab(label)}<span>Checked ${day(checked)}${due(checked)}</span>${srcs.map(x=>`<a href="${esc(safe(x.url))}" target="_blank" rel="noopener">${esc(srcs.length>1?x.name:'Source')}</a>`).join('')}</p>`;
const backBtn=C=>`<button type="button" class="linkb nm-back" id="nmBack">All of ${esc(C.name)}</button>`;
const head=(n,C,h)=>`<div class="pn-h"><span class="nm-k">${esc((GROUPS.find(g=>g.id===n.group)||{}).name)}</span>${pick?backBtn(C):''}</div>
  <h2 id="nmAnsH">${esc(h)}</h2>`;

// A written guide (Bhopal): who handles it, the right person to call, what if it is not fixed. Steps and gaps fold away.
function guideAns(n,g,C){
 const zs=C.services.filter(s=>/^zone\b/i.test(s.area||'')),re=n.role;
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
  :g.phones.length?callRow(g.phones[0])+g.phones.slice(1).map(alsoRow).join(''):'';
 return `<section class="pn nm-ans" data-need="${n.id}" aria-labelledby="nmAnsH">
  ${head(n,C,g.title)}
  <dl class="nm-rows">${row('Who handles it',esc(g.authority))}${row('What to do',what)}${row('If it is not fixed',esc(g.escalate))}${row('Area covered',zoned&&role?'One officer per municipal zone. LIVABLE has not found an official list of which localities fall in each zone.':'Not stated by the source page.')}</dl>
  <details class="nm-more"><summary>Steps, and what LIVABLE could not find</summary><ol>${g.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="small nm-miss">Not found yet: ${esc(g.gap)}</p></details>
  ${foot('officially_reported',g.checked,g.src)}
 </section>`}
// Someone may be in danger: the call comes first and nothing sits above it.
function urgentAns(n,C){
 const n112=D.national.find(s=>s.id==='erss-112'),em=C.services.find(s=>s.cat==='emergency'),ph=(em||{phones:[]}).phones;
 const own=n.proof?ph.filter(p=>n.proof.test(p.label)):[],line112={...n112.phones[0],label:'Police, fire and ambulance, anywhere in India'};
 const special=n.id==='women'||n.id==='child'; // a helpline of its own answers these; 112 is for immediate danger
 const pol=n.id==='police'?C.services.filter(s=>s.cat==='police'):[];
 const calls=special&&own.length?own.map(callRow).join('')+`<p class="nm-do">In immediate danger, call 112.</p>${callRow(line112)}`:callRow(line112)+own.map(callRow).join('');
 return `<section class="pn rust nm-ans" data-need="${n.id}" aria-labelledby="nmAnsH">
  ${head(n,C,n.name)}
  ${calls}
  ${n.id==='emergency'?ph.map(alsoRow).join(''):!own.length?`<p class="small">LIVABLE has not found a separate ${esc(n.line.toLowerCase())} number for ${esc(C.name)} on an official page.</p>`:''}
  ${n.id==='police'?`<p class="small">Local police station numbers are not listed for ${esc(C.name)} yet.${pol.map(s=>` ${esc(s.name)}: <a href="${esc(safe(s.src.url))}" target="_blank" rel="noopener">official numbers on ${esc(host(s.src.url))}</a>.`).join('')}</p>`:''}
  ${n.id==='ambulance'?`<p><button type="button" class="linkb nm-also" data-g="hospital">See government hospitals in ${esc(C.name)}</button></p>`:''}
  ${foot(n112.label,own.length||n.id==='emergency'&&em?[n112.checked,em.checked].sort()[0]:n112.checked,[n112.src,...(own.length||n.id==='emergency'&&em?[em.src]:[])])}
 </section>`}
// Why this contact, in the source's own words. When the source does not say, the page says that.
function why(n,s){const p=proofPhone(n,s)||s.phones.find(x=>/complaint/i.test(x.label));
 if(p)return `The official page lists ${esc(p.n)} for “${esc(p.label)}”.`;
 if(n.proof&&n.proof.test(s.name))return 'The office’s official name covers this.';
 if(n.proof&&n.proof.test(s.note))return esc(s.note);
 const f=s.phones[0];return `It is the official ${esc(catName(s.cat).toLowerCase())} contact LIVABLE found.${f?` The page lists ${esc(f.n)} as “${esc(f.label)}” and does not say whether it takes this kind of problem.`:''}`}
const links=s=>{const web=safe(s.web);return s.address||web?`<p class="nm-links">${s.address?`<a class="nm-lk" href="${esc(dirUrl(s))}" target="_blank" rel="noopener">Directions <span aria-hidden="true">↗</span></a>`:''}${web?`<a class="nm-lk" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))} <span aria-hidden="true">↗</span></a>`:''}</p>`:''};
// the numbers to call, the one the source ties to this need first
const calls=(n,s)=>{const f=proofPhone(n,s)||s.phones[0];return f?callRow(f)+s.phones.filter(p=>p!==f).map(alsoRow).join(''):`<p class="nm-none">No verified phone number found</p>${safe(s.web)?'':'<p class="small">The source page gives only the address.</p>'}`};
// A need with no written guide: the city's own official entries, why each fits, and the gaps.
function needAns(n,C,places){
 const {list,areas,ask}=serve(n,C),hosp=n.id==='hospital',one=!hosp&&list.length===1&&list[0];
 const near=hosp?list.filter(s=>places.some(w=>split(s.address).includes(w))):[],ents=near.length?near:list;
 const mine=areas.filter(s=>s.area===area),kind=/^zone/i.test((areas[0]||{}).area||'')?'zone':'area';
 const shared=list.length>1&&list.every(s=>s.note&&s.note===list[0].note)?list[0].note:'';
 const miss=`<p class="small nm-miss">LIVABLE has not found an official next step or time limit for ${esc(C.name)} yet.</p>`;
 // the municipal corporation as a place to ask; a disaster line is not one
 const askP=ask&&ask.phones.find(p=>!/disaster/i.test(p.label));
 const rows=one?row('Who handles it',esc(one.name))+row('What to do',calls(n,one)+links(one))+row('Why this contact',why(n,one)+(one.note&&!why(n,one).includes(esc(one.note))?` <span class="small">${esc(one.note)}</span>`:''))+row('Area covered',esc(one.covers||'Not stated by the source page.'))
  :hosp?row('Life at risk?','Call <a href="tel:112">112</a> first.')+row('Which is nearest',`LIVABLE has no map positions for hospitals, so this list is not sorted by distance. ${ents.some(s=>s.address)?'“Directions” opens a map.':''}`)
  :list.length?row('Who handles it',`One of these ${list.length}`)+(shared?row('Which one',esc(shared)):'')
  :row('Who handles it',`Not confirmed. LIVABLE has not found an official contact for this in ${esc(C.name)}.`)+row('What to do',ask?`<p class="nm-do">Ask ${esc(ask.name.replace(/:.*$/,''))} which office handles it.</p>${askP?callRow(askP):ask.phones.length?'<p class="small">The only numbers LIVABLE has for it are disaster lines, so none is shown here.</p>':''}${links(ask)}`:'LIVABLE has no official contact to offer here yet. Nothing is filled in by guesswork.');
 const src=one||(!list.length&&ask);
 return `<section class="pn nm-ans" data-need="${n.id}" aria-labelledby="nmAnsH">
  ${head(n,C,hosp?`Government hospitals in ${C.name}`:n.name)}
  <dl class="nm-rows">${rows}</dl>
  ${near.length?`<p class="nm-do">${near.length} of ${list.length} ${near.length===1?'has':'have'} an address that matches what you typed.</p>`:''}
  ${!one&&ents.length?`<ul class="nm-ents">${ents.map(s=>`<li class="nm-ent"><h3>${esc(s.name)}</h3>
   ${s.address?`<p class="nm-addr">${esc(s.address)}</p>`:''}${calls(n,s)}
   ${hosp?s.note?`<p class="small">${esc(s.note)}</p>`:'':`<p class="small">${why(n,s)}</p>`}${links(s)}${foot(s.label,s.checked,[s.src])}</li>`).join('')}</ul>`:''}
  ${mine.length?`<div><p class="nm-do">Listed under ${esc(area)}</p>${mine.map(s=>`<p class="small">${esc(s.name)}</p>${s.phones[0]?callRow(s.phones[0]):''}`).join('')}<p class="small">The source does not print which localities each office serves.</p></div>`
   :areas.length&&!hosp?`<p class="small">${areas.length} ${kind} offices too: <a href="#zones">find yours</a>.</p>`:''}
  ${hosp?'':miss}
  ${src?foot(src.label,src.checked,[src.src]):''}
 </section>`}

// Offices looked up by name, number or place: "AIIMS", "JJ hospital", "155304", "BSES".
const squash=t=>split(t).join('');
const nameHit=(s,w,n)=>/^\d+$/.test(w)?w.length>2&&s.phones.some(p=>{const d=tel(p).replace(/\D/g,'');return d===w||w.length>5&&d.includes(w)})
 :w.length>2&&split(s.name).some(t=>t.startsWith(w))||(w.length>2||n)&&[squash(s.name),squash(host(s.web).replace(/\..*$/,''))].some(t=>t.startsWith(w))||w.length>2&&host(s.web).split('.').includes(w);
const CITYWORDS={bhopal:'bhopal भोपाल',dehradun:'dehradun देहरादून',delhi:'delhi dilli दिल्ली',mumbai:'mumbai bombay मुंबई',bengaluru:'bengaluru bangalore बेंगलुरु',lucknow:'lucknow लखनऊ'};
const cityIn=ws=>CITIES.find(c=>split(CITYWORDS[c]||D.cities[c].name).some(w=>ws.includes(w)));
// "zone 5", or an area the source lists offices under ("Patel Road", or just "Patel")
const areaIn=(t,C)=>{const z=/\b(?:zone|ज़ोन|जोन)\s*(?:no\.?\s*)?(\d{1,2})\b/i.exec(t),ws=split(t),as=[...new Set(C.services.map(s=>s.area).filter(Boolean))];
 return as.find(a=>z?a.toLowerCase()==='zone '+(+z[1]):!/^zone\b/i.test(a)&&ws.includes(split(a)[0]))||''};
function lookup(C){
 const named=areaIn(q,C),drop=named?split(named):[],raw=split(q),c=cityIn(raw),cw=c?split(CITYWORDS[c]||D.cities[c].name):[];
 const ws=raw.filter(w=>!drop.includes(w)&&!cw.includes(w)),es=cityList(C);
 const r=find(ws.join(' '),w=>es.some(s=>nameHit(s,w))),n=r.need;
 const pool=n&&n.cats?es.filter(s=>n.cats.includes(s.cat)):es.filter(s=>!n);
 let hits=r.rest.length?pool.filter(s=>r.rest.some(w=>nameHit(s,w,n))):[];
 if(!n&&!hits.length&&r.rest.length)hits=es.filter(s=>r.rest.every(w=>w.length>2&&split(s.address).includes(w)));
 return {...r,named,other:c&&c!==city?c:'',hits,cityOnly:!!c&&c===city&&!ws.length}}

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
 const C=D.cities[city];
 const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(!areas.includes(area)){try{area=localStorage.getItem('livable-zone-'+city)||''}catch(e){area=''}if(!areas.includes(area))area=''}
 const zones=areas.length&&areas.every(a=>/^zone\b/i.test(a));
 document.getElementById('nmSub').innerHTML=`Say what is wrong or what you need. Around shows who handles it in <b>${esc(C.name)}</b>, how to reach them, and the official page the number comes from.`;
 const s0=document.getElementById('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 document.title=`Around ${C.name}: who to call for public services · LIVABLE`;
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
   <input id="nmQ" type="search" placeholder="No water, kachra nahi utha, hospital…" autocomplete="off" enterkeyhint="search" value="${esc(q)}">
   <ul class="nm-pqs nm-few" id="nmPqs" aria-label="Common problems">${probs(C)}</ul>
   ${asks().length>6?`<button type="button" class="linkb nm-allp" id="nmAllP" aria-controls="nmPqs" aria-expanded="false">All ${asks().length} problems</button>`:''}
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
 heed();results();zone();
}
function zone(){const z=document.getElementById('nmZone');if(!z)return;
 z.innerHTML=area?D.cities[city].services.filter(s=>s.area===area).map(card).join(''):''}
let drawn='';
function results(){
 const C=D.cities[city],r=pick?{need:byId(pick),also:[],rest:[],hits:[]}:q?lookup(C):null,n=r&&r.need;
 const full=!r||r.cityOnly,byName=r&&!full&&(r.hits.length>0||(!!r.named&&!n)),g=n&&!byName&&guideOf(n,C);
 let shown=full?cityList(C).filter(s=>!s.area):r.named&&!n?C.services.filter(s=>s.area===r.named):r.hits;
 // 21 zone cards bury the answer: fold them into one line unless a zone was asked for
 const zoned=byName&&!r.named?shown.filter(s=>s.area):[],fold=zoned.length>3;if(fold)shown=shown.filter(s=>!s.area);
 const which=r&&!full&&(!n||n.id==='municipal')&&!byName&&(!n&&!r.rest.length||/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q));
 const answer=!n||byName?'':n.urgent?urgentAns(n,C):g?guideAns(n,g,C):needAns(n,C,r.rest);
 // while typing, the problem rows step aside so the answer sits right under the search box
 const typed=!!q&&!pick,pq=box.querySelector('.nm-help .nm-pqs');if(pq)pq.hidden=typed;const ap=document.getElementById('nmAllP');if(ap)ap.hidden=typed;
 const other=r&&r.other?`<a href="${esc(cityUrl(r.other)+'?q='+encodeURIComponent(q))}">Show this for ${esc(D.cities[r.other].name)} instead</a>`:'';
 const where=!typed?'':`<span>${answer?`Read as <b>${esc(n.name)}</b> in ${esc(C.name)}${r.named?`, ${esc(r.named)}`:''}`:byName?`<b>${esc(C.name)}</b> · ${shown.length} ${shown.length===1?'match':'matches'} for “${esc(q)}”`:`<b>${esc(C.name)}</b>`}</span>${r.also.length&&answer?`<span class="small">Or did you mean ${r.also.map(x=>`<button type="button" class="linkb nm-also" data-g="${x.id}">${esc(x.name)}</button>`).join(' or ')}?</span>`:''}${other}${backBtn(C)}`;
 const html=`${answer}
 ${which?`<section class="pn nm-which"><h2>Which problem is it?</h2><ul class="nm-pqs">${probs(C)}</ul></section>`:''}
 ${fold?`<p class="nm-zonehits">${zoned.length} ${/^zone/i.test(zoned[0].area)?'zone':'area'} offices also match. <a href="#zones">Find your ${/^zone/i.test(zoned[0].area)?'zone':'area'} office</a></p>`:''}
 ${full?`<h2 class="nm-gh">Official numbers in ${esc(C.name)}</h2><div class="nm-grid">${panels(C,cityList(C),shown,true)}</div>`
  :shown.length&&byName?`<div class="nm-grid">${panels(C,cityList(C),shown,false)}</div>`
  :answer||which||fold?'':`<section class="pn dkp nm-empty"><h2>Around has nothing for “${esc(q)}” in ${esc(C.name)}</h2><p class="small">It covers emergencies, government hospitals, municipal services, water and electricity. Try one simple word, like paani, kachra, bijli or hospital, or tap one of these. In an emergency, call <a href="tel:112">112</a>.</p><ul class="nm-pqs">${probs(C)}</ul></section>`}`;
 const w=document.getElementById('nmWhere');if(w.innerHTML!==where)w.innerHTML=where;
 // the same answer is not redrawn on every key, so it does not flicker or close what was opened
 const res=document.getElementById('nmRes');if(html!==drawn||!res.innerHTML){res.innerHTML=html;drawn=html}
}
const show=id=>document.getElementById(id).scrollIntoView({behavior:still.matches?'auto':'smooth',block:'start'});
// a zone or area named in the search is used for the answer; only a zone chosen from the list is remembered
let heeded=false;
function heed(){let a=q&&!pick?areaIn(q,D.cities[city]):'';
 if(a)heeded=true;else if(heeded){heeded=false;try{a=localStorage.getItem('livable-zone-'+city)||''}catch(e){}}else return;
 if(a===area)return;area=a;const z=document.getElementById('nmArea');if(z)z.value=a;zone()}
const still=matchMedia('(prefers-reduced-motion: reduce)');
box.addEventListener('click',e=>{
 if(e.target.closest('a[href="#zones"]')){const z=document.getElementById('zones');if(z)z.open=true}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.g){pick=b.dataset.g;q=byId(pick).say;document.getElementById('nmQ').value=q;
  for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed',c.dataset.g===pick);
  heed();results();show('nmRes')}
 else if(b.id==='nmBack'){pick='';q='';document.getElementById('nmQ').value='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false');results()}
 else if(b.id==='nmLoc'){const a=document.getElementById('nmAsk'),open=a.hidden;a.hidden=!open;b.setAttribute('aria-expanded',open);if(open)document.getElementById('nmLocGo').focus()}
 else if(b.id==='nmLocGo'){document.getElementById('nmAsk').hidden=true;locate(document.getElementById('nmLoc'))}
 else if(b.id==='nmLocNo'){document.getElementById('nmAsk').hidden=true;document.getElementById('nmLoc').setAttribute('aria-expanded','false');document.getElementById('nmCity').focus()}
 else if(b.id==='nmShare')share();
 else if(b.id==='nmAllP'){const u=document.getElementById('nmPqs'),open=u.classList.toggle('nm-few')===false;b.setAttribute('aria-expanded',open);b.textContent=open?'Fewer problems':`All ${u.children.length} problems`}
});
const keepZone=()=>{try{area?localStorage.setItem('livable-zone-'+city,area):localStorage.removeItem('livable-zone-'+city)}catch(x){}};
box.addEventListener('change',e=>{if(e.target.id==='nmArea'){area=e.target.value;keepZone();zone()}
 else if(e.target.id==='nmGZ'){area=e.target.value;heeded=false;keepZone();const za=document.getElementById('nmArea');if(za)za.value=area;zone();results();document.getElementById('nmGZ').focus()}
 else if(e.target.id==='nmCity'){go(e.target.value);pinMsg='';render();document.getElementById('nmCity').focus()}});
box.addEventListener('input',e=>{if(e.target.id==='nmQ'){q=e.target.value.trim();if(pick){pick='';for(const c of box.querySelectorAll('[data-g]'))c.setAttribute('aria-pressed','false')}heed();results()}
 else if(e.target.id==='nmPin'){const v=e.target.value.replace(/\D/g,'');e.target.value=v;if(v.length===6)pin(v)}});
// Enter: put the phone keyboard away and bring the answer up
box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='nmQ'&&q&&!e.isComposing){e.target.blur();show(pick?'nmRes':'nmWhere')}});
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
const safeRender=()=>{try{render()}catch(err){box.innerHTML=fallback;console.error('Around could not draw the search; showing the plain list.',err)}};
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city){city=c;area='';safeRender()}});
safeRender();
if(q&&document.getElementById('nmWhere'))show('nmWhere'); // arrived with a question from the home page: start at the answer
})();
