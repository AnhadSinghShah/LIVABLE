/* Around (called Near Me until December 2026; file names and addresses keep it): one need in, one answer out.
   Every number comes from nearme-data.js; nothing here writes, guesses or ranks a contact.
   Sent to LIVABLE's database: only a count, "this number was tapped / worked / did not work". Never the words typed, who tapped, or where they are. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const D=window.LIVABLE_NEARME,N=window.LIVABLE_NEEDS,main=document.getElementById('main'),box=document.getElementById('nm');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>`<span class="lab ${esc(v)}">${esc(LABELS[v]||v)}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
if(!D||!D.cities||!N){if(box.querySelector('.state'))box.innerHTML='<p class="state">The directory could not be loaded.</p>';return} // a city page keeps its plain list
const {find,split,byId,waited,risky}=N;
const $=id=>document.getElementById(id);
const CITIES=Object.keys(D.cities);
const PAGE=document.body.dataset.city||''; // set on the per-city pages, nearme/<city>.html
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
let city=PAGE||location.hash.slice(1).split('/')[0],q=(new URLSearchParams(location.search).get('q')||'').slice(0,80);
let pick='',all=false,area='',ward='',named='',one=''; // one: the office picked when several could answer
if(!D.cities[city])city=keep.get('livable-city');
if(!D.cities[city])city=CITIES[0];
// PIN code to city, by the India Post ranges each city's own PINs fall in. Never to a zone: PIN areas cross zones.
// shortcut: whole-city ranges only (no village-level PINs outside them); add ranges when a city's coverage grows.
const PINS=[[462000,463999,'bhopal'],[248000,248999,'dehradun'],[110000,110099,'delhi'],[400001,400104,'mumbai'],[560000,560300,'bengaluru'],[226000,226999,'lucknow']];
const pinCity=v=>(PINS.find(([a,b])=>+v>=a&&+v<=b)||[])[2];

// ---------- counting: a tap, a number, a day. No cookie, no id. Only the live site counts, so previews and tests do not.
const CFG=window.LIVABLE_CONFIG||{};
function count(kind,d){if(location.hostname!=='livable.pages.dev'||!CFG.supabaseUrl||!CFG.supabaseAnonKey)return;
 fetch(CFG.supabaseUrl+'/rest/v1/rpc/around_count',{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:CFG.supabaseAnonKey,'Content-Type':'application/json'},
  body:JSON.stringify({p_city:city,p_need:d.need,p_number:d.n,p_kind:kind})}).catch(()=>{})} // a lost count never gets in the way of a call

// ---------- small pieces
const GROUPS=D.groups;
const dirUrl=s=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name+', '+s.address)}`;
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return ''}};
// a contact nobody has re-read for this long is marked, so an old number does not pass for a fresh one
const due=v=>Date.now()-Date.parse(v)>D.recheck_days*864e5?', due for a re-check':'';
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
 const whole=ents.filter(s=>!(n.not&&n.not(s.name))&&!((n.strict||[]).includes(s.cat)&&!proven(n,s))),sure=n.id==='power'?[]:whole.filter(s=>proven(n,s));
 let list=sure.length?sure:whole;list=list.filter(s=>s.cat===list[0].cat);
 const help=n.id==='hospital'?[]:list.filter(s=>s.phones.some(p=>/help|complaint|control|call cent/i.test(p.label)));
 if(help.length===1)list=help;
 return {list,ask:list.length?null:C.services.find(s=>s.cat==='municipal'&&!s.area)}}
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
 const g=(C.guides||[]).find(x=>x.id===n.id);
 if(g){
  const zs=C.services.filter(s=>/^zone\b/i.test(s.area||'')),zoned=n.role&&zs.length&&/zone/i.test(g.steps.join(' '));
  const z=zoned&&zs.find(s=>s.area===area),zp=z&&z.phones.find(p=>n.role.test(p.label));
  // a zone read from the newspaper's list is only likely, so the city-wide number stays first; a zone picked by hand is not a guess
  const call=zp&&!ward?zp:g.phones[0],bmc=g.phones.some(p=>/^BMC/.test(p.label));
  return {title:g.title,who:g.short,whoSub:g.authority,call,callFor:zp&&!ward?`${job(zp.label)}, ${z.area}`:call.label,others:g.phones.filter(p=>p!==call),officer:zp&&ward?{p:zp,label:`${job(zp.label)}, likely ${z.area}`}:null,
   note:zp&&!ward?'':`${g.takes?`${esc(g.takes.text)} ${lab(g.takes.label)} ${ext(g.takes.src.url,g.takes.src.name)}`:bmc?'BMC prints this as its “Help” number. It does not say which complaints it takes.':''}`,
   web:g.src.length>1?g.src.find(x=>/home page/i.test(x.name)):null,zoned,z,
   cover:g.covers?[g.covers,'“Any area”, as the newspaper reported the corporation’s advisory. BMC’s own page does not say.']:null,label:'officially_reported',checked:g.checked,srcs:g.src.filter(x=>!/^CM Helpline/.test(x.name))}}
 const {list,ask}=serve(n,C),hosp=n.id==='hospital';
 const ents=list;
 const s=ents.length===1?ents[0]:ents.find(x=>x.id===one)||(hosp&&!one?ents.find(x=>words.some(w=>split(x.name+' '+x.address).includes(w))):null);
 if(!ents.length){const p=ask&&ask.phones.find(x=>!/disaster/i.test(x.label)); // a disaster line is not a place to ask
  return {title:n.name,who:'Not confirmed',whoSub:`LIVABLE has not found an official contact for this in ${C.name}.`,call:p,callFor:p?`${ask.name.replace(/:.*$/,'')}, ${p.label}. Ask which office handles it.`:'',
   noCall:ask?`Ask ${ask.name.replace(/:.*$/,'')} which office handles it. ${ask.phones.length?'The only numbers LIVABLE has for it are disaster lines, so none is shown.':'Its page prints no number.'}`:'LIVABLE has no official number to offer here yet.',others:[],web:ask&&{url:ask.web},place:ask,label:ask?ask.label:'no_public_update_found',checked:ask?ask.checked:D.checked,srcs:ask?[ask.src]:[]}}
 if(!s)return {title:n.name,who:hosp?'A government hospital':'One of these',whoSub:hosp?'Government and public hospitals only.':ents[0].note&&ents.every(x=>x.note===ents[0].note)?ents[0].note:'',choose:ents,hosp,label:ents[0].label,checked:ents.map(x=>x.checked).sort()[0],srcs:ents.map(x=>x.src).filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i)};
 const call=proofPhone(n,s)||s.phones[0];
 return {title:n.name,who:s.name,whoSub:'',call,callFor:call&&call.label,noCall:'The official page prints no phone number.',others:s.phones.filter(p=>p!==call),
  note:why(n,s),web:{url:s.web},place:s,hosp,ents,cover:s.covers?['As published',s.covers]:null,label:s.label,checked:s.checked,srcs:[s.src]}}

const cover=(P,C)=>{
 const src=C.wards&&C.wards.src,w=ward&&C.wards&&C.wards.list.find(x=>x[0]===+ward);
 const [h,t]=P.cover||(P.hosp?['Not confirmed','The official pages do not say which patients each hospital takes. Ring first.']:P.z?w&&P.z.area==='Zone '+w[1]
  ?[`Likely ${P.z.area}`,`Ward ${w[0]} is in ${P.z.area} in the list the council passed in 2022. ${LABELS[C.wards.label]}, ${ext(src.url,src.name)}. BMC has not confirmed it, and big colonies cross wards, so ask first.`]
  :[P.z.area,'You picked this zone. Its number is from BMC’s own directory.']:['Not confirmed',P.zoned?'BMC has not published which colonies each zone covers.':'The official page does not say which areas it serves.']);
 const zones=P.zoned?[...new Set(C.services.map(s=>s.area).filter(a=>/^zone\b/i.test(a||'')))]:[];
 return `<section class="pn mint ar-cover">${tag('Covers your area?')}<h3>${esc(h)}</h3>${t?`<p>${t}</p>`:''}
  ${P.zoned?`<details id="arZ"><summary class="btn">${P.z?'Change area':'Find my zone'}</summary>
   ${C.wards?`<label for="arW">Ward number or colony</label><input id="arW" list="arWl" autocomplete="off" placeholder="31, Kolar, Shahpura…"><datalist id="arWl">${C.wards.list.map(x=>`<option value="${x[0]} · ${esc(x[2])}">`).join('')}</datalist>`:''}
   <p class="ar-zm" id="arZm" aria-live="polite"></p>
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
  if(x)out.push(step(days?`You have waited ${days} ${days===1?'day':'days'}`:'After a day',`Register it with the ${esc(x.name)}`,`<p>${callA({n:x.n},n.id,'sm')} <a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">Do it online</a></p><p>Open ${esc(x.hours)}. Keep the complaint number.</p>`));
  else out.push(step('Not fixed','No official next step found yet',`<p>LIVABLE has not found one for ${esc(C.name)}. Note the date and any complaint number.</p>`));
  // private power companies may not answer RTI requests, and a letter needs one office to go to
  if(!P.choose&&!/BSES|Tata/i.test(P.who)){const w=P.title,off=P.whoSub&&P.who!=='Not confirmed'&&!P.place?P.whoSub:P.place?P.place.name:'[OFFICE]';
  out.push(step('Still open',x?`Past the official limit of ${esc(x.limit)}? Send an RTI`:'Ask in writing with an RTI',`<p>The office must reply within 30 days. ${ext(RTI_SRC.url,RTI_SRC.name)}</p><div class="ar-rtis">${[['hi','हिंदी'],['en','English']].map(([l,t])=>`<details class="ar-rti"><summary class="btn">RTI draft, ${t}</summary><textarea readonly rows="12" lang="${l}" aria-label="RTI draft, ${t}">${esc(RTI[l](w,off,C.name))}</textarea><button type="button" class="btn ink" data-copy>Copy</button></details>`).join('')}</div>`))}
 }
 return `<section class="pn ar-after">${tag('Nobody answered?')}<ol>${out.join('')}</ol>
  ${x&&!P.hosp?`<p class="ar-fine">“After a day” is LIVABLE’s suggestion, not a rule. The hours and the ${esc(x.limit)} limit are from the helpline’s own page: ${ext(x.src.url,'source')}, checked ${day(x.checked)}.</p>`:''}</section>`}

const ADS={water:'water tanker or RO service',power:'electrician or inverter shop',sewage:'plumber or drain cleaner'}; // the only needs with a sponsor space; never an emergency, never a hospital
function answer(n,C,words,also,days,risk){
 const P=plan(n,C,words),id=n.id;
 const dark=P.choose?`<h3>${P.hosp?'Which one?':'Which one is yours?'}</h3><div class="ar-opts">${P.choose.map(s=>`<button type="button" class="ar-opt" data-one="${esc(s.id)}">${esc(s.name)}${s.address?`<span>${esc(s.address)}</span>`:''}</button>`).join('')}</div>`
  :`<p class="ar-for">${esc(P.call?P.callFor:P.noCall)}</p>${P.call?callA(P.call,id):''}
   ${P.officer?`<p class="ar-off">${esc(P.officer.label)}</p><p class="ar-more"><a class="btn" href="tel:${esc(tel(P.officer.p))}" data-need="${id}">Call ${esc(P.officer.p.n)}</a></p>`:''}
   <p class="ar-more">${P.others.filter(p=>/^1800/.test(tel(p))).slice(0,1).map(p=>`<a class="btn" href="tel:${esc(tel(p))}" data-need="${id}">Toll free ${esc(p.n)}</a>`).join('')}${P.web&&safe(P.web.url)?`<a class="btn" href="${esc(safe(P.web.url))}" target="_blank" rel="noopener">${esc(host(P.web.url))}</a>`:''}${P.place&&P.place.address?`<a class="btn" href="${esc(dirUrl(P.place))}" target="_blank" rel="noopener">Directions</a>`:''}${P.ents&&P.ents.length>1?'<button type="button" class="btn" data-one="-">Other options</button>':''}</p>
   ${P.note?`<p class="ar-note">${P.note}</p>`:''}`;
 return `<p class="ar-read" id="arRead" tabindex="-1">${tag('Understood as')} <b>${esc(n.name)}</b>${days?` <span>waiting ${days} ${days===1?'day':'days'}</span>`:''}${also.map(x=>` <button type="button" class="btn" data-g="${x.id}">Or ${esc(x.name.toLowerCase())}?</button>`).join('')}</p>
 ${risk?`<section class="pn rust ar-risk"><h3>Anyone hurt or in danger?</h3><a class="ar-call" href="tel:112">Call 112 first</a></section>`:''}
 <div class="ar-grid" data-need="${id}">
  <section class="pn lav ar-who">${tag('Who fixes it')}<h2${P.who.length>30?' class="long"':''}>${esc(P.who)}</h2>${P.whoSub?`<p>${esc(P.whoSub)}</p>`:''}</section>
  ${cover(P,C)}
  <section class="pn dkp ar-do">${tag('Do this now')}${dark}</section>
  ${after(n,C,{...P,others:P.others||[]},days)}
 </div>
 ${srcLine(P.label,P.checked,P.srcs)}
 ${P.call?`<section class="pn dkp ar-work" data-need="${id}" data-n="${esc(tel(P.call))}" data-next="${esc((P.others[0]||C.next||{n:''}).n)}"><h3>Did the call work?</h3><p><button type="button" class="btn" data-w="worked">Yes</button> <button type="button" class="btn" data-w="failed">No</button></p></section>`:''}
 ${ADS[id]&&!risk?`<aside class="pn dkp ar-ad" aria-label="Advertisement space"><span class="ar-adt">Ad</span><p>Space for one local ${ADS[id]}. Nobody has paid for it, so it is empty. An ad here can never change the answer above.</p></aside>`:''}`}

// Someone may be in danger: the call comes first and nothing else is on the page.
function urgent(n,C){
 const n112=D.national.find(s=>s.id==='erss-112'),em=C.services.find(s=>s.cat==='emergency'),ph=(em||{phones:[]}).phones;
 const own=n.proof?ph.filter(p=>n.proof.test(p.label)):n.id==='emergency'?ph.filter(p=>/police|fire|ambulance/i.test(p.label)):[];
 const special=(n.id==='women'||n.id==='child')&&own.length; // a helpline of its own answers these; 112 is for immediate danger
 const l112={n:'112',label:'Police, fire and ambulance. Anywhere in India.'},rows=special?[...own,{...l112,label:'In immediate danger'}]:[l112,...own];
 return `<section class="pn rust ar-sos" data-need="${n.id}"><h2 id="arRead" tabindex="-1">${esc(n.name)}</h2>
  ${rows.map(p=>`<a class="ar-big" href="tel:${esc(tel(p))}" aria-label="Call ${esc(p.n)}, ${esc(p.label)}"><b>${esc(p.n)}</b><span>${esc(p.label)}</span></a>`).join('')}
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
// a ward by its number or by a colony its official name carries
function wardIn(t,C){if(!C.wards)return null;const s=String(t).trim(),m=/^(?:ward|वार्ड)?\s*(?:no\.?\s*)?(\d{1,2})(?:\s*·.*)?$/i.exec(s)||/\bward\s*(?:no\.?\s*)?(\d{1,2})\b/i.exec(s);
 if(m)return C.wards.list.find(x=>x[0]===+m[1])||null;
 const k=' '+split(s).join(' ')+' ';return k.trim().length<3?null:C.wards.list.find(x=>[...x[2].split(' · '),...x[3].split('|')].some(w=>{const v=split(w).join(' ');return v.length>2&&k.includes(' '+v+' ')}))||null}
function lookup(C){
 const a=areaIn(q,C),wd=wardIn(/^\D*$|ward/i.test(q)?q:'',C),drop=a?split(a):[],raw=split(q),c=cityIn(raw),cw=c?split(CITYWORDS[c]||D.cities[c].name):[];
 const ws=raw.filter(w=>!drop.includes(w)&&!cw.includes(w)),es=cityList(C),r=find(ws.join(' '),w=>es.some(s=>nameHit(s,w))),n=r.need;
 const pool=n&&n.cats?es.filter(s=>n.cats.includes(s.cat)):es.filter(()=>!n);
 let hits=r.rest.length?pool.filter(s=>r.rest.some(w=>nameHit(s,w,n))):[];
 if(!n&&!hits.length&&r.rest.length)hits=es.filter(s=>r.rest.every(w=>w.length>2&&split(s.address).includes(w)));
 if(!n&&a)hits=C.services.filter(s=>s.area===a);
 return {...r,area:a,ward:wd,other:c&&c!==city?c:'',hits:a||hits.some(s=>!s.area)?hits.filter(s=>a?true:!s.area):hits.slice(0,3)}}
const card=s=>`<li class="pn dkp"><h3>${esc(s.name)}</h3>${s.address?`<p>${esc(s.address)}</p>`:''}
 ${s.phones.length?`<ul class="ar-ph">${s.phones.map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}">${esc(p.n)}</a> <span>${esc(p.label)}</span></li>`).join('')}</ul>`:'<p>No verified contact found.</p>'}
 ${s.note&&!/^zone/i.test(s.area||'')?`<p>${esc(s.note)}</p>`:''}${s.covers?`<p>Covers: ${esc(s.covers)}</p>`:''}${srcLine(s.label,s.checked,[s.src])}</li>`;
// Everything, only for someone who asks for it.
function allNumbers(C){const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),z=/^zone/i.test(areas[0]||'');
 return `<h2 id="arRead" tabindex="-1">All numbers in ${esc(C.name)}</h2>${GROUPS.map(g=>{const l=cityList(C).filter(s=>g.cats.includes(s.cat)&&!s.area);return `<section>${tag(g.name)}${l.length?`<ul class="ar-list">${l.map(card).join('')}</ul>`:`<p>Not found yet for ${esc(C.name)}. Nothing is filled in by guesswork.</p>`}</section>`}).join('')}
 ${areas.length?`<section>${tag(z?'Zone offices':'Area offices')}<p><label class="sr" for="arArea">${z?'Zone':'Area'}</label><select id="arArea"><option value="">Choose ${z?'a zone':'an area'}</option>${areas.map(a=>`<option>${esc(a)}</option>`).join('')}</select></p><ul class="ar-list" id="arAreaL"></ul></section>`:''}`}

// ---------- the page
const TILES=['water','garbage','power','sewage','hospital','roads'],MORE=['drainage','streetlight','animals','other'];
const SAY={water:['Paani nahi aaya','No water'],garbage:['Kachra nahi utha','Garbage'],power:['Bijli chali gayi','Power cut'],sewage:['Naali overflow','Sewer or drain'],hospital:['Hospital chahiye','Hospital'],roads:['Road toot gayi','Pothole']};
const TONE=['lav','mint','','','lav','mint'];
const tiles=()=>`<ul class="ar-tiles">${TILES.map((id,i)=>`<li><button type="button" class="pn ${TONE[i]}" data-g="${id}"><b>${SAY[id][0]}</b><span>${SAY[id][1]}</span></button></li>`).join('')}</ul>
 <p class="ar-pills">${MORE.map(id=>`<button type="button" class="btn" data-g="${id}">${esc(byId(id).say)}</button>`).join('')}</p>`;
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
function render(){
 const C=D.cities[city],em=C.services.find(s=>s.cat==='emergency'),quick=(em||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 area=keep.get('livable-zone-'+city);if(!C.services.some(s=>s.area===area))area='';
 ward=area?keep.get('livable-ward-'+city):'';one='';named='';
 const s0=$('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 document.title=`Around ${C.name}: who to call for public services · LIVABLE`;
 main.classList.remove('doc');
 box.innerHTML=`<div class="ar-ask">
  <div class="ar-row"><button type="button" class="btn" id="nmBack">Back</button><label class="sr" for="nmCity">City</label><select id="nmCity">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${esc(D.cities[c].name)}</option>`).join('')}</select><a class="btn ar-112s" href="tel:112">Emergency 112</a></div>
  <div class="ar-q"><label class="sr" for="nmQ">What’s wrong?</label><input id="nmQ" type="search" placeholder="Paani nahi aaya, no water…" autocomplete="off" enterkeyhint="search" maxlength="80" value="${esc(q)}">${Speech?`<button type="button" id="arMic" aria-label="Speak instead of typing" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>`:''}</div>
  <p class="ar-msg" id="arMsg" aria-live="polite"></p></div>
 <div class="ar-home">
  <section class="pn rust ar-112" aria-label="Emergency"><a class="ar-n" href="tel:112" aria-label="Call 112, emergency"><b>112</b><span>Emergency. Police, fire, ambulance.</span></a>${quick.length?`<p>${quick.map(p=>`<a class="btn" href="tel:${esc(tel(p))}">${esc(p.label.replace(/\s*\(.*\)/,''))} <b>${esc(p.n)}</b></a>`).join('')}</p>`:''}</section>
  ${tiles()}
 </div>
 <div id="nmRes" class="ar-res"></div>
 <p class="ar-foot"><button type="button" class="linkb" id="arAll">All numbers in ${esc(C.name)}</button><span>Copied by hand from official pages. Listings are never sold. <a href="${PAGE?'../':''}methodology.html#around">How this list is made</a></span></p>`;
 results()}
let drawn='';
function results(){
 const C=D.cities[city],r=pick?{need:byId(pick),also:[],rest:[],hits:[]}:q.length>2?lookup(C):null,n=r&&r.need,on=!!r||all;
 // a zone or ward typed with the problem is used for this answer and not remembered
 const a=r&&!pick&&(r.area||r.ward&&'Zone '+r.ward[1])||'';
 if(a){area=a;ward=r.area?'':String(r.ward[0]);named=a}else if(named){named='';area=keep.get('livable-zone-'+city);ward=keep.get('livable-ward-'+city)}
 main.classList.toggle('ar-on',on);
 const byName=r&&r.hits.length>0,pinTo=r&&/^\d{6}$/.test(q)&&pinCity(q),other=r&&(r.other||pinTo&&pinTo!==city&&pinTo);
 const html=all?allNumbers(C):!r?'':
  (other?`<p><button type="button" class="btn iv" data-city="${other}">Show this for ${esc(D.cities[other].name)}</button></p>`:'')+
  (byName?`<p class="ar-read" id="arRead" tabindex="-1">${tag('Found')} <b>${esc(q)}</b></p><ul class="ar-list">${r.hits.map(card).join('')}</ul>`
  :n&&n.urgent?urgent(n,C):n&&!(n.id==='municipal'&&/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q))?answer(n,C,r.rest,r.also,pick?0:waited(q),!pick&&risky(q))
  :`<h2 id="arRead" tabindex="-1">${n||/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q)?'Which problem is it?':pinTo?`What’s wrong in ${esc(D.cities[pinTo].name)}?`:'Not sure what you need'}</h2><p>${n||pinTo?'':'Try one word, like paani, kachra or bijli. '}In danger? <a href="tel:112">Call 112</a>.</p>${tiles()}`);
 // the same answer is not redrawn on every key, so it does not flicker or close what was opened
 if(html!==drawn||!$('nmRes').innerHTML){$('nmRes').innerHTML=html;drawn=html}}
// Back on a phone returns to the first screen. The words typed never go in the address.
const enter=()=>{if(!(history.state&&history.state.on))history.pushState({on:1},'')};
const home=()=>{pick='';q='';all=false;one='';$('nmQ').value='';results();scrollTo(0,0)};
const show=()=>{scrollTo(0,0);const h=$('arRead');if(h)h.focus({preventScroll:true})};
addEventListener('popstate',e=>{if(!(e.state&&e.state.on))home()});
function go(c){city=c;keep.set('livable-city',c);history.replaceState(history.state,'',PAGE?c:'#'+c);render()}
function setZone(z,w){area=z;ward=w?String(w):'';named='';keep.set('livable-zone-'+city,area);keep.set('livable-ward-'+city,ward);results()}

box.addEventListener('click',e=>{
 const link=e.target.closest('a[data-need][href^="tel:"]');
 if(link)count('call',{need:link.dataset.need,n:link.getAttribute('href').slice(4)});
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.g){pick=b.dataset.g;one='';all=false;q='';$('nmQ').value='';enter();results();show()}
 else if('one' in b.dataset){one=b.dataset.one;results()}
 else if(b.dataset.city)go(b.dataset.city)
 else if(b.id==='nmBack'){if(history.state&&history.state.on)history.back();else home()}
 else if(b.id==='arAll'){all=true;pick='';enter();results();show()}
 else if(b.id==='arMic')listen(b);
 else if('copy' in b.dataset){const t=b.previousElementSibling;(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>{b.textContent='Copied'},()=>{t.focus();t.select();b.textContent='Selected. Copy it from the menu.'})}
 else if(b.dataset.w){const s=b.closest('.ar-work'),d=s.dataset;count(b.dataset.w,d);
  s.innerHTML=b.dataset.w==='worked'?'<h3>Good. Write down the complaint number.</h3><p>Counted, without knowing who you are.</p>'
   :`<h3>Sorry. ${d.next?'Try this one.':'Counted.'}</h3>${d.next?callA({n:d.next},d.need):''}<p>Counted, without knowing who you are. LIVABLE checks numbers that people say are dead.</p>`;s.tabIndex=-1;s.focus()}
});
box.addEventListener('change',e=>{const t=e.target;
 if(t.id==='nmGZ')setZone(t.value,'');
 else if(t.id==='nmCity')go(t.value);
 else if(t.id==='arArea')$('arAreaL').innerHTML=D.cities[city].services.filter(s=>t.value&&s.area===t.value).map(card).join('');
 else if(t.id==='arW'){const v=t.value.trim(),w=wardIn(v,D.cities[city]);
  if(w)setZone('Zone '+w[1],w[0]);
  else if(v)$('arZm').textContent=/^\d{6}$/.test(v)?'PIN codes cross zones, and there is no official PIN list. Try your ward number.':'Not found. Try your ward number, or call 155304 and ask your zone.'}});
box.addEventListener('input',e=>{const t=e.target;
 if(t.id==='nmQ'){q=t.value.trim();pick='';all=false;one='';if(q.length>2)enter();results()}
 else if(t.id==='arW'&&/ · /.test(t.value))t.dispatchEvent(new Event('change',{bubbles:true}))}); // picked from the list
box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;
 if(e.target.id==='nmQ'&&q){e.target.blur();show()}else if(e.target.id==='arW')e.target.blur()});

// Speech becomes text in the browser (Chrome and Safari may send the sound to Google or Apple). LIVABLE never receives the sound.
let rec=null;
function listen(b){const msg=$('arMsg'),stop=t=>{rec=null;b.setAttribute('aria-pressed','false');msg.textContent=t||''};
 if(rec){rec.stop();return}
 rec=new Speech();rec.lang='hi-IN';rec.interimResults=true; // the Hindi model also hears Hinglish and most English words
 b.setAttribute('aria-pressed','true');msg.textContent='Listening. Your browser, not LIVABLE, turns the sound into text.';
 let err='';
 rec.onresult=e=>{const t=[...e.results].map(x=>x[0].transcript).join(' ');$('nmQ').value=t;q=t.trim().slice(0,80);pick='';all=false;if(q.length>2)enter();results()};
 rec.onerror=e=>{err=e.error==='not-allowed'||e.error==='service-not-allowed'?'The microphone is blocked. Type it instead.':e.error==='no-speech'?'Nothing heard. Try again, or type it.':e.error==='aborted'?'':'Speech did not work here. Type it instead.'};
 rec.onend=()=>{stop(err);if(!err&&q)show()};
 try{rec.start()}catch(x){stop('Speech did not work here. Type it instead.')}}

const fallback=box.innerHTML;
const start=()=>{try{render()}catch(err){main.classList.add('doc');main.classList.remove('ar-on');box.innerHTML=fallback;console.error('Around could not draw the search; showing the plain list.',err)}};
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city){city=c;start()}});
start();
})();
