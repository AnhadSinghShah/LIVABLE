/* Around (called Near Me until December 2026; file names and addresses keep it): one need in, one answer out.
   Every number comes from nearme-data.js; nothing here writes, guesses or ranks a contact.
   Sent to LIVABLE's database: only a count, "this number was tapped / worked / did not work". Never the words typed, who tapped, or where they are. */
'use strict';
document.documentElement.classList.add('js');
// The home page was the city record until 23 December 2026. Links to its cities and sections still work.
if('home' in document.body.dataset&&(/[?&]city=/.test(location.search)||/^#(swipe|today|reps|air|numbers|map|news|next|about|pic)$/.test(location.hash)))location.replace('/city'+location.search+location.hash);
(()=>{
const D=window.LIVABLE_NEARME,S=window.LIVABLE_SERVICES,N=window.LIVABLE_NEEDS,AREAS=window.LIVABLE_AREAS||{},main=document.getElementById('main'),box=document.getElementById('nm');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>`<span class="lab ${esc(v)}">${esc(LABELS[v]||v)}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
if(!D||!D.cities||!N){if(box.querySelector('.state'))box.innerHTML='<p class="state">The directory could not be loaded.</p>';return} // a city page keeps its plain list
D.cities.bhopal.guides=S.guides.filter(g=>!g.everywhere);D.guides=S.guides.filter(g=>g.everywhere);
const {find,split,byId,waited,risky,notCity}=N;
const $=id=>document.getElementById(id);
const CITIES=Object.keys(D.cities);
const PAGE=document.body.dataset.city||''; // set on the home page, the answer pages (fix/<need>.html) and the city pages (nearme/<city>.html)
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
let city=PAGE||location.hash.slice(1).split('/')[0],q=(new URLSearchParams(location.search).get('q')||'').slice(0,80);
const BASE=document.body.dataset.base||'',NEED0=new URLSearchParams(location.search).get('need')||document.body.dataset.need||''; // ?need=water: a shared answer opens on the answer
const OWN=document.body.dataset.need||'',H1=$('nmTitle').textContent; // an answer page's own need and heading
let pick=(byId(NEED0)||{}).id||'',all=false,mine=false,area='',ward='',place=null,typed=false,pickedFor=null,one=''; // one: the office picked when several could answer
if(!D.cities[city])city=keep.get('livable-city');
if(!D.cities[city])city=CITIES[0];
// PIN code to city, by the India Post ranges each city's own PINs fall in. The zone, where one is known, comes from nearme-areas.js.
// shortcut: whole-city ranges only (no village-level PINs outside them); add ranges when a city's coverage grows.
const PINS=[[462000,463999,'bhopal'],[248000,248999,'dehradun'],[110000,110099,'delhi'],[400001,400104,'mumbai'],[560000,560300,'bengaluru'],[226000,226999,'lucknow']];
const pinCity=v=>(PINS.find(([a,b])=>+v>=a&&+v<=b)||[])[2];

// ---------- counting: a tap, a number, a day. No cookie, no id. Only the live site counts, so previews and tests do not.
const CFG=window.LIVABLE_CONFIG||{};
function count(kind,d){if(LIVE)rpc('around_count',{p_city:city,p_need:d.need.replace('_',''),p_number:d.n,p_kind:kind}).catch(()=>{})} // a lost count never gets in the way of a call

// How well Around works, as four daily totals per city: searches answered, searches not answered, phones that got a first answer, phones that came back.
const rpc=(f,b)=>fetch(CFG.supabaseUrl+'/rest/v1/rpc/'+f,{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:CFG.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify(b)});
const LIVE=location.hostname==='livable.pages.dev'&&!!CFG.supabaseUrl&&!!CFG.supabaseAnonKey;
const use=k=>{if(LIVE)rpc('around_use_add',{p_city:city,p_kind:k}).catch(()=>{})};
// A search counts once, when the person stops typing it: "pani", "pani na" and "pani nahi" are one search.
const counted=new Set();
function settle(){if(pick||q.length<3||counted.has(q))return;counted.add(q);use(solved?'answered':'missed')}
// This phone keeps the date of its first answer. An answer on a later day within 30 days counts once as "back". Only the total is sent.
function visit(){const k='livable-around-first',[d,b]=keep.get(k).split('|'),t=today(),age=d?(Date.parse(t)-Date.parse(d))/864e5:99;
 if(!d||age>30){keep.set(k,t);use('first')}else if(age>0&&!b){keep.set(k,d+'|b');use('back')}}

// ---------- small pieces
const GROUPS=D.groups;
const dirUrl=s=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name+', '+s.address)}`;
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return ''}};
// a contact nobody has re-read for this long is marked, so an old number does not pass for a fresh one
const old=v=>Date.now()-Date.parse(v)>D.recheck_days*864e5,due=v=>old(v)?', due for a re-check':'';
// LIVABLE's own call to a number ("calls" in nearme-data.js). A number is due when its page or its call is old, or when nobody answered; it then sits below fresher ones.
const callOf=p=>(D.cities[city].calls||{})[tel(p)];
const stale=(p,at)=>{const c=callOf(p);return old(at)||!!c&&(old(c.called)||!c.answered)};
const fresh=(ps,at)=>[...ps].sort((a,b)=>stale(a,at)-stale(b,at)),freshCards=l=>[...l].sort((a,b)=>old(a.checked)-old(b.checked));
const callNote=(p,at)=>{const c=callOf(p),t=[c?`Last called by LIVABLE: ${day(c.called)}. ${c.answered?'Someone answered.':'Nobody answered.'}${c.called_note?' '+esc(c.called_note):''}`:'',stale(p,at)?'Due for a re-check.':''].filter(Boolean).join(' ');return t?`<small class="ar-called">${t}</small>`:''};
const ext=(u,t)=>safe(u)?`<a href="${esc(safe(u))}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t);
const srcLine=(label,checked,srcs)=>`<p class="ar-src">${lab(label)}<span>Checked ${day(checked)}${due(checked)}</span><span>Source: ${srcs.map(x=>ext(x.url,x.name)).join(', ')}</span></p>`;
const tag=t=>`<span class="pill">${esc(t)}</span>`;
const callA=(p,need,cls='')=>`<a class="ar-call ${cls}" href="tel:${esc(tel(p))}" data-need="${esc(need)}">Call ${esc(p.n)}</a>`;
// the officer's job as the directory prints it, without the name
const job=l=>l.replace(/,\s*(श्री|श्रीमती|सुश्री|डॉ).*$/,'');

// ---------- which of the city's own entries answer a need
const cityList=C=>[...D.national,...C.services];
const proofPhone=(n,s)=>n.proof&&s.phones.find(p=>n.proof.test(p.label));
const proven=(n,s)=>!!n.proof&&(!!proofPhone(n,s)||n.proof.test(s.name)||n.proof.test(s.note));
// An entry whose name, note or number label says so beats one that is only in the right category. When there is none,
// "ask" is the municipal corporation, offered as a place to ask, never as the answer.
function serve(n,C){
 const ents=cityList(C).filter(s=>n.cats.includes(s.cat)&&!s.area).sort((a,b)=>n.cats.indexOf(a.cat)-n.cats.indexOf(b.cat));
 const whole=ents.filter(s=>!(n.not&&n.not(s.name))&&!((n.strict||[]).includes(s.cat)&&!proven(n,s))),sure=n.cats[0]==='electricity'?[]:whole.filter(s=>proven(n,s));
 let list=sure.length?sure:whole;list=list.filter(s=>s.cat===list[0].cat);
 const help=n.id==='hospital'?[]:list.filter(s=>s.phones.some(p=>/help|complaint|control|call cent/i.test(p.label)));
 if(help.length===1)list=help;
 return {list:freshCards(list),ask:list.length?null:C.services.find(s=>s.cat==='municipal'&&!s.area)}}
// Why this contact, in the source's own words. When the source does not say, the page says that.
function why(n,s){const p=proofPhone(n,s)||s.phones.find(x=>/complaint/i.test(x.label)),f=s.phones[0];
 if(p)return `The official page lists ${esc(p.n)} for “${esc(p.label)}”.`;
 if(n.id==='hospital')return esc(s.note);
 if(n.proof&&n.proof.test(s.name))return 'The office’s official name covers this.';
 if(n.proof&&n.proof.test(s.note))return esc(s.note);
 return f?`The official page lists ${esc(f.n)} as “${esc(f.label)}”. It does not say whether it takes this problem.`:''}

// ---------- the answer card
// One shape for every need: who fixes it, does it cover you, the one number to call, what if nobody answers.
function plan(n,C,words){
 const g=[...(C.guides||[]),...(D.guides||[])].find(x=>x.id===n.id);
 if(g){
  const zs=C.services.filter(s=>/^zone\b/i.test(s.area||'')),zoned=n.role&&zs.length&&g.zoned;
  const z=zoned&&zs.find(s=>s.area===area),zp=z&&z.phones.find(p=>n.role.test(p.label));
  // the zone's own officer first, unless that number is due for a re-check and another is not; "likely" unless the resident picked the zone. The city-wide number is under "Other numbers".
  const all=[...(zp?[{p:zp,at:z.checked}]:[]),...g.phones.map(p=>({p,at:g.checked}))].sort((a,b)=>stale(a.p,a.at)-stale(b.p,b.at)),call=all.length?all[0].p:undefined;
  const zl=zp&&`${job(zp.label)}, ${place||ward?'likely ':''}${z.area}`,bmc=g.phones.some(p=>/^BMC/.test(p.label));
  return {title:g.title,who:g.short,whoSub:g.authority,aka:g.aka,call,callAt:all.length?all[0].at:'',callFor:!call?'Apply on the official site.':call===zp?zl:call.label,others:all.slice(1).map(({p,at})=>({...p,label:p===zp?zl:p.label,at})),share:g.phones[0],desk:n.desk,tip:g.tip,facts:g.facts,
   note:`${g.takes?`${esc(g.takes.text)} ${lab(g.takes.label)} ${ext(g.takes.src.url,g.takes.src.name)}`:bmc?'BMC prints this as its “Help” number. It does not say which complaints it takes.':''}`,
   web:g.web?{url:g.web}:g.src.length>1?g.src.find(x=>/home page/i.test(x.name)):null,zoned,z,
   cover:g.covers?[g.covers,esc(g.coversWhy||'')]:null,label:'officially_reported',checked:g.checked,srcs:g.src}}
 const {list,ask}=serve(n,C),hosp=n.id==='hospital';
 const ents=list;
 const s=ents.length===1?ents[0]:ents.find(x=>x.id===one)||(hosp&&!one?ents.find(x=>words.some(w=>split(x.name+' '+x.address).includes(w))):null);
 if(!ents.length){const p=ask&&fresh(ask.phones.filter(x=>!/disaster/i.test(x.label)),ask.checked)[0]; // a disaster line is not a place to ask
  return {title:n.name,who:'Not confirmed',whoSub:`LIVABLE has not found an official contact for this in ${C.name}.`,call:p,callFor:p?`${ask.name.replace(/:.*$/,'')}, ${p.label}. Ask which office handles it.`:'',
   noCall:ask?`Ask ${ask.name.replace(/:.*$/,'')} which office handles it. ${ask.phones.length?'The only numbers LIVABLE has for it are disaster lines, so none is shown.':'Its page prints no number.'}`:'LIVABLE has no official number to offer here yet.',others:[],web:ask&&{url:ask.web},place:ask,label:ask?ask.label:'no_public_update_found',checked:ask?ask.checked:D.checked,srcs:ask?[ask.src]:[]}}
 if(!s)return {title:n.name,who:hosp?'A government hospital':'One of these',whoSub:hosp?'Government and public hospitals only.':ents[0].note&&ents.every(x=>x.note===ents[0].note)?ents[0].note:'',choose:ents,hosp,label:ents[0].label,checked:ents.map(x=>x.checked).sort()[0],srcs:ents.map(x=>x.src).filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i)};
 const fit=n.proof?s.phones.filter(p=>n.proof.test(p.label)):[],call=fresh(fit.length?fit:s.phones,s.checked)[0];
 return {title:n.name,who:s.name,whoSub:'',call,callFor:call&&call.label,noCall:'The official page prints no phone number.',others:fresh(s.phones.filter(p=>p!==call),s.checked).map(p=>({...p,at:s.checked})),
  note:why(n,s),tip:hosp||proven(n,s)||s.phones.some(p=>/complaint/i.test(p.label))?'':'The official page does not say this number takes this problem. Ask first.',web:{url:s.web},place:s,hosp,ents,cover:s.covers?['As published',s.covers]:null,label:s.label,checked:s.checked,srcs:[s.src]}}

// one box for a ward, colony or PIN, used on the first screen and in an answer; the choices are listed once, at the foot of the page
const wardBox=id=>`<label for="${id}">Ward, colony or PIN code</label><input id="${id}" class="ar-w" list="arWl" autocomplete="off" maxlength="60" placeholder="31, Tulsi Nagar, 462003…"><p class="ar-zm" aria-live="polite"></p>`;
const zlist=zs=>zs.length>1?`zones ${zs.slice(0,-1).join(', ')} and ${zs[zs.length-1]}`:`zone ${zs[0]}`;
const wlist=ws=>ws.length>1?`wards ${ws.slice(0,-1).join(', ')} and ${ws[ws.length-1]}`:`ward ${ws[0]}`;
// where the ward or wards came from, then where the zone came from
function whyArea(C){
 const L=C.wards,A=AREAS[city],p=place||{label:'',wards:[+ward],why:'ward'},on=A&&` on ${ext(A.wardmap.url,A.wardmap.name)}`;
 return ({colony:()=>p.osm&&p.osm.startsWith('pin/')?`${esc(p.label)} is the ${ext(A.pins.src.url,'post office area')} for PIN ${p.osm.slice(4)}, laid${on}. It touches ${wlist(p.wards)}.`
   :`${ext('https://www.openstreetmap.org/'+(p.osm||''),'OpenStreetMap’s outline')} of ${esc(p.label)}, laid${on}, falls in ${wlist(p.wards)}.${p.out?' Part of it is outside the city’s wards.':''}`,
  pin:()=>`${ext(A.pins.src.url,A.pins.src.name)}, laid${on}. ${esc(p.label)} touches ${wlist(p.wards)}.${p.out?' Part of it is outside the city’s wards.':''}`,
  name:()=>`Ward ${p.wards[0]} is named after ${esc(p.label)}. The area may be wider than the ward.`,ward:()=>''}[p.why])()
  +` The council’s 2022 list puts ${p.wards.length>1?'them':`ward ${p.wards[0]}`} in ${zlist([...new Set(p.wards.map(n=>L.list.find(w=>w[0]===n)[1]))].sort((a,b)=>a-b))}. ${LABELS[L.label]}, ${ext(L.src.url,L.src.name)}, checked ${day(L.checked)}. BMC has not confirmed it, so ask first.`}
// a colony or PIN that crosses wards: the resident picks, the page never does
const pickWard=C=>!place||place.wards.length<2?'':place.wards.length>8?`<p>${esc(place.label)} touches ${place.wards.length} wards. Type your colony or ward number instead.</p>`
 :`<p>Know your ward? Pick it.</p><p class="ar-more">${place.wards.map(n=>`<button type="button" class="btn" data-ward="${n}">Ward ${n}</button>`).join('')}</p>`;
const cross=p=>p.zones.length<2?`Part of ${p.label} is outside the city’s wards: ask first`:`${p.label} crosses ${p.zones.length>4?p.zones.length+' zones':zlist(p.zones)}: ask first`;
const cover=(P,C)=>{
 const [h,t]=P.cover||(P.hosp?['Ring first','The official pages do not say which patients each hospital takes.']:P.z?place||ward
  ?[(ward?`Ward ${ward} · likely ${P.z.area}`:`Likely ${P.z.area}`)+(place&&place.wards.length>1?`. ${place.label} crosses wards: ask first`:''),whyArea(C)]
  :[P.z.area,'You picked this zone. Its number is from BMC’s own directory.']:P.zoned&&place?[cross(place),`${whyArea(C)} ${esc(P.call.n)} needs no zone.`]:P.zoned?['No zone needed',`BMC prints ${esc(P.call.n)} on its home page without naming a zone, so you can call without knowing yours. Pick your zone to call its own officer instead. BMC has not published which colonies each zone covers.`]
  :['Not confirmed','The official page does not say which areas it serves.']);
 if(P.desk&&!P.cover)return '';
 const zones=P.zoned?[...new Set(C.services.map(s=>s.area).filter(a=>/^zone\b/i.test(a||'')))]:[];
 return `<section class="pn mint ar-cover">${tag('Covers your area?')}<h3>${esc(h)}</h3>${t?`<details class="ar-why"><summary>Why?</summary><p>${t}</p></details>`:''}
  ${P.zoned?`${pickWard(C)}<details class="ar-z"><summary class="btn">${P.z||place?'Change area':'Find my zone'}</summary>
   ${C.wards?`${wardBox('arW')}`:''}
   <label for="nmGZ">Or pick your zone</label><select id="nmGZ"><option value="">Zone</option>${zones.map(a=>`<option${a===area?' selected':''}>${esc(a)}</option>`).join('')}</select></details>`:''}
 </section>`};

const RTI={
 en:(w,o,c)=>`To,\nThe Public Information Officer,\n${o}, ${c}\n\nSubject: Request for information under the Right to Information Act, 2005\n\nI complained about: ${w}\nPlace: [YOUR FULL ADDRESS OR THE EXACT SPOT]\nDate of complaint: [DATE]\nComplaint number: [NUMBER YOU WERE GIVEN]\n\nPlease give me:\n1. The action taken on this complaint so far, with dates.\n2. The designation of the officer responsible for it.\n3. The time limit your rules set for this kind of complaint, with a copy of the rule.\n4. The reason for any delay, as recorded in the file.\n\nFee: [CHECK THE FEE AND HOW TO PAY IT WITH THE OFFICE]\n\n[YOUR NAME]\n[ADDRESS FOR THE REPLY]\n[DATE]`,
 hi:(w,o,c)=>`सेवा में,\nलोक सूचना अधिकारी,\n${o}, ${c}\n\nविषय: सूचना का अधिकार अधिनियम, 2005 के तहत जानकारी\n\nमेरी शिकायत: ${w}\nस्थान: [पूरा पता या सही जगह]\nशिकायत की तारीख: [तारीख]\nशिकायत क्रमांक: [जो नंबर मिला]\n\nकृपया यह जानकारी दें:\n1. इस शिकायत पर अब तक क्या कार्रवाई हुई, तारीख सहित।\n2. इसके लिए जिम्मेदार अधिकारी का पद।\n3. ऐसी शिकायत के लिए नियमों में तय समय सीमा, नियम की प्रति सहित।\n4. देरी का कारण, जैसा फाइल में दर्ज है।\n\nशुल्क: [राशि और भुगतान का तरीका कार्यालय से पूछें]\n\n[आपका नाम]\n[जवाब के लिए पता]\n[तारीख]`};
const RTI_SRC={name:'RTI Act 2005, sections 6 and 7',url:'https://www.indembarg.gov.in/images/RTI-Act.pdf'};
function after(n,C,P,days){
 const x=C.next,step=(t,h,b)=>`<li>${tag(t)}<div><h3>${h}</h3>${b}</div></li>`,out=[];
 const o=P.others.filter(p=>!/^1800/.test(tel(p))); // the toll-free one is already offered under the main number
 if(o.length)out.push(step('No answer','Try the other number',`<p>${o.slice(0,2).map(p=>callA(p,n.id,'sm')).join(' ')}</p>`));
 if(P.hosp)out.push(step('Life at risk','Call 112 or go straight there','<p>Do not wait for a hospital phone.</p>'));
 else{
  if(x)out.push(step(days?`You have waited ${days} ${days===1?'day':'days'}`:'After a day',`Register it with the ${esc(x.name)}`,`<p>${callA({n:x.n},n.id,'sm')} <a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">Do it online</a></p><p>Open ${esc(x.hours)}. Keep the complaint number. ${callNote({n:x.n},x.checked)}</p>`));
  else out.push(step('Not fixed','No official next step found yet',`<p>LIVABLE has not found one for ${esc(C.name)}. Note the date and any complaint number.</p>`));
  // private power companies may not answer RTI requests, and a letter needs one office to go to
  if(!P.choose&&!/BSES|Tata/i.test(P.who)){const w=P.title,off=P.whoSub&&P.who!=='Not confirmed'&&!P.place?P.whoSub:P.place?P.place.name:'[OFFICE]';
  out.push(step('Still open',x?`Past the official limit of ${esc(x.limit)}? Send an RTI`:'Ask in writing with an RTI',`<p>The office must reply within 30 days. ${ext(RTI_SRC.url,RTI_SRC.name)}</p><div class="ar-rtis">${[['hi','हिंदी'],['en','English']].map(([l,t])=>`<details class="ar-rti"><summary class="btn">RTI draft, ${t}</summary><textarea readonly rows="12" lang="${l}" aria-label="RTI draft, ${t}">${esc(RTI[l](w,off,C.name))}</textarea><button type="button" class="btn ink" data-copy>Copy</button></details>`).join('')}</div>`))}
 }
 return `<details class="pn ar-after"${days?' open':''}><summary>${tag('Nobody answered?')}<span>What to do next</span></summary><ol>${out.join('')}</ol></details>`}

