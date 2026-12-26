/* Around (called Near Me until December 2026; file names and addresses keep it): one need in, one answer out.
   Every number comes from nearme-data.js and the city's own file, nearme-data/<city>.js; nothing here writes, guesses or ranks a contact.
   Sent to LIVABLE's database: only a count, "this number was tapped / worked / did not work". Never the words typed, who tapped, or where they are. */
'use strict';
document.documentElement.classList.add('js');
// The home page was the city record until 23 December 2026. Links to its cities and sections still work.
if('home' in document.body.dataset&&(/[?&]city=/.test(location.search)||/^#(swipe|today|reps|air|numbers|map|news|next|about|pic)$/.test(location.hash)))location.replace('/city'+location.search+location.hash);
(()=>{
const D=window.LIVABLE_NEARME,S=window.LIVABLE_SERVICES,N=window.LIVABLE_NEEDS,AREAS=window.LIVABLE_AREAS||{},main=document.getElementById('main'),box=document.getElementById('nm');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const LABELS_HI={verified:'सत्यापित',officially_reported:'आधिकारिक स्रोत से',independently_reported:'स्वतंत्र रिपोर्ट',citizen_submitted:'नागरिक की दी जानकारी',unconfirmed:'अपुष्ट',disputed:'विवादित',no_public_update_found:'कोई सार्वजनिक जानकारी नहीं मिली'};
const labName=v=>L(LABELS[v]||v,LABELS_HI[v]||v),lab=v=>`<span class="lab ${esc(v)}">${esc(labName(v))}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat(L('en-IN','hi-IN'),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
// A number as people read it aloud: 1800 233 0014, 0755 255 6812, 94244 99806. Short codes stay whole. For the eye only: links dial tel(). Same list in build_site_pages.py.
const GROUP=[[/^(1800)(\d{4})(\d{4})$/,'$1 $2 $3'],[/^(1800)(\d{3})(\d{3,4})$/,'$1 $2 $3'],[/^([6-9]\d{4})(\d{5})$/,'$1 $2'],[/^(0(?:11|22|80))(\d{4})(\d{4})$/,'$1 $2 $3'],[/^(0\d{3})(\d{3})(\d{4})$/,'$1 $2 $3'],
 [/^910?(11|22|80)(\d{4})(\d{4})$/,'+91 $1 $2 $3'],[/^910?(\d{3})(\d{3})(\d{4})$/,'+91 $1 $2 $3'],[/^(\d{4})(\d{4})$/,'$1 $2']];
const num=n=>{const d=String(n).replace(/\D/g,''),g=GROUP.find(([re])=>re.test(d));return g?d.replace(...g):String(n)};
const say=n=>String(n).replace(/\D/g,'').split('').join(' '); // for screen readers, digit by digit
if(!D||!D.cities||!N){if(box.querySelector('.state'))box.innerHTML='<p class="state">The directory could not be loaded.</p>';return} // a city page keeps its plain list
D.cities.bhopal.guides=S.guides.filter(g=>!g.everywhere);D.guides=S.guides.filter(g=>g.everywhere);
const {find,split,byId,waited,risky,notCity}=N;
const $=id=>document.getElementById(id);
const CITIES=Object.keys(D.cities);
const PAGE=document.body.dataset.city||''; // set on the home page, the answer pages (fix/<need>.html) and the city pages (nearme/<city>.html)
// Every label is written twice, English then Hindi: L('Call','कॉल'). T reads the Hindi twin of a field in the data ("name", "name_hi").
// Names of official pages, colonies and offices with no Hindi in the data stay as printed. The choice stays in this browser.
const L=(en,h)=>hi?h:en,T=(o,k)=>hi&&o[k+'_hi']||o[k];
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
const HI=document.documentElement.lang==='hi'; // a Hindi page (hi/fix/<need>) opens in Hindi whatever was chosen before
let hi=HI||keep.get('livable-lang')==='hi';
let city=PAGE||location.hash.slice(1).split('/')[0],q=(new URLSearchParams(location.search).get('q')||'').slice(0,80);
const BASE=document.body.dataset.base||'',NEED0=new URLSearchParams(location.search).get('need')||document.body.dataset.need||''; // ?need=water: a shared answer opens on the answer
const OWN=document.body.dataset.need||'',SUB=HI?'Hindi, Hinglish or English. One need, one official number in Bhopal.':($('nmSub')||{}).textContent; // an answer page's own need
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
const LIVE=location.hostname==='livable.today'&&!!CFG.supabaseUrl&&!!CFG.supabaseAnonKey;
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
const old=v=>Date.now()-Date.parse(v)>D.recheck_days*864e5,due=v=>old(v)?L(', due for a re-check',', दोबारा जांच बाकी'):'';
// LIVABLE's own call to a number ("calls" in nearme-data.js). A number is due when its page or its call is old, or when nobody answered; it then sits below fresher ones.
const callOf=p=>(D.cities[city].calls||{})[tel(p)];
const stale=(p,at)=>{const c=callOf(p);return old(at)||!!c&&(old(c.called)||!c.answered)};
const fresh=(ps,at)=>[...ps].sort((a,b)=>stale(a,at)-stale(b,at)),freshCards=l=>[...l].sort((a,b)=>old(a.checked)-old(b.checked));
const callNote=(p,at)=>{const c=callOf(p),t=[c?`${L('Last called by LIVABLE:','LIVABLE ने पिछली कॉल की:')} ${day(c.called)}. ${c.answered?L('Someone answered.','फ़ोन उठाया गया।'):L('Nobody answered.','किसी ने नहीं उठाया।')}${c.called_note?' '+esc(c.called_note):''}`:'',stale(p,at)?L('Due for a re-check.','दोबारा जांच बाकी है।'):''].filter(Boolean).join(' ');return t?`<small class="ar-called">${t}</small>`:''};
const ext=(u,t)=>safe(u)?`<a href="${esc(safe(u))}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t);
const srcLine=(label,checked,srcs)=>`<p class="ar-src">${lab(label)}<span>${L('Checked','जांचा:')} ${day(checked)}${due(checked)}</span><span>${L('Source:','स्रोत:')} ${srcs.map(x=>ext(x.url,x.name)).join(', ')}</span></p>`;
const tag=t=>`<span class="pill">${esc(t)}</span>`;
const callTo=(n,as=num)=>L(`Call ${esc(as(n))}`,`${esc(as(n))} पर कॉल करें`);
const numA=(p,more='')=>`<a class="btn" href="tel:${esc(tel(p))}"${more} aria-label="${callTo(p.n,say)}">${esc(num(p.n))}</a>`;
const callA=(p,need,cls='')=>`<a class="ar-call ${cls}" href="tel:${esc(tel(p))}" data-need="${esc(need)}" aria-label="${callTo(p.n,say)}">${callTo(p.n)}</a>`;
// the officer's job as the directory prints it, without the name
const job=l=>l.replace(/,\s*(श्री|श्रीमती|सुश्री|डॉ).*$/,'');
const PH_HI={'Emergency, all States and UTs':'इमरजेंसी, पूरे भारत में','Police (Dial 100)':'पुलिस (डायल 100)',Fire:'फायर ब्रिगेड',Ambulance:'एम्बुलेंस','Women helpline':'महिला हेल्पलाइन','Child helpline':'चाइल्ड हेल्पलाइन','CM Helpline':'सीएम हेल्पलाइन',
 'Hospital enquiry helpline':'अस्पताल पूछताछ',Hospital:'अस्पताल',Office:'कार्यालय',Help:'हेल्प','Help, toll free':'हेल्प, टोल फ्री',Complaints:'शिकायत','Complaints, toll free':'शिकायत, टोल फ्री',
 'Zonal officer':'ज़ोन अधिकारी','Sanitation and garbage in-charge (AHO)':'सफाई और कचरा प्रभारी (AHO)','Water works and sewage, assistant engineer':'जल और सीवेज, सहायक यंत्री'};
const phLabel=p=>hi&&(p.label_hi||PH_HI[job(p.label)]&&PH_HI[job(p.label)]+p.label.slice(job(p.label).length))||p.label;
const zoneName=a=>L(a,a.replace(/^Zone /i,'ज़ोन '));
const cityName=(id,h=hi)=>h?(CITYWORDS[id]||'').split(' ').pop()||D.cities[id].name:D.cities[id].name;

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
 if(p)return L(`The official page lists ${esc(num(p.n))} for “${esc(p.label)}”.`,`आधिकारिक पेज पर ${esc(num(p.n))} “${esc(p.label)}” के लिए लिखा है।`);
 if(n.id==='hospital')return esc(s.note);
 if(n.proof&&n.proof.test(s.name))return L('The office’s official name covers this.','दफ्तर के आधिकारिक नाम में ही यह काम है।');
 if(n.proof&&n.proof.test(s.note))return esc(s.note);
 return f?L(`The official page lists ${esc(num(f.n))} as “${esc(f.label)}”. It does not say whether it takes this problem.`,`आधिकारिक पेज पर ${esc(num(f.n))} “${esc(f.label)}” के नाम से है। यह नहीं लिखा कि यह समस्या यहाँ ली जाती है या नहीं।`):''}

// ---------- the answer card
// One shape for every need: who fixes it, does it cover you, the one number to call, what if nobody answers.
function plan(n,C,words){
 const g=[...(C.guides||[]),...(D.guides||[])].find(x=>x.id===n.id);
 if(g){
  const zs=C.services.filter(s=>/^zone\b/i.test(s.area||'')),zoned=n.role&&zs.length&&g.zoned;
  const z=zoned&&zs.find(s=>s.area===area),zp=z&&z.phones.find(p=>n.role.test(p.label));
  // the zone's own officer first, unless that number is due for a re-check and another is not; "likely" unless the resident picked the zone. The city-wide number is under "Other numbers".
  const all=[...(zp?[{p:zp,at:z.checked}]:[]),...g.phones.map(p=>({p,at:g.checked}))].sort((a,b)=>stale(a.p,a.at)-stale(b.p,b.at)),call=all.length?all[0].p:undefined;
  const zl=zp&&`${phLabel({label:job(zp.label)})}, ${place||ward?L('likely ','संभावित '):''}${zoneName(z.area)}`,bmc=g.phones.some(p=>/^BMC/.test(p.label));
  return {title:g.title,titleHi:n.name_hi,who:T(g,'short'),how:[esc(T(g,'authority'))+L('.','।')],aka:T(g,'aka'),office:g.office,officeHi:g.office_hi,call,callAt:all.length?all[0].at:'',callFor:!call?L('Apply on the official site.','आधिकारिक साइट पर आवेदन करें।'):call===zp?zl:phLabel(call),others:all.slice(1).map(({p,at})=>({...p,label:p===zp?zl:phLabel(p),at})),
   from:call===zp&&zp?z.src:g.src.find(x=>/home page/i.test(x.name))||g.src[0],desk:n.desk,tip:T(g,'tip'),facts:T(g,'facts'),
   note:`${g.takes?`${esc(T(g.takes,'text'))} ${lab(g.takes.label)} ${ext(g.takes.src.url,g.takes.src.name)}`:bmc?L('BMC prints this as its “Help” number. It does not say which complaints it takes.','BMC इसे अपना “Help” नंबर बताता है। यह नहीं लिखा कि कौन सी शिकायतें ली जाती हैं।'):''}`,
   web:g.web?{url:g.web}:g.src.length>1?g.src.find(x=>/home page/i.test(x.name)):null,zoned,z,
   cover:g.covers?[T(g,'covers'),esc(T(g,'coversWhy')||'')]:null,label:'officially_reported',checked:g.checked,srcs:g.src}}
 const {list,ask}=serve(n,C),hosp=n.id==='hospital';
 const ents=list;
 const s=ents.length===1?ents[0]:ents.find(x=>x.id===one)||(hosp&&!one?ents.find(x=>words.some(w=>split(x.name+' '+x.address).includes(w))):null);
 if(!ents.length){const p=ask&&fresh(ask.phones.filter(x=>!/disaster/i.test(x.label)),ask.checked)[0]; // a disaster line is not a place to ask
  return {title:n.name,titleHi:n.name_hi,un:true,who:L('Not confirmed','पक्का नहीं'),whoSub:L(`LIVABLE has not found an official contact for this in ${C.name}.`,`LIVABLE को ${cityName(city)} में इसका आधिकारिक नंबर नहीं मिला।`),call:p,callFor:p?L(`${ask.name.replace(/:.*$/,'')}, ${p.label}. Ask which office handles it.`,`${ask.name.replace(/:.*$/,'')}, ${phLabel(p)}। पूछें कि यह काम किस दफ्तर का है।`):'',
   noCall:ask?`${L(`Ask ${ask.name.replace(/:.*$/,'')} which office handles it.`,`${ask.name.replace(/:.*$/,'')} से पूछें कि यह काम किस दफ्तर का है।`)} ${ask.phones.length?L('The only numbers LIVABLE has for it are disaster lines, so none is shown.','LIVABLE के पास इसके सिर्फ आपदा नंबर हैं, इसलिए कोई नहीं दिखाया।'):L('Its page prints no number.','इसके पेज पर कोई नंबर नहीं है।')}`:L('LIVABLE has no official number to offer here yet.','LIVABLE के पास अभी इसका कोई आधिकारिक नंबर नहीं है।'),others:[],web:ask&&{url:ask.web},place:ask,label:ask?ask.label:'no_public_update_found',checked:ask?ask.checked:D.checked,srcs:ask?[ask.src]:[]}}
 if(!s)return {title:n.name,titleHi:n.name_hi,who:hosp?L('A government hospital','सरकारी अस्पताल'):L('One of these','इनमें से एक'),whoSub:hosp?L('Government and public hospitals only.','सिर्फ सरकारी और सार्वजनिक अस्पताल।'):ents[0].note&&ents.every(x=>x.note===ents[0].note)?ents[0].note:'',choose:ents,hosp,label:ents[0].label,checked:ents.map(x=>x.checked).sort()[0],srcs:ents.map(x=>x.src).filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i)};
 const fit=n.proof?s.phones.filter(p=>n.proof.test(p.label)):[],call=fresh(fit.length?fit:s.phones,s.checked)[0];
 return {title:n.name,titleHi:n.name_hi,who:T(s,'name'),call,callFor:call&&phLabel(call),noCall:L('The official page prints no phone number.','आधिकारिक पेज पर कोई फ़ोन नंबर नहीं है।'),others:fresh(s.phones.filter(p=>p!==call),s.checked).map(p=>({...p,label:phLabel(p),at:s.checked})),
  note:why(n,s),tip:hosp||proven(n,s)||s.phones.some(p=>/complaint/i.test(p.label))?'':L('Its official page does not say it takes this problem. Ask first.','आधिकारिक पेज पर नहीं लिखा कि यह समस्या यहाँ ली जाती है। पहले पूछें।'),web:{url:s.web},place:s,hosp,ents,cover:s.covers?[L('As published','जैसा प्रकाशित है'),s.covers]:null,label:s.label,checked:s.checked,srcs:[s.src]}}

// one box for a ward, colony or PIN, used on the first screen and in an answer; the choices are listed once, at the foot of the page
const wardBox=id=>`<label for="${id}">${L('Ward, colony or PIN code','वार्ड, कॉलोनी या पिन कोड')}</label><input id="${id}" class="ar-w" list="arWl" autocomplete="off" maxlength="60" placeholder="${L('31, Tulsi Nagar, 462003…','31, तुलसी नगर, 462003…')}"><p class="ar-zm" aria-live="polite"></p>`;
const andList=l=>`${l.slice(0,-1).join(', ')} ${L('and','और')} ${l[l.length-1]}`;
const zlist=zs=>zs.length>1?`${L('zones','ज़ोन')} ${andList(zs)}`:`${L('zone','ज़ोन')} ${zs[0]}`;
const wlist=ws=>ws.length>1?`${L('wards','वार्ड')} ${andList(ws)}`:`${L('ward','वार्ड')} ${ws[0]}`;
// where the ward or wards came from, then where the zone came from
function whyArea(C){
 const W=C.wards,A=AREAS[city],p=place||{label:'',wards:[+ward],why:'ward'},on=A&&ext(A.wardmap.url,A.wardmap.name),zs=zlist([...new Set(p.wards.map(n=>W.list.find(w=>w[0]===n)[1]))].sort((a,b)=>a-b));
 const out=p.out?L(' Part of it is outside the city’s wards.',' इसका कुछ हिस्सा शहर के वार्डों से बाहर है।'):'';
 return ({colony:()=>p.osm&&p.osm.startsWith('pin/')?L(`${esc(p.label)} is the ${ext(A.pins.src.url,'post office area')} for PIN ${p.osm.slice(4)}, laid on ${on}. It touches ${wlist(p.wards)}.`,`${esc(p.label)} को पिन ${p.osm.slice(4)} का ${ext(A.pins.src.url,'डाकघर क्षेत्र')} मानकर ${on} पर रखा गया। यह ${wlist(p.wards)} को छूता है।`)
   :L(`${ext('https://www.openstreetmap.org/'+(p.osm||''),'OpenStreetMap’s outline')} of ${esc(p.label)}, laid on ${on}, falls in ${wlist(p.wards)}.`,`${esc(p.label)} की ${ext('https://www.openstreetmap.org/'+(p.osm||''),'OpenStreetMap सीमा')} को ${on} पर रखने से यह ${wlist(p.wards)} में आता है।`)+out,
  pin:()=>L(`${ext(A.pins.src.url,A.pins.src.name)}, laid on ${on}. ${esc(p.label)} touches ${wlist(p.wards)}.`,`${ext(A.pins.src.url,A.pins.src.name)} को ${on} पर रखा गया। ${esc(p.label)} ${wlist(p.wards)} को छूता है।`)+out,
  name:()=>L(`Ward ${p.wards[0]} is named after ${esc(p.label)}. The area may be wider than the ward.`,`वार्ड ${p.wards[0]} का नाम ${esc(p.label)} पर है। इलाका वार्ड से बड़ा हो सकता है।`),ward:()=>''}[p.why])()
  +' '+L(`The council’s 2022 list puts ${p.wards.length>1?'them':`ward ${p.wards[0]}`} in ${zs}. ${LABELS[W.label]}, ${ext(W.src.url,W.src.name)}, checked ${day(W.checked)}. BMC has not confirmed it, so ask first.`,`परिषद की 2022 की सूची में ${p.wards.length>1?'ये वार्ड':`वार्ड ${p.wards[0]}`} ${zs} में ${p.wards.length>1?'हैं':'है'}। ${labName(W.label)}, ${ext(W.src.url,W.src.name)}, जांचा: ${day(W.checked)}। BMC ने इसकी पुष्टि नहीं की है, इसलिए पहले पूछें।`)}
// a colony or PIN that crosses wards: the resident picks, the page never does
const pickWard=C=>!place||place.wards.length<2?'':place.wards.length>8?`<p>${L(`${esc(place.label)} touches ${place.wards.length} wards. Type your colony or ward number instead.`,`${esc(place.label)} ${place.wards.length} वार्डों में है। अपनी कॉलोनी या वार्ड नंबर लिखें।`)}</p>`
 :`<p>${L('Know your ward? Pick it.','अपना वार्ड पता है? चुनें।')}</p><p class="ar-more">${place.wards.map(n=>`<button type="button" class="btn" data-ward="${n}">${L('Ward','वार्ड')} ${n}</button>`).join('')}</p>`;
const cross=p=>p.zones.length<2?L(`Part of ${p.label} is outside the city’s wards: ask first`,`${p.label} का कुछ हिस्सा शहर के वार्डों से बाहर है: पहले पूछें`):L(`${p.label} crosses ${p.zones.length>4?p.zones.length+' zones':zlist(p.zones)}: ask first`,`${p.label} ${p.zones.length>4?p.zones.length+' ज़ोन':zlist(p.zones)} में है: पहले पूछें`);
// what the card says about the resident's area, and the reason shown under "How we know"
const covers=(P,C)=>{const [en,why,h,whyHi]=P.cover||(P.hosp?['Ring first','The official pages do not say which patients each hospital takes.','पहले फ़ोन करें','आधिकारिक पेजों पर नहीं लिखा कि कौन सा अस्पताल किन मरीज़ों को लेता है।']:P.z?place||ward
  ?[(ward?`${L('Ward','वार्ड')} ${ward} · ${L('likely','संभावित')} ${zoneName(P.z.area)}`:`${L('Likely','संभावित')} ${zoneName(P.z.area)}`)+(place&&place.wards.length>1?L(`. ${place.label} crosses wards: ask first`,`। ${place.label} कई वार्डों में है: पहले पूछें`):''),whyArea(C)]
  :[P.z.area,'You picked this zone. Its number is from BMC’s own directory.',zoneName(P.z.area),'यह ज़ोन आपने चुना है। इसका नंबर BMC की अपनी डायरेक्टरी से है।']:P.zoned&&place?[cross(place),`${whyArea(C)} ${L(`${esc(P.call.n)} needs no zone.`,`${esc(P.call.n)} के लिए ज़ोन ज़रूरी नहीं।`)}`]:P.zoned?['No zone needed',`BMC prints ${esc(P.call.n)} on its home page without naming a zone, so you can call without knowing yours. Pick your zone to call its own officer instead. BMC has not published which colonies each zone covers.`,'ज़ोन ज़रूरी नहीं',`BMC ने ${esc(P.call.n)} अपने होम पेज पर बिना ज़ोन के लिखा है, इसलिए ज़ोन जाने बिना भी कॉल कर सकते हैं। ज़ोन चुनने पर उसके अधिकारी का नंबर मिलेगा। BMC ने नहीं बताया कि किस ज़ोन में कौन सी कॉलोनियां हैं।`]
  :['Not confirmed','The official page does not say which areas it serves.','पक्का नहीं','आधिकारिक पेज पर नहीं लिखा कि यह किन इलाकों के लिए है।']);
 return [L(en,h||en),L(why,whyHi||why)]};
const cover=(P,C)=>{
 if(P.desk&&!P.cover)return '';
 const zones=P.zoned?[...new Set(C.services.map(s=>s.area).filter(a=>/^zone\b/i.test(a||'')))]:[];
 return `<section class="pn mint ar-cover">${tag(L('Covers your area?','आपके इलाके के लिए?'))}<h3>${esc(covers(P,C)[0])}</h3>
  ${P.zoned?`${pickWard(C)}<details class="ar-z"><summary class="btn">${P.z||place?L('Change area','इलाका बदलें'):L('Find my zone','मेरा ज़ोन खोजें')}</summary>
   ${C.wards?`${wardBox('arW')}`:''}
   <label for="nmGZ">${L('Or pick your zone','या अपना ज़ोन चुनें')}</label><select id="nmGZ"><option value="">${L('Zone','ज़ोन')}</option>${zones.map(a=>`<option value="${esc(a)}"${a===area?' selected':''}>${esc(zoneName(a))}</option>`).join('')}</select></details>`:''}
 </section>`};

const RTI={
 en:(w,o,c,on,no)=>`To,\nThe Public Information Officer,\n${o}, ${c}\n\nSubject: Request for information under the Right to Information Act, 2005\n\nI complained about: ${w}\nPlace: [YOUR FULL ADDRESS OR THE EXACT SPOT]\nDate of complaint: ${on||'[DATE]'}\nComplaint number: ${no||'[NUMBER YOU WERE GIVEN]'}\n\nPlease give me:\n1. The action taken on this complaint so far, with dates.\n2. The designation of the officer responsible for it.\n3. The time limit your rules set for this kind of complaint, with a copy of the rule.\n4. The reason for any delay, as recorded in the file.\n\nFee: [CHECK THE FEE AND HOW TO PAY IT WITH THE OFFICE]\n\n[YOUR NAME]\n[ADDRESS FOR THE REPLY]\n[DATE]`,
 hi:(w,o,c,on,no)=>`सेवा में,\nलोक सूचना अधिकारी,\n${o}, ${c}\n\nविषय: सूचना का अधिकार अधिनियम, 2005 के तहत जानकारी\n\nमेरी शिकायत: ${w}\nस्थान: [पूरा पता या सही जगह]\nशिकायत की तारीख: ${on||'[तारीख]'}\nशिकायत क्रमांक: ${no||'[जो नंबर मिला]'}\n\nकृपया यह जानकारी दें:\n1. इस शिकायत पर अब तक क्या कार्रवाई हुई, तारीख सहित।\n2. इसके लिए जिम्मेदार अधिकारी का पद।\n3. ऐसी शिकायत के लिए नियमों में तय समय सीमा, नियम की प्रति सहित।\n4. देरी का कारण, जैसा फाइल में दर्ज है।\n\nशुल्क: [राशि और भुगतान का तरीका कार्यालय से पूछें]\n\n[आपका नाम]\n[जवाब के लिए पता]\n[तारीख]`};
const RTI_SRC={name:'RTI Act 2005, sections 6 and 7',url:'https://www.indembarg.gov.in/images/RTI-Act.pdf'};
const waitedFor=d=>L(`waiting ${d} ${d===1?'day':'days'}`,`${d} दिन से इंतज़ार`);
// private power companies may not answer RTI requests, and a letter needs one office to go to
const writes=P=>!P.choose&&!/BSES|Tata/i.test(P.who);
function rtis(P,C,...told){const off=P.office||(P.place?P.place.name:'[OFFICE]'); // told: the date and number of a saved complaint
 return `<div class="ar-rtis">${[['hi','हिंदी'],['en','English']].map(([l,t])=>`<details class="ar-rti"><summary class="btn">${L('RTI draft','RTI का मसौदा')}, ${t}</summary><textarea readonly rows="12" lang="${l}" aria-label="${L('RTI draft','RTI का मसौदा')}, ${t}">${esc(l==='hi'?RTI.hi(P.titleHi||P.title,(P.officeHi||off).replace(', '+cityName(city,true),''),cityName(city,true),...told):RTI.en(P.title,off,C.name,...told))}</textarea><button type="button" class="btn ink" data-copy>${L('Copy','कॉपी करें')}</button></details>`).join('')}</div>`}
function after(n,C,P,days){
 const x=C.next,step=(t,h,b)=>`<li>${tag(t)}<div><h3>${h}</h3>${b}</div></li>`,out=[];
 if(P.hosp)out.push(step(L('Life at risk','जान का खतरा'),L('Call 112 or go straight there','112 पर कॉल करें या सीधे पहुंचें'),`<p>${L('Do not wait for a hospital phone.','अस्पताल के फ़ोन का इंतज़ार न करें।')}</p>`));
 else{
  if(x)out.push(step(days?waitedFor(days):L('After a day','एक दिन बाद'),L(`Register it with the ${esc(x.name)}`,'सीएम हेल्पलाइन में शिकायत दर्ज करें'),`<p>${callA({n:x.n},n.id,'sm')} <a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">${L('Do it online','ऑनलाइन करें')}</a></p><p>${L(`Open ${esc(x.hours)}. Keep the complaint number.`,`${esc(x.hours_hi)}। शिकायत क्रमांक संभालकर रखें।`)} ${callNote({n:x.n},x.checked)}</p>`));
  else out.push(step(L('Not fixed','ठीक नहीं हुआ'),L('No official next step found yet','अगला आधिकारिक कदम अभी नहीं मिला'),`<p>${L('Note the date and any complaint number.','तारीख और शिकायत नंबर लिख लें।')}</p>`));
  if(writes(P)){
  out.push(step(L('Still open','अब भी बाकी'),x?L(`Past the official limit of ${esc(x.limit)}? Send an RTI`,`${esc(x.limit_hi)} की आधिकारिक सीमा बीत गई? RTI भेजें`):L('Ask in writing with an RTI','RTI से लिखकर पूछें'),`<p>${L('The office must reply within 30 days.','दफ्तर को 30 दिन में जवाब देना होता है।')}</p>${rtis(P,C)}`))}
 }
 return `<details class="pn ar-after"${days?' open':''}><summary>${tag(L('Nobody answered?','किसी ने नहीं उठाया?'))}<span>${L('What to do next','आगे क्या करें')}</span></summary><ol>${out.join('')}</ol></details>`}

// ---------- complaints this phone remembers: number, date and who gave it. In this browser only: nothing here is counted, shared or sent.
const KEPT='livable-complaints',date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Date.parse(v)<=Date.parse(today());
const kept=()=>{try{return JSON.parse(keep.get(KEPT)||'[]').filter(c=>c&&byId(c.need)&&D.cities[c.city]&&date(c.on)&&typeof c.no==='string')}catch(e){return []}};
const drop=id=>{const l=kept().filter(c=>c.id!==id);keep.set(KEPT,l.length?JSON.stringify(l):'')};
const saveForm=(need,cm)=>`<form class="ar-save" data-need="${esc(need)}"><label>${L('Complaint number','शिकायत नंबर')}<input name="no" required maxlength="40" autocomplete="off"></label>
 <label>${L('Date','तारीख')}<input name="on" type="date" required max="${today()}" value="${today()}"></label>
 ${D.cities[city].next?`<label>${L('Who gave it?','किसने दिया?')}<select name="to"><option value="">${L('The office I called','जिस दफ्तर को कॉल किया')}</option><option value="cm"${cm?' selected':''}>${L(esc(D.cities[city].next.name),'सीएम हेल्पलाइन')} ${esc(D.cities[city].next.n)}</option></select></label>`:''}
 <button class="btn iv">${L('Save on this phone','इस फ़ोन पर रखें')}</button><p>${L('It stays on this phone. Write it down too: a browser can clear it.','यह इसी फ़ोन पर रहेगा। कहीं लिख भी लें: ब्राउज़र इसे मिटा सकता है।')}</p></form>`;
const forget=()=>`<button type="button" class="btn" data-c="drop">${L('Remove from this phone','इस फ़ोन से हटाएं')}</button>`;
const keptCard=c=>`<section class="pn dkp ar-kept" data-id="${esc(c.id)}">${tag(T(byId(c.need),'name'))}<h3>${L(`You complained on ${day(c.on)}. Fixed?`,`आपने ${day(c.on)} को शिकायत की थी। ठीक हुआ?`)}</h3>
 <p>${L('Complaint number','शिकायत नंबर')} ${esc(c.no)}${c.to==='cm'?`, ${L(esc((D.cities[c.city].next||{}).name),'सीएम हेल्पलाइन')}`:''}</p>
 <p class="ar-more"><button type="button" class="btn" data-c="yes">${L('Yes','हां')}</button><button type="button" class="btn" data-c="no">${L('No','नहीं')}</button>${forget()}</p></section>`;
const keptCards=need=>kept().filter(c=>c.city===city&&(!need||c.need===need)).map(keptCard).join('');
// "No, not fixed": the helpline's own limit counts only for a complaint the helpline took. No office's limit is known, so none is claimed.
function notFixed(c){const n=byId(c.need),C=D.cities[c.city],x=C.next,P=plan(n,C,[]);
 if(!x)return `<p>${L('LIVABLE has not found an official time limit or next step for this yet.','LIVABLE को इसकी आधिकारिक समय सीमा या अगला कदम अभी नहीं मिला।')}</p>`;
 const online=t=>`<a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">${t}</a>`,end=Date.parse(c.on)+x.limit_days*864e5;
 if(c.to!=='cm')return `<h3>${L(`Next: the ${esc(x.name)}`,'अगला कदम: सीएम हेल्पलाइन')}</h3><p>${callA({n:x.n},n.id,'sm')} ${online(L('Do it online','ऑनलाइन करें'))}</p><p>${L('LIVABLE has not found an official time limit for the first office. Keep the new complaint number.','पहले दफ्तर की आधिकारिक समय सीमा LIVABLE को नहीं मिली। नया शिकायत नंबर संभालकर रखें।')}</p>${saveForm(n.id,true)}`;
 if(Date.parse(today())<=end)return `<h3>${L(`The helpline has until ${day(new Date(end).toISOString().slice(0,10))}`,`हेल्पलाइन के पास ${day(new Date(end).toISOString().slice(0,10))} तक का समय है`)}</h3><p>${L(`Its own limit is ${esc(x.limit)}.`,`उसकी अपनी सीमा ${esc(x.limit_hi)} है।`)} ${ext(x.src.url,x.src.name)}</p><p>${online(L('See its status','स्थिति देखें'))} ${callA({n:x.n},n.id,'sm')}</p>`;
 return `<h3>${L(`Past the official limit of ${esc(x.limit)}`,`${esc(x.limit_hi)} की आधिकारिक सीमा बीत गई`)}</h3><p>${writes(P)?L('Send an RTI. Your date and number are filled in.','RTI भेजें। आपकी तारीख और नंबर भर दिए गए हैं।'):online(L('See its status','स्थिति देखें'))} ${ext(x.src.url,x.src.name)}</p>${writes(P)?rtis(P,C,c.on,c.no):''}`}

// ---------- paid spaces (nearme-ads.js). Same shapes as the page, always opening with "Ad" and who paid.
const AD_PLACES=['home','area','water','power','sewage']; // never an emergency, a hospital, or a licence or tax answer
const today=()=>new Date(Date.now()+198e5).toISOString().slice(0,10); // the date in India
function ad(place){
 if(!AD_PLACES.includes(place))return '';
 const a=(window.LIVABLE_ADS||[]).find(x=>x.city===city&&x.place===place&&x.by&&x.from<=today()&&today()<=x.to);
 if(!a)return ''; // nothing sold, nothing shown
 return `<aside class="pn lav ar-ad" aria-label="Ad, paid for by ${esc(a.by)}"><p class="ar-adk">${L(`<span class="ar-adt">Ad</span> Paid for by ${esc(a.by)}`,`<span class="ar-adt">Ad, विज्ञापन</span> पैसे देने वाले: ${esc(a.by)}`)}</p><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p>
  <p class="ar-more">${a.phone?`<a class="btn" href="tel:${esc(tel({n:a.phone}))}" data-need="ad">${L(`Call ${esc(a.by)}`,`${esc(a.by)} को कॉल करें`)}</a>`:''}${safe(a.url)?`<a class="btn" href="${esc(safe(a.url))}" target="_blank" rel="sponsored noopener">${L(`Visit ${esc(host(a.url))}`,esc(host(a.url)))}</a>`:''}</p>
  <details class="ar-why"><summary>${L('Why this ad?','यह विज्ञापन क्यों?')}</summary><p>${L(`It is shown to everyone who opens this page for ${esc(D.cities[city].name)}, not because of who you are. LIVABLE has not checked this business. Paying never changes an official number or its place.`,`यह ${esc(cityName(city))} का यह पेज खोलने वाले हर व्यक्ति को दिखता है, आपकी पहचान की वजह से नहीं। LIVABLE ने इस कारोबार की जांच नहीं की है। पैसे देने से कोई आधिकारिक नंबर या उसकी जगह नहीं बदलती।`)}</p></details></aside>`}

// The complaint form, for the kinds of problem channels.json knows an office for. Closed until config.js opens it.
const REPORT=['water','water_dirty','sewage','garbage','drainage','roads','streetlight','power','animals','other','municipal'];
const report=n=>CFG.reportOpen&&['bhopal','dehradun'].includes(city)&&REPORT.includes(n.id)?`<section class="pn mint ar-report"><h3>${L('Not fixed for days?','कई दिन से ठीक नहीं हुआ?')}</h3><p>${L('Two photos and one line. LIVABLE sends it to the department and counts the days in public.','दो फ़ोटो और एक लाइन। LIVABLE इसे विभाग को भेजता है और सबके सामने दिन गिनता है।')}</p><p><a class="btn ink" href="${BASE}report?city=${city}&need=${n.id}">${L('Report it','शिकायत करें')}</a></p></section>`:'';

const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// What a neighbour needs: the problem, the number on the card, the zone it is for, where the number was printed, and this answer. Never the ward or colony.
const shareText=(n,P)=>{const who=(P.callFor||'').replace(/[.।]$/,'').replace(P.z?/, [^,]*\d+$/:/$^/,'');return [`${T(n,'name')}, ${cityName(city)}`,
 P.call?L(`Call ${P.call.n} (${who})`,`कॉल करें: ${P.call.n} (${who})`):P.who,
 P.z?`${L('Zone:','ज़ोन:')} ${place||ward?L('likely ','संभावित '):''}${zoneName(P.z.area)}`:P.zoned?L('Zone: not needed for this number','ज़ोन: इस नंबर के लिए ज़रूरी नहीं'):'',
 P.from||P.srcs[0]?`${L('Source:','स्रोत:')} ${(P.from||P.srcs[0]).url}`:'',
 `${L('Next steps:','आगे के कदम:')} https://livable.today/${city==='bhopal'&&D.cities.bhopal.guides.some(g=>g.id===n.id)?`${L('','hi/')}fix/${n.id}`:`nearme/${city}?need=${n.id}`}`].filter(Boolean).join('\n')};
// One need, one answer, one tap: danger first, then the one number to call. Everything that explains or proves it is under "How we know".
function answer(n,C,words,also,days,risk){
 const P=plan(n,C,words),id=n.id,x=C.next,cov=cover(P,C);
 const web=P.web&&safe(P.web.url)?P.web.url:'',dir=P.place&&P.place.address?`<a class="btn" href="${esc(dirUrl(P.place))}" target="_blank" rel="noopener">${L('Directions','रास्ता देखें')}</a>`:'';
 const opts=P.ents&&P.ents.length>1?`<button type="button" class="btn" data-one="-">${L('Other options','दूसरे विकल्प')}</button>`:'';
 const more=(P.others||[]).map(p=>`<li>${numA(p,` data-need="${id}"`)} <span>${esc(p.label)}</span> ${callNote(p,p.at)}</li>`).join('')+(web&&P.call?`<li><a class="btn" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a> <span>${L('Official website','आधिकारिक वेबसाइट')}</span></li>`:'');
 const dark=P.choose?`<h3>${P.hosp?L('Which one?','कौन सा?'):L('Which one is yours?','आपका कौन सा है?')}</h3><div class="ar-opts">${P.choose.map(s=>`<button type="button" class="ar-opt" data-one="${esc(s.id)}">${esc(s.name)}${s.address?`<span>${esc(s.address)}</span>`:''}</button>`).join('')}</div>`
  :`<p class="ar-for">${esc(P.call?cap(P.callFor):P.noCall||P.callFor)}</p>${P.call?callA(P.call,id)+callNote(P.call,P.callAt||P.checked):web?`<a class="ar-call" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a>`:''}
   ${P.tip?`<p class="ar-note">${esc(P.tip)}</p>`:''}
   ${dir||opts?`<p class="ar-more">${dir}${opts}</p>`:''}
   ${P.facts?`<details class="ar-oth"><summary>${L('Fees','फीस')}</summary><dl class="ar-facts">${P.facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details>`:''}
   ${more?`<details class="ar-oth"><summary>${L('Other numbers','दूसरे नंबर')}</summary><ul class="ar-ph">${more}</ul></details>`:''}`;
 const how=[...(P.how||[]),P.note,cov?covers(P,C)[1]:'',n.safetySrc&&risk?`${L('Safety advice:','सुरक्षा सलाह:')} ${ext(n.safetySrc.url,n.safetySrc.name)}.`:'',
  x&&!P.hosp&&!(P.desk&&!P.call)?L(`“After a day” is LIVABLE’s suggestion, not a rule. The hours and the ${esc(x.limit)} limit are from the helpline’s own page: ${ext(x.src.url,x.src.name)}, checked ${day(x.checked)}.`,`“एक दिन बाद” LIVABLE का सुझाव है, नियम नहीं। समय और ${esc(x.limit_hi)} की सीमा हेल्पलाइन के अपने पेज से हैं: ${ext(x.src.url,x.src.name)}, जांचा: ${day(x.checked)}।`):'',
  !P.hosp&&!P.choose&&!(P.desk&&!P.call)?`${L('RTI reply in 30 days:','30 दिन में RTI का जवाब:')} ${ext(RTI_SRC.url,RTI_SRC.name)}.`:''].filter(Boolean);
 return `${risk?`<section class="pn alert ar-risk"><div><h3 aria-level="2">${esc(n.safety?T(n,'safety')[0]:L('Anyone hurt or in danger? Call 112 first.','कोई घायल है या खतरा है? पहले 112 पर कॉल करें।'))}</h3>${n.safety?`<p>${esc(T(n,'safety')[1])}</p>`:''}</div><a class="ar-call" href="tel:112" aria-label="${n.safety?L('Very ill? Call 1 1 2','तबीयत ज़्यादा खराब? 1 1 2'):callTo('112',say)}">${n.safety?L('Very ill? Call 112','तबीयत ज़्यादा खराब? 112'):callTo('112')}</a></section>`:''}
 <p class="ar-read" id="arRead" tabindex="-1">${tag(L('Understood as','हमने समझा'))} <b>${esc(T(n,'name'))}</b>${days?` <span>${waitedFor(days)}</span>`:''}${also.map(x=>` <button type="button" class="btn" data-g="${x.id}">${L(`Or ${esc(x.name.toLowerCase())}?`,`या ${esc(T(x,'name'))}?`)}</button>`).join('')}</p>
 <div class="ar-grid" data-need="${id}">
  <section class="pn dkp ar-do">${tag(L('Do this now','अभी यह करें'))}${dark}</section>
  <section class="pn lav ar-who"${P.un?' data-un':''}>${tag(P.desk?L('Who handles it','किसका काम है'):L('Who fixes it','कौन ठीक करेगा'))}<h2${P.who.length>30?' class="long"':''}>${esc(P.who)}</h2>${P.whoSub||P.aka?`<p>${esc(P.whoSub||P.aka)}</p>`:''}</section>
  ${cov}
  ${P.desk&&!P.call?'':after(n,C,P,days)}
 </div>
 ${P.call?`<section class="pn dkp ar-work" data-need="${id}" data-n="${esc(tel(P.call))}" data-next="${esc((P.others[0]||!P.hosp&&C.next||{n:''}).n)}"${P.hosp||P.desk?' data-short':''}><h3>${L('Did the call work?','क्या कॉल से काम हुआ?')}</h3><p><button type="button" class="btn" data-w="worked">${L('Yes','हां')}</button> <button type="button" class="btn" data-w="failed">${L('No','नहीं')}</button></p></section>`:''}
 ${report(n)}
 ${keptCards(id)}
 <p class="ar-more"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(shareText(n,P))}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a></p>
 <details class="ar-know"><summary>${lab(P.label)} <span>${L('Checked','जांचा:')} ${day(P.checked)}${due(P.checked)} · <u>${L('How we know','हमें कैसे पता')}</u></span></summary>
  <p>${L('Source:','स्रोत:')} ${P.srcs.map(s=>ext(s.url,s.name)).join(', ')}</p>${how.map(t=>`<p>${t}</p>`).join('')}</details>
 ${risk?'':ad(id)}`}

// ---------- my area: who answers for it, what the news says about it, what the city still owes. Only for a city with a ward list.
const load={};
const script=(f,k)=>load[f]||(load[f]=new Promise((ok,no)=>{if(window[k])return ok(window[k]);const s=document.createElement('script');s.src=BASE+f;s.onload=()=>ok(window[k]);s.onerror=()=>{delete load[f];s.remove();no(new Error(f))};document.head.append(s)}));
// a page carries its own city's numbers; another city's are fetched when asked for
const withCity=c=>D.cities[c].services?Promise.resolve():script(`nearme-data/${c}.js`);
const wardRow=C=>ward&&C.wards?C.wards.list.find(x=>x[0]===+ward):null;
const wardName=w=>w[2].split(' · ')[0];
const areaTitle=C=>{const w=wardRow(C);return place&&place.label?place.label:w?`${L('Ward','वार्ड')} ${w[0]}, ${wardName(w)}`:zoneName(area)};
const areaWords=w=>w&&w[3]?[...w[2].split(' · '),...w[3].split('|')].map(s=>s.trim()).filter(Boolean):[];
// "Kolar dam" is the city's reservoir, not the ward. Read after split(), which drops the nasal mark of बांध.
const NOT_AREA=/\b(?:dam|river|reservoir)\b|डैम|बाध|नदी/i;
const names=(t,ws)=>{const k=' '+split(t).join(' ')+' ';return ws.some(w=>{const i=k.indexOf(' '+split(w).join(' ')+' ');return i>=0&&!NOT_AREA.test(k.slice(i,i+split(w).join(' ').length+9))})};
const LOAD=()=>`<p>${L('Loading…','खुल रहा है…')}</p>`;
function areaPage(C){
 const w=wardRow(C),z=C.services.find(s=>s.area===area);
 return `<h2 id="arRead" tabindex="-1">${esc(areaTitle(C))}</h2>
 <div class="ar-grid">
  <section class="pn lav ar-half">${tag(L('Your councillor','आपके पार्षद'))}<div id="arCo">${w?LOAD():pickWard(C)||`<p>${L('Pick your ward, not only your zone, to see your councillor.','पार्षद देखने के लिए ज़ोन नहीं, अपना वार्ड चुनें।')}</p>`}</div></section>
  <section class="pn mint ar-half">${tag(`${w||place?L('Likely ','संभावित '):''}${zoneName(area)}`)}<ul class="ar-ph">${fresh(z.phones,z.checked).map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}" data-need="area">${L('Call','कॉल')}</a> <span>${esc(phLabel(p))}</span> ${callNote(p)}</li>`).join('')}</ul>
   <details class="ar-why"><summary>${L('How we know','हमें कैसे पता')}</summary><p>${lab(z.label)} ${ext(z.src.url,z.src.name)}, ${L('checked','जांचा:')} ${day(z.checked)}${due(z.checked)}.${w||place?' '+whyArea(C):''}</p></details></section>
  <section class="pn dkp ar-wide">${tag(L('In the news, last 30 days','पिछले 30 दिन की खबरें'))}<div id="arNews" aria-live="polite">${LOAD()}</div></section>
  <section class="pn ar-wide">${tag(L('Your city’s money and promises','शहर का पैसा और वादे'))}<div id="arOwe">${LOAD()}</div></section>
 </div>
 ${ad('area')}
 <p class="ar-src"><span>${L('Not here yet: money spent ward by ward, and your MLA. LIVABLE has no official list that matches wards to either.','अभी नहीं है: हर वार्ड का खर्च और आपके विधायक। LIVABLE के पास इन्हें वार्ड से जोड़ने वाली आधिकारिक सूची नहीं है।')}</span></p>`}
const nice=v=>day(String(v||'').slice(0,10));
async function fillArea(C){
 const w=wardRow(C),at=city+area+ward,still=()=>mine&&at===city+area+ward,put=(id,h)=>{const e=$(id);if(still()&&e)e.innerHTML=h};
 const fail=`<p>${L('Could not load this just now.','यह अभी नहीं खुल सका।')}</p>`;
 if(w)script('representatives-data.js','LIVABLE_REPS').then(R=>{const W=R.cities[city].local.wards,c=W.list[w[0]-1];
  put('arCo',`<h3>${esc(c[0])}</h3><p lang="hi">${esc(c[1])}</p><p>${L(`Councillor for ward ${w[0]}${place?', likely yours':''}.`,`वार्ड ${w[0]} के पार्षद${place?', संभवतः आपके':''}।`)} <a href="${esc(safe(W.url))}" target="_blank" rel="noopener">${L('Contact number on BMC’s list','BMC की सूची में नंबर')}</a></p><details class="ar-why"><summary>${L('How we know','हमें कैसे पता')}</summary><p>${lab('officially_reported')} ${L(`BMC’s councillor list, checked ${day(R.checked)}. The list shows no date.`,`BMC की पार्षद सूची, जांचा: ${day(R.checked)}। सूची पर कोई तारीख नहीं है।`)}</p></details>`)}).catch(()=>put('arCo',fail));
 script('reel-cards.js','LIVABLE_REEL_CARDS').then(R=>{const cs=R.filter(c=>c.kind==='record'&&c.city===city);
  put('arOwe',cs.length?`<ul class="ar-news">${cs.map(c=>`<li><b>${esc(c.title)}</b>${c.next?`<p>${L('Whose move:','अब किसकी बारी:')} ${esc(c.next.who)}. ${esc(c.next.what)}.</p>`:''}<p class="ar-by">${lab(c.label)} ${c.sources.map(s=>`${ext(s.url,s.name)}, ${day(s.published)}`).join('; ')}. ${L('Checked','जांचा:')} ${day(c.checked)}</p></li>`).join('')}</ul>`:`<p>${L('Nothing recorded yet.','अभी कुछ दर्ज नहीं है।')}</p>`)}).catch(()=>put('arOwe',fail));
 const ws=areaWords(w);
 if(!ws.length)return put('arNews',`<p>${w?L('This ward is named after a person or a temple, not a place, so headlines about it cannot be told apart yet.','इस वार्ड का नाम किसी व्यक्ति या मंदिर पर है, इसलिए इसकी खबरें अभी अलग नहीं की जा सकतीं।'):L('Pick your ward to see headlines that name it.','खबरें देखने के लिए अपना वार्ड चुनें।')}</p>`);
 try{
  if(!CFG.supabaseUrl||!CFG.supabaseAnonKey)throw new Error('no database');
  const u=new URL(CFG.supabaseUrl+'/rest/v1/rpc/search_documents');
  for(const [k,v] of Object.entries({q:ws.map(x=>`"${x}"`).join(' or '),city:C.name,date_from:new Date(Date.now()-30*864e5).toISOString().slice(0,10),lim:30}))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{apikey:CFG.supabaseAnonKey},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(r.status);
  const rows=(await r.json()).filter(d=>names(d.title,ws)&&safe(d.url)).slice(0,5);
  put('arNews',rows.length?`<ul class="ar-news">${rows.map(d=>`<li><a href="${esc(d.url)}" target="_blank" rel="noopener" lang="${d.language==='hi'?'hi':'en'}">${esc(d.title)}</a>${d.title_en&&d.language==='hi'?`<p>${esc(d.title_en)} <small>${/^human:/.test(d.title_en_method||'')?L('Translated','अनुवाद'):L('Machine-translated','मशीनी अनुवाद')}</small></p>`:''}<p class="ar-by">${d.verification?lab(d.verification):''} ${esc(d.publisher||L('Publisher not recorded','प्रकाशक दर्ज नहीं'))}, ${d.published_at?nice(d.published_at):`${L('seen','देखा:')} ${nice(d.source_seen_at||d.collected_at)}`}</p></li>`).join('')}</ul><p class="ar-by">${L(`The headline names ${esc(wardName(w))}. It may be about a wider area.`,`खबर में ${esc(wardName(w))} का नाम है। वह बड़े इलाके की भी हो सकती है।`)}</p>`
   :`<p>${L(`No headline LIVABLE collected in the last 30 days names ${esc(wardName(w))}. That does not mean nothing happened.`,`पिछले 30 दिन की खबरों में ${esc(wardName(w))} का नाम नहीं मिला। इसका मतलब यह नहीं कि कुछ हुआ नहीं।`)}</p>`)
 }catch(e){put('arNews',`<p>${L('Could not load the news just now.','खबरें अभी नहीं खुल सकीं।')}</p>`)}}

// Someone may be in danger: the call comes first and nothing else is on the page.
function urgent(n,C){
 const n112=D.national.find(s=>s.id==='erss-112'),em=C.services.find(s=>s.cat==='emergency'),ph=(em||{phones:[]}).phones;
 const own=n.proof?ph.filter(p=>n.proof.test(p.label)):n.id==='emergency'?ph.filter(p=>/police|fire|ambulance/i.test(p.label)):[];
 const special=(n.id==='women'||n.id==='child')&&own.length; // a helpline of its own answers these; 112 is for immediate danger
 const l112={n:'112',label:L('Police, fire and ambulance. Anywhere in India.','पुलिस, फायर ब्रिगेड, एम्बुलेंस। पूरे भारत में।')},own1=fresh(own,(em||{}).checked),rows=special?[...own1,{...l112,label:L('In immediate danger','तुरंत खतरा हो तो')}]:[l112,...own1];
 return `<section class="pn alert ar-sos" data-need="${n.id}"><h2 id="arRead" tabindex="-1">${esc(T(n,'name'))}</h2>
  ${rows.map(p=>`<a class="ar-big" href="tel:${esc(tel(p))}" aria-label="${callTo(p.n,say)}, ${esc(phLabel(p))}"><b>${esc(num(p.n))}</b><span>${esc(phLabel(p))}</span></a>${callNote(p)}`).join('')}
  ${n.line&&!own.length?`<p>${L(`LIVABLE has not found a separate ${esc(n.line.toLowerCase())} number for ${esc(C.name)} on an official page.`,`LIVABLE को ${esc(cityName(city))} में इसका अलग नंबर किसी आधिकारिक पेज पर नहीं मिला।`)}</p>`:''}
  ${n.id==='ambulance'?`<button type="button" class="btn ink" data-g="hospital">${L('Government hospitals','सरकारी अस्पताल')}</button>`:''}
  <p class="ar-src"><span>${esc(labName(n112.label))}. ${L('Checked','जांचा:')} ${day(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}${due(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}.</span><span>${L('Source:','स्रोत:')} ${[n112.src,...(own.length?[em.src]:[])].map(x=>ext(x.url,x.name)).join(', ')}</span></p></section>`}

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
 ${s.phones.length?`<ul class="ar-ph">${fresh(s.phones,s.checked).map(p=>`<li>${numA(p)} <span>${esc(phLabel(p))}</span> ${callNote(p)}</li>`).join('')}</ul>`:`<p>${L('No verified contact found.','पक्का नंबर नहीं मिला।')}</p>`}
 ${s.note&&!/^zone/i.test(s.area||'')?`<p>${esc(s.note)}</p>`:''}${s.covers?`<p>${L('Covers:','इलाका:')} ${esc(s.covers)}</p>`:''}${srcLine(s.label,s.checked,[s.src])}</li>`;
// Everything, only for someone who asks for it.
const GROUP_HI={emergency:'इमरजेंसी',health:'इलाज',municipal:'नगर निगम',utilities:'पानी और बिजली'},ALL=C=>L(`All numbers in ${esc(C.name)}`,`${esc(cityName(city))} के सभी नंबर`);
function allNumbers(C){const areas=[...new Set(C.services.map(s=>s.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),z=/^zone/i.test(areas[0]||'');
 return `<h2 id="arRead" tabindex="-1">${ALL(C)}</h2>${GROUPS.map(g=>{const l=freshCards(cityList(C).filter(s=>g.cats.includes(s.cat)&&!s.area));return `<section>${tag(L(g.name,GROUP_HI[g.id]||g.name))}${l.length?`<ul class="ar-list">${l.map(card).join('')}</ul>`:`<p>${L(`Not found yet for ${esc(C.name)}. Nothing is filled in by guesswork.`,'अभी नहीं मिला। LIVABLE अंदाज़े से कुछ नहीं लिखता।')}</p>`}</section>`}).join('')}
 ${areas.length?`<section>${tag(z?L('Zone offices','ज़ोन दफ्तर'):L('Area offices','इलाके के दफ्तर'))}<p><label class="sr" for="arArea">${z?L('Zone','ज़ोन'):L('Area','इलाका')}</label><select id="arArea"><option value="">${z?L('Choose a zone','ज़ोन चुनें'):L('Choose an area','इलाका चुनें')}</option>${areas.map(a=>`<option value="${esc(a)}">${esc(zoneName(a))}</option>`).join('')}</select></p><ul class="ar-list" id="arAreaL"></ul></section>`:''}`}

// ---------- the page
const TILES=['water','garbage','power','sewage','hospital','roads'],MORE=['water_dirty','power_bill','drainage','streetlight','animals','other'],DESK=['food','licence','tax'];
const SAY={water:['Paani nahi aaya','No water'],garbage:['Kachra nahi utha','Garbage'],power:['Bijli chali gayi','Power cut'],sewage:['Naali overflow','Sewer or drain'],hospital:['Hospital chahiye','Hospital'],roads:['Road toot gayi','Pothole']},
 SAY_HI={water:'पानी नहीं आया',garbage:'कचरा नहीं उठा',power:'बिजली चली गई',sewage:'नाली जाम',hospital:'अस्पताल चाहिए',roads:'सड़क टूटी है'};
const DESKS=()=>L('Shop, café or property','दुकान, कैफे या प्रॉपर्टी');
const TONE=['lav','mint','','','lav','mint'];
// a need with its own page (fix/<need>) is a link, so search engines and "open in new tab" find it; a plain tap still answers here
const needEl=(id,cls,html)=>(D.cities[city].guides||[]).some(g=>g.id===id)?`<a class="${cls}" href="${BASE}${L('','hi/')}fix/${id}" data-g="${id}">${html}</a>`:`<button type="button" class="${cls}" data-g="${id}">${html}</button>`;
const pills=ids=>ids.map(id=>needEl(id,'btn',esc(L(byId(id).say,byId(id).name_hi)))).join('');
const tiles=()=>`<ul class="ar-tiles">${TILES.map((id,i)=>`<li>${needEl(id,`pn ${TONE[i]}`,`<b>${L(SAY[id][0],SAY_HI[id])}</b><span>${L(SAY[id][1],esc(byId(id).name_hi))}</span>`)}</li>`).join('')}</ul>
 <div class="ar-pills" role="group" aria-label="${DESKS()}"><span>${DESKS()}</span>${pills(DESK)}</div>
 <details class="ar-morep"><summary class="btn">${L('More problems','और समस्याएं')}</summary><div class="ar-pills">${pills(MORE)}</div></details>`;
// the first screen's own-area panel: asks once, then opens in one tap
const areaPanel=C=>!C.wards?'':area||place?`<section class="pn dkp ar-mine"><div>${tag(L('Your area','आपका इलाका'))}<h3 aria-level="2">${esc(areaTitle(C))}</h3>${area?'':`<p>${esc(cross(place))}.</p>${pickWard(C)}`}</div><p class="ar-more">${area?`<button type="button" class="btn iv" id="arMine">${L('What’s near me','मेरे आसपास')}</button>`:''}<button type="button" class="btn" id="arForget">${L('Change area','इलाका बदलें')}</button></p></section>`
 :`<section class="pn dkp ar-mine"><div>${tag(L('Your area','आपका इलाका'))}<h3 aria-level="2">${L('What’s near you?','आपके आसपास क्या है?')}</h3><p>${L('Your councillor, zone office, local news and city money.','आपके पार्षद, ज़ोन दफ्तर, खबरें और शहर का पैसा।')}</p></div><div class="ar-ask1">${wardBox('arW0')}</div></section>`;
// iPhones never offer an install, so the page says how
const IOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)&&!navigator.standalone?L('To keep Around on your phone: tap Share, then Add to Home Screen.','Around को फ़ोन पर रखने के लिए: Share दबाएं, फिर Add to Home Screen।'):'';
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
// the area this phone remembers. A colony or PIN is kept as typed and worked out again, so a corrected list corrects it.
function recall(){const C=D.cities[city];place=N.place(keep.get('livable-place-'+city),C,AREAS[city]);
 area=place?place.zone:keep.get('livable-zone-'+city);if(!C.services.some(s=>s.area===area))area='';
 ward=place?place.wards.length===1?String(place.wards[0]):'':area?keep.get('livable-ward-'+city):''}
function render(){
 const C=D.cities[city],em=C.services.find(s=>s.cat==='emergency'),quick=(em||{phones:[]}).phones.filter(p=>/police|fire|ambulance/i.test(p.label)).slice(0,3);
 for(const a of document.querySelectorAll('.toaround,.nav [aria-current]'))a.href=city==='bhopal'?BASE||'./':BASE+'nearme/'+city;
 for(const a of document.querySelectorAll('.nav a[href$="city"],footer a[href$="city"],#arMem h2')){a.lang=L('en','hi');a.textContent=L('Know your city','अपने शहर को जानिए')}
 recall();one='';typed=false;box.lang=$('nmTitle').lang=L('en','hi');
 const sub=$('nmSub');if(sub)sub.textContent=L(SUB,'हिंदी, हिंग्लिश या अंग्रेज़ी में लिखें। एक ज़रूरत, एक आधिकारिक नंबर।');
 const s0=$('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 if(!PAGE)document.title=`${C.name} helpline numbers: who to call · LIVABLE`;
 main.classList.remove('doc');
 box.innerHTML=`<div class="ar-ask">
  <div class="ar-row"><button type="button" class="btn" id="nmBack">${L('Back','वापस')}</button><button type="button" class="btn" id="arLang" lang="${L('hi','en')}">${L('हिंदी','English')}</button><label class="sr" for="nmCity">${L('City','शहर')}</label><select id="nmCity">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${esc(cityName(c))}${c==='bhopal'?'':' (Beta)'}</option>`).join('')}</select><a class="btn ar-112s" href="tel:112" aria-label="${L('Emergency 1 1 2','इमरजेंसी 1 1 2')}">${L('Emergency 112','इमरजेंसी 112')}</a></div>
  <div class="ar-q"><label class="sr" for="nmQ">${L('What’s wrong?','क्या समस्या है?')}</label><input id="nmQ" type="search" placeholder="${L('Paani nahi aaya, no water…','पानी नहीं आया…')}" autocomplete="off" enterkeyhint="search" maxlength="80" value="${esc(q)}">${Speech?`<button type="button" id="arMic" aria-label="${L('Speak instead of typing','लिखने की जगह बोलें')}" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>`:''}</div>
  <p class="ar-msg" id="arMsg" aria-live="polite"></p></div>
 <div class="ar-home">
  <section class="pn alert ar-112" aria-label="${L('Emergency','इमरजेंसी')}"><a class="ar-n" href="tel:112" aria-label="${callTo('112',say)}. ${L('Emergency. Police, fire, ambulance.','इमरजेंसी। पुलिस, फायर ब्रिगेड, एम्बुलेंस।')}"><b>112</b><span>${L('Emergency. Police, fire, ambulance.','इमरजेंसी। पुलिस, फायर ब्रिगेड, एम्बुलेंस।')}</span></a>${quick.length?`<p>${quick.map(p=>`<a class="btn" href="tel:${esc(tel(p))}" aria-label="${esc(phLabel(p).replace(/\s*\(.*\)/,''))} ${say(p.n)}">${esc(phLabel(p).replace(/\s*\(.*\)/,''))} <b>${esc(num(p.n))}</b></a>`).join('')}</p>`:''}</section>
  <div id="arSaved">${keptCards()}</div>
  ${tiles()}
  <div id="arArea0">${areaPanel(C)}</div>
  ${ad('home')}
 </div>
 ${C.wards?`<datalist id="arWl">${C.wards.list.map(x=>`<option value="${x[0]} · ${esc(x[2])}">`).join('')}${((AREAS[city]||{}).colonies||{list:[]}).list.map(c=>`<option value="${esc(c[0])}">`).join('')}</datalist>`:''}
 <div id="nmRes" class="ar-res"></div>
 <p class="ar-foot"><button type="button" class="linkb" id="arAll">${ALL(C)}</button><button type="button" class="linkb" id="arInstall"${install?'':' hidden'}>${L('Add to home screen','होम स्क्रीन पर रखें')}</button>${IOS()?`<span>${IOS()}</span>`:''}<span>${L('Copied by hand from official pages. No one can buy a place among the official numbers.','आधिकारिक पेजों से हाथ से लिखा गया। आधिकारिक नंबरों में कोई पैसे देकर जगह नहीं ले सकता।')} <a href="${BASE}methodology#around">${L('How this list is made','यह सूची कैसे बनी')}</a></span></p>
 ${city===PAGE?`<details class="tdf ar-text"><summary>${L('Full list with steps and sources',HI?'पूरी जानकारी, कदम और स्रोत':'पूरी सूची, कदम और स्रोत (अंग्रेज़ी में)')}</summary>${fallback}</details>`:''}`; // search engines read the page after this script, so the written list stays
 results()}
// Nothing matched: say so, and give a next step. "Not the corporation's job" is said only of papers another office issues by law.
const DANGER=()=>`${L('In danger?','खतरा है?')} <a href="tel:112" aria-label="${callTo('112',say)}">${callTo('112')}</a>${L('.','।')}`;
function noMatch(C){const out=notCity(q),x=C.next;
 return `<h2 id="arRead" tabindex="-1">${out?L('That isn’t handled by the city corporation','यह काम नगर निगम का नहीं है'):L('LIVABLE couldn’t match that','LIVABLE यह समझ नहीं पाया')}</h2>
 <p>${out?L('LIVABLE doesn’t cover this yet.','LIVABLE में यह अभी नहीं है।'):L('It may be something LIVABLE doesn’t cover yet. Try one word, like paani, kachra or bijli.','हो सकता है यह LIVABLE में अभी न हो। एक शब्द लिखें, जैसे पानी, कचरा या बिजली।')} ${DANGER()}</p>
 ${x&&!out?`<p>${L(`A complaint about a state government service? ${esc(x.name)}:`,'राज्य सरकार की किसी सेवा की शिकायत है? सीएम हेल्पलाइन:')} <a class="btn" href="tel:${esc(tel(x))}" aria-label="${callTo(x.n,say)}">${callTo(x.n)}</a> ${L(`Open ${esc(x.hours)}.`,`${esc(x.hours_hi)}।`)} ${L('Source:','स्रोत:')} ${ext(x.src.url,x.src.name)}, ${L('checked','जांचा:')} ${day(x.checked)}${due(x.checked)}.</p>`:''}${tiles()}`}
let drawn='',solved=false; // solved: the search on screen ended in an official contact
function results(){
 const C=D.cities[city],r=pick?{need:byId(pick),also:[],rest:[],hits:[]}:q.length>2?lookup(C):null,n=r&&r.need,on=!!r||all||mine;
 // a zone, ward, colony or PIN typed with the problem is used for this answer and not remembered.
 // An area picked while those words are on screen is the newer answer, so it wins until the words change.
 if(r&&!pick&&q!==pickedFor&&(r.area||r.at)){place=r.area||!r.at.label?null:r.at;area=r.area||r.at.zone;ward=!r.area&&r.at.wards.length===1?String(r.at.wards[0]):'';typed=true}else if(typed){typed=false;recall()}
 main.classList.toggle('ar-on',on);
 const own=!!OWN&&pick===OWN;main.classList.toggle('ar-own',own);$('nmTitle').textContent=own?L(`${C.guides.find(g=>g.id===OWN).title} in ${C.name}`,`${byId(OWN).name_hi}, ${cityName(city)}`):PAGE&&!('home' in document.body.dataset)?L(`Who to call in ${C.name}`,`${cityName(city)} में किसे कॉल करें`):L('What’s wrong?','क्या समस्या है?');
 const byName=r&&r.hits.length>0,pinTo=r&&/^\d{6}$/.test(q)&&pinCity(q),other=r&&(r.other||pinTo&&pinTo!==city&&pinTo);
 const html=mine?areaPage(C):all?allNumbers(C):!r?'':
  (other?`<p><button type="button" class="btn iv" data-city="${other}">${L(`Show this for ${esc(D.cities[other].name)}`,`${esc(cityName(other))} के लिए दिखाएं`)}</button></p>`:'')+
  (byName?`<p class="ar-read" id="arRead" tabindex="-1">${tag(L('Found','मिला'))} <b>${esc(q)}</b></p><ul class="ar-list">${freshCards(r.hits).map(card).join('')}</ul>`
  :n&&n.urgent?urgent(n,C):n&&!(n.id==='municipal'&&/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q))?answer(n,C,r.rest,r.also,pick?0:waited(q),!!n.risk||!pick&&risky(q))
  :n||pinTo||/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q)?`<h2 id="arRead" tabindex="-1" data-un>${pinTo&&!n?L(`What’s wrong in ${esc(D.cities[pinTo].name)}?`,`${esc(cityName(pinTo))} में क्या समस्या है?`):L('Which problem is it?','कौन सी समस्या है?')}</h2><p>${DANGER()}</p>${tiles()}`
  :noMatch(C));
 solved=byName||!!n&&(n.urgent||!/ data-un>/.test(html));
 if(r&&solved)visit();
 // the same answer is not redrawn on every key, so it does not flicker or close what was opened
 if(html!==drawn||!$('nmRes').innerHTML){$('nmRes').innerHTML=html;drawn=html;if(mine)fillArea(C)}}
// Back on a phone returns to the first screen. The words typed never go in the address.
const enter=()=>{if(!(history.state&&history.state.on))history.pushState({on:1},'')};
const home=()=>{settle();$('arSaved').innerHTML=keptCards();pick='';q='';all=mine=false;one='';$('nmQ').value='';results();scrollTo(0,0)};
const show=()=>{scrollTo(0,0);const h=$('arRead');if(h)h.focus({preventScroll:true})};
addEventListener('popstate',e=>{if(!(e.state&&e.state.on))home()});
function go(c){
 if(PAGE&&!/\/nearme\//.test(location.pathname)){const r=pick||(q.length>2&&(lookup(D.cities[city]).need||{}).id);location.href=BASE+'nearme/'+c+(r?'?need='+r:'');return} // the home page is always Bhopal
 withCity(c).then(()=>{city=c;mine=false;keep.set('livable-city',c);history.replaceState(history.state,'',PAGE?c:'#'+c);render()},
  ()=>{$('nmCity').value=city;$('arMsg').textContent=L('Could not load that city. Check your connection.','वह शहर नहीं खुल सका। इंटरनेट देखें।')})}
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
 else if(b.id==='arLang'){const o=one;hi=!hi;keep.set('livable-lang',hi?'hi':'');render();one=o;results();$('arLang').focus()}
 else if(b.id==='arMine')openArea();
 else if(b.id==='arForget'){setArea('');$('arW0').focus()}
 else if(b.id==='arInstall'&&install||b.dataset.install&&install){install.prompt();install=null;b.hidden=true}
 else if(b.id==='arAll'){all=true;mine=false;pick='';enter();results();show()}
 else if(b.id==='arMic')listen(b);
 else if('copy' in b.dataset){const t=b.previousElementSibling;(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>{b.textContent=L('Copied','कॉपी हो गया')},()=>{t.focus();t.select();b.textContent=L('Selected. Copy it from the menu.','चुन लिया गया। मेनू से कॉपी करें।')})}
 else if(b.dataset.w){const s=b.closest('.ar-work'),d=s.dataset,anon=L('Counted, without knowing who you are.','गिन लिया गया, आपकी पहचान जाने बिना।');count(b.dataset.w,d);
  const x='short' in d?null:D.cities[city].next,form='short' in d?'':b.dataset.w==='worked'?saveForm(d.need):`<details class="ar-oth"><summary class="btn">${L('Got a complaint number? Save it','शिकायत नंबर मिला? यहाँ रखें')}</summary>${saveForm(d.need,!!x)}</details>`;
  s.innerHTML=b.dataset.w==='worked'?`<h3>${form?L('Good. Save the complaint number.','बढ़िया। शिकायत नंबर रख लें।'):L('Good.','बढ़िया।')}</h3>${form}<p>${anon}</p>`+(install?`<button type="button" class="btn" data-install="1">${L('Keep Around on your home screen','Around को होम स्क्रीन पर रखें')}</button>`:IOS()?`<p>${IOS()}</p>`:'')
   :`<h3>${d.next?L('Sorry. Try this one.','माफ़ करें। यह नंबर आज़माएं।'):L('Sorry. Counted.','माफ़ करें। गिन लिया गया।')}</h3>${d.next?callA({n:d.next},d.need):''}${x&&x.n!==d.next?`<p>${L(`Then the ${esc(x.name)}. Keep the complaint number.`,'फिर सीएम हेल्पलाइन। शिकायत नंबर संभालकर रखें।')} ${callA({n:x.n},d.need,'sm')}</p>`:x?`<p>${L('Keep the complaint number.','शिकायत नंबर संभालकर रखें।')}</p>`:''}${form}<p>${anon} ${L('LIVABLE checks numbers that people say are dead.','जो नंबर लोग बंद बताते हैं, LIVABLE उन्हें जांचता है।')}</p>`;s.tabIndex=-1;s.focus();
  if(b.dataset.w==='failed'){const n=box.querySelector('.ar-after');if(n)n.open=true}}
 else if(b.dataset.c){const s=b.closest('.ar-kept'),c=kept().find(x=>x.id===s.dataset.id);
  if(b.dataset.c==='no'&&c)s.innerHTML=notFixed(c)+`<p class="ar-more">${forget()}</p>`;
  else{drop(s.dataset.id);s.innerHTML=`<h3>${b.dataset.c==='yes'?L('Good. Removed from this phone.','बढ़िया। इस फ़ोन से हटा दिया।'):L('Removed from this phone.','इस फ़ोन से हटा दिया।')}</h3>`}
  s.tabIndex=-1;s.focus()}
});
box.addEventListener('submit',e=>{const f=e.target;if(!f.classList.contains('ar-save'))return;e.preventDefault();
 const v=k=>f.elements[k]?f.elements[k].value.trim():'',c={id:String(Date.now()),city,need:f.dataset.need,no:v('no').slice(0,40),on:v('on'),to:v('to')};
 if(!c.no||!date(c.on))return;
 keep.set(KEPT,JSON.stringify([...kept(),c]));
 const s=f.closest('.ar-work,.ar-kept'),ok=kept().some(x=>x.id===c.id);
 s.innerHTML=`<h3>${ok?L('Saved on this phone only.','सिर्फ इस फ़ोन पर रखा गया।'):L('This browser could not save it. Write it down.','यह ब्राउज़र इसे नहीं रख सका। लिख लें।')}</h3><p>${ok?L('Around will ask you if it is fixed when you come back.','अगली बार आने पर Around पूछेगा कि ठीक हुआ या नहीं।'):`${L('Complaint number','शिकायत नंबर')} ${esc(c.no)}`}</p>`;
 s.tabIndex=-1;s.focus();if(s.parentNode!==$('arSaved'))$('arSaved').innerHTML=keptCards()});
box.addEventListener('change',e=>{const t=e.target;
 if(t.id==='nmQ')settle();
 else if(t.id==='nmGZ')setArea(t.value);
 else if(t.id==='nmCity')go(t.value);
 else if(t.id==='arArea')$('arAreaL').innerHTML=D.cities[city].services.filter(s=>t.value&&s.area===t.value).map(card).join('');
 else if(t.classList.contains('ar-w')){const v=t.value.trim(),at=N.place(v,D.cities[city],AREAS[city]),first=t.id==='arW0';
  if(at){setArea('',at);if(first&&at.zone)openArea()}
  else if(v)t.nextElementSibling.textContent=L('Not confirmed. LIVABLE has no source for that place yet. Try your ward number, or call 155304 and ask your zone.','पक्का नहीं। LIVABLE के पास इस जगह का स्रोत अभी नहीं है। वार्ड नंबर लिखें, या 155304 पर कॉल करके अपना ज़ोन पूछें।')}});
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
 b.setAttribute('aria-pressed','true');msg.textContent=L('Listening. Your browser, not LIVABLE, turns the sound into text.','सुन रहे हैं। आवाज़ को शब्दों में आपका ब्राउज़र बदलता है, LIVABLE नहीं।');
 let err='';
 rec.onresult=e=>{const t=[...e.results].map(x=>x[0].transcript).join(' ');$('nmQ').value=t;q=t.trim().slice(0,80);pick='';all=mine=false;if(q.length>2)enter();results()};
 rec.onerror=e=>{err=e.error==='not-allowed'||e.error==='service-not-allowed'?L('The microphone is blocked. Type it instead.','माइक बंद है। लिखकर बताएं।'):e.error==='no-speech'?L('Nothing heard. Try again, or type it.','कुछ सुनाई नहीं दिया। फिर बोलें या लिखें।'):e.error==='aborted'?'':L('Speech did not work here. Type it instead.','यहाँ बोलना नहीं चला। लिखकर बताएं।')};
 rec.onend=()=>{stop(err);if(!err&&q){show();settle()}};
 try{rec.start()}catch(x){stop(L('Speech did not work here. Type it instead.','यहाँ बोलना नहीं चला। लिखकर बताएं।'))}}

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
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city)withCity(c).then(()=>{city=c;start()},()=>{})});
if(D.cities[city].services)start();else withCity(city).then(start,()=>{city='bhopal';start()}); // only /nearme, which carries Bhopal, can open on another city
})();