// ---------- paid spaces (nearme-ads.js). Same shapes as the page, always opening with "Ad" and who paid.
const AD_PLACES=['home','area','water','power','sewage']; // never an emergency, a hospital, or a licence or tax answer
const today=()=>new Date(Date.now()+198e5).toISOString().slice(0,10); // the date in India
function ad(place){
 if(!AD_PLACES.includes(place))return '';
 const a=(window.LIVABLE_ADS||[]).find(x=>x.city===city&&x.place===place&&x.by&&x.from<=today()&&today()<=x.to);
 if(!a)return place==='home'||place==='area'?'':'<p class="ar-adspace">Ad space</p>';
 return `<aside class="pn lav ar-ad" aria-label="Ad, paid for by ${esc(a.by)}"><p class="ar-adk"><span class="ar-adt">Ad</span> Paid for by ${esc(a.by)}</p><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p>
  <p class="ar-more">${a.phone?`<a class="btn" href="tel:${esc(tel({n:a.phone}))}" data-need="ad">Call ${esc(a.by)}</a>`:''}${safe(a.url)?`<a class="btn" href="${esc(safe(a.url))}" target="_blank" rel="sponsored noopener">Visit ${esc(host(a.url))}</a>`:''}</p>
  <details class="ar-why"><summary>Why this ad?</summary><p>It is shown to everyone who opens this page for ${esc(D.cities[city].name)}, not because of who you are. LIVABLE has not checked this business. Paying never changes an official number or its place.</p></details></aside>`}

const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// a link for a colony group: the city-wide number and this answer, never the sender's ward
const shareUrl=(n,P,C)=>{const p=P.share||P.call;return 'https://wa.me/?text='+encodeURIComponent(`${n.name}, ${C.name}: ${p?`call ${p.n} (${p.label})`:P.who}. Source and next steps: https://livable.pages.dev/${city==='bhopal'&&D.cities.bhopal.guides.some(g=>g.id===n.id)?`fix/${n.id}`:`nearme/${city}?need=${n.id}`}`)};
function answer(n,C,words,also,days,risk){
 const P=plan(n,C,words),id=n.id,x=C.next;
 const web=P.web&&safe(P.web.url)?P.web.url:'',dir=P.place&&P.place.address?`<a class="btn" href="${esc(dirUrl(P.place))}" target="_blank" rel="noopener">Directions</a>`:'';
 const opts=P.ents&&P.ents.length>1?'<button type="button" class="btn" data-one="-">Other options</button>':'';
 const more=(P.others||[]).map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}" data-need="${id}">${esc(p.n)}</a> <span>${esc(p.label)}</span> ${callNote(p,p.at)}</li>`).join('')+(web&&P.call?`<li><a class="btn" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a> <span>Official website</span></li>`:'');
 const dark=P.choose?`<h3>${P.hosp?'Which one?':'Which one is yours?'}</h3><div class="ar-opts">${P.choose.map(s=>`<button type="button" class="ar-opt" data-one="${esc(s.id)}">${esc(s.name)}${s.address?`<span>${esc(s.address)}</span>`:''}</button>`).join('')}</div>`
  :`<p class="ar-for">${esc(P.call?cap(P.callFor):P.noCall||P.callFor)}</p>${P.call?callA(P.call,id)+callNote(P.call,P.callAt||P.checked):web?`<a class="ar-call" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a>`:''}
   ${P.facts?`<dl class="ar-facts">${P.facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}
   ${P.tip?`<p class="ar-note">${esc(P.tip)}</p>`:''}
   ${dir||opts?`<p class="ar-more">${dir}${opts}</p>`:''}
   ${more?`<details class="ar-oth"><summary>Other numbers</summary><ul class="ar-ph">${more}</ul></details>`:''}`;
 return `<p class="ar-read" id="arRead" tabindex="-1">${tag('Understood as')} <b>${esc(n.name)}</b>${days?` <span>waiting ${days} ${days===1?'day':'days'}</span>`:''}${also.map(x=>` <button type="button" class="btn" data-g="${x.id}">Or ${esc(x.name.toLowerCase())}?</button>`).join('')}</p>
 ${risk?`<section class="pn alert ar-risk"><div><h3>${esc(n.safety?n.safety[0]:'Anyone hurt or in danger?')}</h3>${n.safety?`<p>${esc(n.safety[1])} Someone very ill?</p>`:''}</div><a class="ar-call" href="tel:112">Call 112${n.safety?'':' first'}</a></section>`:''}
 <div class="ar-grid" data-need="${id}">
  <section class="pn lav ar-who">${tag(P.desk?'Who handles it':'Who fixes it')}<h2${P.who.length>30?' class="long"':''}>${esc(P.who)}</h2>${P.whoSub?`<p>${esc(P.whoSub)}</p>`:''}${P.aka?`<p>${esc(P.aka)}</p>`:''}</section>
  ${cover(P,C)}
  <section class="pn dkp ar-do">${tag('Do this now')}${dark}</section>
  ${P.desk&&!P.call?'':after(n,C,{...P,others:P.others||[]},days)}
 </div>
 ${P.call?`<section class="pn dkp ar-work" data-need="${id}" data-n="${esc(tel(P.call))}" data-next="${esc((P.others[0]||C.next||{n:''}).n)}"><h3>Did the call work?</h3><p><button type="button" class="btn" data-w="worked">Yes</button> <button type="button" class="btn" data-w="failed">No</button></p></section>`:''}
 <p class="ar-more"><a class="btn" href="${esc(shareUrl(n,P,C))}" target="_blank" rel="noopener">Share on WhatsApp</a></p>
 <details class="ar-know"><summary>${lab(P.label)} <span>Checked ${day(P.checked)}${due(P.checked)} · <u>How we know</u></span></summary>
  <p>Source: ${P.srcs.map(s=>ext(s.url,s.name)).join(', ')}</p>${P.note?`<p>${P.note}</p>`:''}${n.safetySrc?`<p>Safety advice: ${ext(n.safetySrc.url,n.safetySrc.name)}.</p>`:''}
  ${x&&!P.hosp&&!(P.desk&&!P.call)?`<p>“After a day” is LIVABLE’s suggestion, not a rule. The hours and the ${esc(x.limit)} limit are from the helpline’s own page: ${ext(x.src.url,x.src.name)}, checked ${day(x.checked)}.</p>`:''}</details>
 ${risk?'':ad(id)}`}

// ---------- my area: who answers for it, what the news says about it, what the city still owes. Only for a city with a ward list.
const load={};
const script=(f,k)=>load[f]||(load[f]=new Promise((ok,no)=>{if(window[k])return ok(window[k]);const s=document.createElement('script');s.src=BASE+f;s.onload=()=>ok(window[k]);s.onerror=()=>{delete load[f];s.remove();no(new Error(f))};document.head.append(s)}));
const wardRow=C=>ward&&C.wards?C.wards.list.find(x=>x[0]===+ward):null;
const wardName=w=>w[2].split(' · ')[0];
const areaTitle=C=>{const w=wardRow(C);return place&&place.label?place.label:w?`Ward ${w[0]}, ${wardName(w)}`:area};
const areaWords=w=>w&&w[3]?[...w[2].split(' · '),...w[3].split('|')].map(s=>s.trim()).filter(Boolean):[];
// "Kolar dam" is the city's reservoir, not the ward. Read after split(), which drops the nasal mark of बांध.
const NOT_AREA=/\b(?:dam|river|reservoir)\b|डैम|बाध|नदी/i;
const names=(t,ws)=>{const k=' '+split(t).join(' ')+' ';return ws.some(w=>{const i=k.indexOf(' '+split(w).join(' ')+' ');return i>=0&&!NOT_AREA.test(k.slice(i,i+split(w).join(' ').length+9))})};
function areaPage(C){
 const w=wardRow(C),z=C.services.find(s=>s.area===area);
 return `<h2 id="arRead" tabindex="-1">${esc(areaTitle(C))}</h2>
 <div class="ar-grid">
  <section class="pn lav ar-half">${tag('Your councillor')}<div id="arCo">${w?'<p>Loading…</p>':pickWard(C)||'<p>Pick your ward, not only your zone, to see your councillor.</p>'}</div></section>
  <section class="pn mint ar-half">${tag(`${w||place?'Likely ':''}${area}`)}<ul class="ar-ph">${fresh(z.phones,z.checked).map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}" data-need="area">Call</a> <span>${esc(p.label)}</span> ${callNote(p)}</li>`).join('')}</ul>
   <details class="ar-why"><summary>How we know</summary><p>${lab(z.label)} ${ext(z.src.url,z.src.name)}, checked ${day(z.checked)}${due(z.checked)}.${w||place?' '+whyArea(C):''}</p></details></section>
  <section class="pn dkp ar-wide">${tag('In the news, last 30 days')}<div id="arNews" aria-live="polite"><p>Loading…</p></div></section>
  <section class="pn ar-wide">${tag(`Your city’s money and promises`)}<div id="arOwe"><p>Loading…</p></div></section>
 </div>
 ${ad('area')}
 <p class="ar-src"><span>Not here yet: money spent ward by ward, and your MLA. LIVABLE has no official list that matches wards to either.</span></p>`}
const nice=v=>day(String(v||'').slice(0,10));
async function fillArea(C){
 const w=wardRow(C),at=city+area+ward,still=()=>mine&&at===city+area+ward,put=(id,h)=>{const e=$(id);if(still()&&e)e.innerHTML=h};
 const fail='<p>Could not load this just now.</p>';
 if(w)script('representatives-data.js','LIVABLE_REPS').then(R=>{const L=R.cities[city].local.wards,c=L.list[w[0]-1];
  put('arCo',`<h3>${esc(c[0])}</h3><p lang="hi">${esc(c[1])}</p><p>Councillor for ward ${w[0]}${place?', likely yours':''}. <a href="${esc(safe(L.url))}" target="_blank" rel="noopener">Contact number on BMC’s list</a></p><details class="ar-why"><summary>How we know</summary><p>${lab('officially_reported')} BMC’s councillor list, checked ${day(R.checked)}. The list shows no date.</p></details>`)}).catch(()=>put('arCo',fail));
 script('reel-cards.js','LIVABLE_REEL_CARDS').then(R=>{const cs=R.filter(c=>c.kind==='record'&&c.city===city);
  put('arOwe',cs.length?`<ul class="ar-news">${cs.map(c=>`<li><b>${esc(c.title)}</b>${c.next?`<p>Whose move: ${esc(c.next.who)}. ${esc(c.next.what)}.</p>`:''}<p class="ar-by">${lab(c.label)} ${c.sources.map(s=>`${ext(s.url,s.name)}, ${day(s.published)}`).join('; ')}. Checked ${day(c.checked)}.</p></li>`).join('')}</ul>`:'<p>Nothing recorded yet.</p>')}).catch(()=>put('arOwe',fail));
 const ws=areaWords(w);
 if(!ws.length)return put('arNews',`<p>${w?'This ward is named after a person or a temple, not a place, so headlines about it cannot be told apart yet.':'Pick your ward to see headlines that name it.'}</p>`);
 try{
  if(!CFG.supabaseUrl||!CFG.supabaseAnonKey)throw new Error('no database');
  const u=new URL(CFG.supabaseUrl+'/rest/v1/rpc/search_documents');
  for(const [k,v] of Object.entries({q:ws.map(x=>`"${x}"`).join(' or '),city:C.name,date_from:new Date(Date.now()-30*864e5).toISOString().slice(0,10),lim:30}))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{apikey:CFG.supabaseAnonKey},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(r.status);
  const rows=(await r.json()).filter(d=>names(d.title,ws)&&safe(d.url)).slice(0,5);
  put('arNews',rows.length?`<ul class="ar-news">${rows.map(d=>`<li><a href="${esc(d.url)}" target="_blank" rel="noopener" lang="${d.language==='hi'?'hi':'en'}">${esc(d.title)}</a>${d.title_en&&d.language==='hi'?`<p>${esc(d.title_en)} <small>${/^human:/.test(d.title_en_method||'')?'Translated':'Machine-translated'}</small></p>`:''}<p class="ar-by">${d.verification?lab(d.verification):''} ${esc(d.publisher||'Publisher not recorded')}, ${d.published_at?nice(d.published_at):`seen ${nice(d.source_seen_at||d.collected_at)}`}</p></li>`).join('')}</ul><p class="ar-by">The headline names ${esc(wardName(w))}. It may be about a wider area.</p>`
   :`<p>No headline LIVABLE collected in the last 30 days names ${esc(wardName(w))}. That does not mean nothing happened.</p>`)
 }catch(e){put('arNews','<p>Could not load the news just now.</p>')}}

// Someone may be in danger: the call comes first and nothing else is on the page.
function urgent(n,C){
 const n112=D.national.find(s=>s.id==='erss-112'),em=C.services.find(s=>s.cat==='emergency'),ph=(em||{phones:[]}).phones;
 const own=n.proof?ph.filter(p=>n.proof.test(p.label)):n.id==='emergency'?ph.filter(p=>/police|fire|ambulance/i.test(p.label)):[];
 const special=(n.id==='women'||n.id==='child')&&own.length; // a helpline of its own answers these; 112 is for immediate danger
 const l112={n:'112',label:'Police, fire and ambulance. Anywhere in India.'},own1=fresh(own,(em||{}).checked),rows=special?[...own1,{...l112,label:'In immediate danger'}]:[l112,...own1];
 return `<section class="pn alert ar-sos" data-need="${n.id}"><h2 id="arRead" tabindex="-1">${esc(n.name)}</h2>
  ${rows.map(p=>`<a class="ar-big" href="tel:${esc(tel(p))}" aria-label="Call ${esc(p.n)}, ${esc(p.label)}"><b>${esc(p.n)}</b><span>${esc(p.label)}</span></a>${callNote(p)}`).join('')}
  ${n.line&&!own.length?`<p>LIVABLE has not found a separate ${esc(n.line.toLowerCase())} number for ${esc(C.name)} on an official page.</p>`:''}
  ${n.id==='ambulance'?`<button type="button" class="btn ink" data-g="hospital">Government hospitals</button>`:''}
  <p class="ar-src"><span>${esc(LABELS[n112.label])}. Checked ${day(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}${due(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}.</span><span>Source: ${[n112.src,...(own.length?[em.src]:[])].map(x=>ext(x.url,x.name)).join(', ')}</span></p></section>`}

// ---------- offices looked up by name, number or place: "AIIMS", "155304", "zone 5"
const squash=t=>split(t).join('');
const nameHit=(s,w,n)=>/^\d+$/.test(w)?w.length>2&&s.phones.some(p=>{const d=tel(p).replace(/\D/g,'');return d===w||w.length>5&&d.includes(w)})
 :w.length>2&&split(s.name).some(t=>t.startsWith(w))||(w.length>2||n)&&[squash(s.name),squash(host(s.web).replace(/\..*$/,''))].some(t=>t.startsWith(w))||w.length>2&&host(s.web).split('.').includes(w);
const CITYWORDS={bhopal:'bhopal भोपाल',dehradun:'dehradun देहरादून',delhi:'delhi dilli दिल्ली',mumbai:'mumbai bombay मुंबई',bengaluru:'bengaluru bangalore बेंगलुरु',lucknow:'lucknow लखनऊ'};
const cityIn=ws=>CITIES.find(c=>split(CITYWORDS[c]||D.cities[c].name).some(w=>ws.includes(w)));
const areaIn=(t,C)=>{const z=/\b(?:zone|ज़ोन|जोन)\s*(?:no\.?\s*)?(\d{1,2})\b/i.exec(t),ws=split(t),as=[...new Set(C.services.map(s=>s.area).filter(Boolean))];
 return as.find(a=>z?a.toLowerCase()==='zone '+(+z[1]):!/^zone\b/i.test(a)&&ws.includes(split(a)[0]))||''};
function lookup(C){
 const a=areaIn(q,C),at=/^\D*$|ward|वार्ड|\d{6}/i.test(q)?N.place(q,C,AREAS[city]):null,drop=a?split(a):[],raw=split(q),c=cityIn(raw),cw=c?split(CITYWORDS[c]||D.cities[c].name):[];
 const ws=raw.filter(w=>!drop.includes(w)&&!cw.includes(w)),es=cityList(C),r=find(ws.join(' '),w=>es.some(s=>nameHit(s,w))),n=r.need;
 const pool=n&&n.cats?es.filter(s=>n.cats.includes(s.cat)):es.filter(()=>!n);
 let hits=r.rest.length?pool.filter(s=>r.rest.some(w=>nameHit(s,w,n))):[];
 if(!n&&!hits.length&&r.rest.length)hits=es.filter(s=>r.rest.every(w=>w.length>2&&split(s.address).includes(w)));
 if(!n&&a)hits=C.services.filter(s=>s.area===a);
 return {...r,area:a,at,other:c&&c!==city?c:'',hits:a||hits.some(s=>!s.area)?hits.filter(s=>a?true:!s.area):hits.slice(0,3)}}
const card=s=>`<li class="pn dkp"><h3>${esc(s.name)}</h3>${s.address?`<p>${esc(s.address)}</p>`:''}
 ${s.phones.length?`<ul class="ar-ph">${fresh(s.phones,s.checked).map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span>${esc(p.label)}</span> ${callNote(p)}</li>`).join('')}</ul>`:'<p>No verified contact found.</p>'}
 ${s.note&&!/^zone/i.test(s.area||'')?`<p>${esc(s.note)}</p>`:''}${s.covers?`<p>Covers: ${esc(s.covers)}</p>`:''}${srcLine(s.label,s.checked,[s.src])}</li>`;
// Everything, only for someone who asks for it.
function allNumbers(C){const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),z=/^zone/i.test(areas[0]||'');
 return `<h2 id="arRead" tabindex="-1">All numbers in ${esc(C.name)}</h2>${GROUPS.map(g=>{const l=freshCards(cityList(C).filter(s=>g.cats.includes(s.cat)&&!s.area));return `<section>${tag(g.name)}${l.length?`<ul class="ar-list">${l.map(card).join('')}</ul>`:`<p>Not found yet for ${esc(C.name)}. Nothing is filled in by guesswork.</p>`}</section>`}).join('')}
 ${areas.length?`<section>${tag(z?'Zone offices':'Area offices')}<p><label class="sr" for="arArea">${z?'Zone':'Area'}</label><select id="arArea"><option value="">Choose ${z?'a zone':'an area'}</option>${areas.map(a=>`<option>${esc(a)}</option>`).join('')}</select></p><ul class="ar-list" id="arAreaL"></ul></section>`:''}`}

// ---------- the page
const TILES=['water','garbage','power','sewage','hospital','roads'],MORE=['water_dirty','power_bill','drainage','streetlight','animals','other'],DESK=['food','licence','tax'];
const SAY={water:['Paani nahi aaya','No water'],garbage:['Kachra nahi utha','Garbage'],power:['Bijli chali gayi','Power cut'],sewage:['Naali overflow','Sewer or drain'],hospital:['Hospital chahiye','Hospital'],roads:['Road toot gayi','Pothole']};
const TONE=['lav','mint','','','lav','mint'];
// a need with its own page (fix/<need>) is a link, so search engines and "open in new tab" find it; a plain tap still answers here
const needEl=(id,cls,html)=>(D.cities[city].guides||[]).some(g=>g.id===id)?`<a class="${cls}" href="${BASE}fix/${id}" data-g="${id}">${html}</a>`:`<button type="button" class="${cls}" data-g="${id}">${html}</button>`;
const pills=ids=>ids.map(id=>needEl(id,'btn',esc(byId(id).say))).join('');
const tiles=()=>`<ul class="ar-tiles">${TILES.map((id,i)=>`<li>${needEl(id,`pn ${TONE[i]}`,`<b>${SAY[id][0]}</b><span>${SAY[id][1]}</span>`)}</li>`).join('')}</ul>
 <div class="ar-pills" role="group" aria-label="Shop, café or property"><span>Shop, café or property</span>${pills(DESK)}</div>
 <details class="ar-morep"><summary class="btn">More problems</summary><div class="ar-pills">${pills(MORE)}</div></details>`;
// the first screen's own-area panel: asks once, then opens in one tap
const areaPanel=C=>!C.wards?'':area||place?`<section class="pn dkp ar-mine"><div>${tag('Your area')}<h3>${esc(areaTitle(C))}</h3>${area?'':`<p>${esc(cross(place))}.</p>${pickWard(C)}`}</div><p class="ar-more">${area?'<button type="button" class="btn iv" id="arMine">What’s near me</button>':''}<button type="button" class="btn" id="arForget">Change area</button></p></section>`
 :`<section class="pn dkp ar-mine"><div>${tag('Your area')}<h3>What’s near you?</h3><p>Your councillor, zone office, local news and city money.</p></div><div class="ar-ask1">${wardBox('arW0')}</div></section>`;
// iPhones never offer an install, so the page says how
const IOS=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!navigator.standalone?'To keep Around on your phone: tap Share, then Add to Home Screen.':'';
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
// the area this phone remembers. A colony or PIN is kept as typed and worked out again, so a corrected list corrects it.
function recall(){const C=D.cities[city];place=N.place(keep.get('livable-place-'+city),C,AREAS[city]);
 area=place?place.zone:keep.get('livable-zone-'+city);if(!C.services.some(s=>s.area===area))area='';
 ward=place?place.wards.length===1?String(place.wards[0]):'':area?keep.get('livable-ward-'+city):''}
function render(){
 const C=D.cities[city],em=C.services.find(s=>s.cat==='emergency'),quick=(em||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 recall();one='';typed=false;
 const s0=$('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 if(!PAGE)document.title=`Around ${C.name}: who to call for public services · LIVABLE`;
 main.classList.remove('doc');
 box.innerHTML=`<div class="ar-ask">
  <div class="ar-row"><button type="button" class="btn" id="nmBack">Back</button><label class="sr" for="nmCity">City</label><select id="nmCity">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${esc(D.cities[c].name)}${c==='bhopal'?'':' (Beta)'}</option>`).join('')}</select><a class="btn ar-112s" href="tel:112">Emergency 112</a></div>
  <div class="ar-q"><label class="sr" for="nmQ">What’s wrong?</label><input id="nmQ" type="search" placeholder="Paani nahi aaya, no water…" autocomplete="off" enterkeyhint="search" maxlength="80" value="${esc(q)}">${Speech?`<button type="button" id="arMic" aria-label="Speak instead of typing" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>`:''}</div>
  <p class="ar-msg" id="arMsg" aria-live="polite"></p></div>
 <div class="ar-home">
  <section class="pn alert ar-112" aria-label="Emergency"><a class="ar-n" href="tel:112" aria-label="Call 112, emergency"><b>112</b><span>Emergency. Police, fire, ambulance.</span></a>${quick.length?`<p>${quick.map(p=>`<a class="btn" href="tel:${esc(tel(p))}">${esc(p.label.replace(/\s*\(.*\)/,''))} <b>${esc(p.n)}</b></a>`).join('')}</p>`:''}</section>
  ${tiles()}
  <div id="arArea0">${areaPanel(C)}</div>
  ${ad('home')}
 </div>
 ${C.wards?`<datalist id="arWl">${C.wards.list.map(x=>`<option value="${x[0]} · ${esc(x[2])}">`).join('')}${((AREAS[city]||{}).colonies||{list:[]}).list.map(c=>`<option value="${esc(c[0])}">`).join('')}</datalist>`:''}
 <div id="nmRes" class="ar-res"></div>
 <p class="ar-foot"><button type="button" class="linkb" id="arAll">All numbers in ${esc(C.name)}</button><button type="button" class="linkb" id="arInstall"${install?'':' hidden'}>Add to home screen</button>${IOS?`<span>${IOS}</span>`:''}<span>Copied by hand from official pages. No one can buy a place among the official numbers. <a href="${BASE}methodology#around">How this list is made</a></span></p>
 ${city===PAGE?`<details class="tdf ar-text"><summary>Full list with steps and sources</summary>${fallback}</details>`:''}`; // search engines read the page after this script, so the written list stays
 results()}
// Nothing matched: say so, and give a next step. "Not the corporation's job" is said only of papers another office issues by law.
function noMatch(C){const out=notCity(q),x=C.next;
 return `<h2 id="arRead" tabindex="-1">${out?'That isn’t handled by the city corporation':'LIVABLE couldn’t match that'}</h2>
 <p>${out?'LIVABLE doesn’t cover this yet.':'It may be something LIVABLE doesn’t cover yet. Try one word, like paani, kachra or bijli.'} In danger? <a href="tel:112">Call 112</a>.</p>
 ${x&&!out?`<p>A complaint about a state government service? ${esc(x.name)}: <a class="btn" href="tel:${esc(tel(x))}">Call ${esc(x.n)}</a> Open ${esc(x.hours)}. Source: ${ext(x.src.url,x.src.name)}, checked ${day(x.checked)}${due(x.checked)}.</p>`:''}${tiles()}`}
let drawn='',solved=false; // solved: the search on screen ended in an official contact
function results(){
 const C=D.cities[city],r=pick?{need:byId(pick),also:[],rest:[],hits:[]}:q.length>2?lookup(C):null,n=r&&r.need,on=!!r||all||mine;
 // a zone, ward, colony or PIN typed with the problem is used for this answer and not remembered.
 // An area picked while those words are on screen is the newer answer, so it wins until the words change.
 if(r&&!pick&&q!==pickedFor&&(r.area||r.at)){place=r.area||!r.at.label?null:r.at;area=r.area||r.at.zone;ward=!r.area&&r.at.wards.length===1?String(r.at.wards[0]):'';typed=true}else if(typed){typed=false;recall()}
 main.classList.toggle('ar-on',on);
 const own=!!OWN&&pick===OWN;main.classList.toggle('ar-own',own);$('nmTitle').textContent=own?H1:PAGE&&!('home' in document.body.dataset)?`Who to call in ${C.name}`:'What’s wrong?';
 const byName=r&&r.hits.length>0,pinTo=r&&/^\d{6}$/.test(q)&&pinCity(q),other=r&&(r.other||pinTo&&pinTo!==city&&pinTo);
 const html=mine?areaPage(C):all?allNumbers(C):!r?'':
  (other?`<p><button type="button" class="btn iv" data-city="${other}">Show this for ${esc(D.cities[other].name)}</button></p>`:'')+
  (byName?`<p class="ar-read" id="arRead" tabindex="-1">${tag('Found')} <b>${esc(q)}</b></p><ul class="ar-list">${freshCards(r.hits).map(card).join('')}</ul>`
  :n&&n.urgent?urgent(n,C):n&&!(n.id==='municipal'&&/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q))?answer(n,C,r.rest,r.also,pick?0:waited(q),!!n.risk||!pick&&risky(q))
  :n||pinTo||/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q)?`<h2 id="arRead" tabindex="-1">${pinTo&&!n?`What’s wrong in ${esc(D.cities[pinTo].name)}?`:'Which problem is it?'}</h2><p>In danger? <a href="tel:112">Call 112</a>.</p>${tiles()}`
  :noMatch(C));
 solved=byName||!!n&&(n.urgent||!/>Which problem is it\?</.test(html)&&!/<h2>Not confirmed</.test(html));
 if(r&&solved)visit();
 // the same answer is not redrawn on every key, so it does not flicker or close what was opened
 if(html!==drawn||!$('nmRes').innerHTML){$('nmRes').innerHTML=html;drawn=html;if(mine)fillArea(C)}}
// Back on a phone returns to the first screen. The words typed never go in the address.
const enter=()=>{if(!(history.state&&history.state.on))history.pushState({on:1},'')};
const home=()=>{settle();pick='';q='';all=mine=false;one='';$('nmQ').value='';results();scrollTo(0,0)};
const show=()=>{scrollTo(0,0);const h=$('arRead');if(h)h.focus({preventScroll:true})};
addEventListener('popstate',e=>{if(!(e.state&&e.state.on))home()});
function go(c){
 if(PAGE&&!/\/nearme\//.test(location.pathname)){const r=pick||(q.length>2&&(lookup(D.cities[city]).need||{}).id);location.href=BASE+'nearme/'+c+(r?'?need='+r:'');return} // the home page is always Bhopal
 city=c;mine=false;keep.set('livable-city',c);history.replaceState(history.state,'',PAGE?c:'#'+c);render()}
// kept in this browser only. at: what N.place() found, or null when the zone was picked from the list or the area is being changed
function setArea(z,at){typed=false;pickedFor=q;
 keep.set('livable-place-'+city,at?at.label.replace(/^PIN /,''):'');keep.set('livable-zone-'+city,at?at.zone:z);keep.set('livable-ward-'+city,at&&!at.label?String(at.wards[0]):'');
 recall();$('arArea0').innerHTML=areaPanel(D.cities[city]);results()}
const openArea=()=>{mine=true;all=false;pick='';q='';$('nmQ').value='';enter();results();show()};

box.addEventListener('click',e=>{
 const link=e.target.closest('a[data-need][href^="tel:"]');
 if(link)count('call',{need:link.dataset.need,n:link.getAttribute('href').slice(4)});
 const b=e.target.closest('button,a[data-g]');if(!b)return;
 if(b.href){if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault()}
 if(b.dataset.g){pick=b.dataset.g;one='';all=mine=false;q='';$('nmQ').value='';enter();results();show()}
 else if(b.dataset.ward)setArea('',N.place(b.dataset.ward,D.cities[city]));
 else if('one' in b.dataset){one=b.dataset.one;results()}
 else if(b.dataset.city)go(b.dataset.city)
 else if(b.id==='nmBack'){if(history.state&&history.state.on)history.back();else home()}
 else if(b.id==='arMine')openArea();
 else if(b.id==='arForget'){setArea('');$('arW0').focus()}
 else if(b.id==='arInstall'&&install||b.dataset.install&&install){install.prompt();install=null;b.hidden=true}
 else if(b.id==='arAll'){all=true;mine=false;pick='';enter();results();show()}
 else if(b.id==='arMic')listen(b);
 else if('copy' in b.dataset){const t=b.previousElementSibling;(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>{b.textContent='Copied'},()=>{t.focus();t.select();b.textContent='Selected. Copy it from the menu.'})}
 else if(b.dataset.w){const s=b.closest('.ar-work'),d=s.dataset;count(b.dataset.w,d);
  s.innerHTML=b.dataset.w==='worked'?'<h3>Good. Write down the complaint number.</h3><p>Counted, without knowing who you are.</p>'+(install?'<button type="button" class="btn" data-install="1">Keep Around on your home screen</button>':IOS?`<p>${IOS}</p>`:'')
   :`<h3>Sorry. ${d.next?'Try this one.':'Counted.'}</h3>${d.next?callA({n:d.next},d.need):''}<p>Counted, without knowing who you are. LIVABLE checks numbers that people say are dead.</p>`;s.tabIndex=-1;s.focus();
  if(b.dataset.w==='failed'){const n=box.querySelector('.ar-after');if(n)n.open=true}}
});
box.addEventListener('change',e=>{const t=e.target;
 if(t.id==='nmQ')settle();
 else if(t.id==='nmGZ')setArea(t.value);
 else if(t.id==='nmCity')go(t.value);
 else if(t.id==='arArea')$('arAreaL').innerHTML=D.cities[city].services.filter(s=>t.value&&s.area===t.value).map(card).join('');
 else if(t.classList.contains('ar-w')){const v=t.value.trim(),at=N.place(v,D.cities[city],AREAS[city]),first=t.id==='arW0';
  if(at){setArea('',at);if(first&&at.zone)openArea()}
  else if(v)t.nextElementSibling.textContent='Not confirmed. LIVABLE has no source for that place yet. Try your ward number, or call 155304 and ask your zone.'}});
box.addEventListener('input',e=>{const t=e.target;
 if(t.id==='nmQ'){q=t.value.trim();pick='';all=mine=false;one='';if(q.length>2)enter();results()}
 else if(t.classList.contains('ar-w')&&/ · /.test(t.value))t.dispatchEvent(new Event('change',{bubbles:true}))}); // picked from the list
box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;
 if(e.target.id==='nmQ'&&q){e.target.blur();show()}else if(e.target.classList.contains('ar-w'))e.target.blur()});

// Speech becomes text in the browser (Chrome and Safari may send the sound to Google or Apple). LIVABLE never receives the sound.
let rec=null;
function listen(b){const msg=$('arMsg'),stop=t=>{rec=null;b.setAttribute('aria-pressed','false');msg.textContent=t||''};
 if(rec){rec.stop();return}
 rec=new Speech();rec.lang='hi-IN';rec.interimResults=true; // the Hindi model also hears Hinglish and most English words
 b.setAttribute('aria-pressed','true');msg.textContent='Listening. Your browser, not LIVABLE, turns the sound into text.';
 let err='';
 rec.onresult=e=>{const t=[...e.results].map(x=>x[0].transcript).join(' ');$('nmQ').value=t;q=t.trim().slice(0,80);pick='';all=mine=false;if(q.length>2)enter();results()};
 rec.onerror=e=>{err=e.error==='not-allowed'||e.error==='service-not-allowed'?'The microphone is blocked. Type it instead.':e.error==='no-speech'?'Nothing heard. Try again, or type it.':e.error==='aborted'?'':'Speech did not work here. Type it instead.'};
 rec.onend=()=>{stop(err);if(!err&&q){show();settle()}};
 try{rec.start()}catch(x){stop('Speech did not work here. Type it instead.')}}

// Android and desktop Chrome offer an install; the button shows only then. After a visit, sw.js opens Around without a network.
let install=null;
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')settle()});
// the answer rate, shown only once there are 100 real searches in 28 days
if(LIVE&&$('arRate'))rpc('around_rate',{p_city:'bhopal'}).then(r=>r.ok?r.json():[]).then(([x])=>{if(!x)return;const e=$('arRate');
 e.innerHTML=`In the last 28 days Around answered ${+x.answered} of ${+x.searches} searches in Bhopal. <a href="${BASE}methodology#rate">How this is counted</a>`;e.hidden=false}).catch(()=>{});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;const b=$('arInstall');if(b)b.hidden=false});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register(BASE+'sw.js').catch(()=>{});

const fallback=box.innerHTML;
const start=()=>{try{render()}catch(err){main.classList.add('doc');main.classList.remove('ar-on');box.innerHTML=fallback;console.error('Around could not draw the search; showing the plain list.',err)}};
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city){city=c;start()}});
start();
})();
