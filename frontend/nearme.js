/* Around (called Near Me until December 2026; file names and addresses keep it): one need in, one answer out.
   Every number comes from nearme-data.js and the city's own file, nearme-data/<city>.js; nothing here writes, guesses or ranks a contact.
   Sent to LIVABLE's database: only a count, "this number was tapped / worked / did not work". Never the words typed, who tapped, or where they are.
   A phone's position is asked for only on a tap, worked out on the phone, forgotten when the page closes, and never sent. */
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
const {find,split,byId,waited,risky,notCity,RTI,RTI_SRC}=N;
const isHosp=n=>!!n.cats&&n.cats[0]==='hospital'; // hospital, and planned_care, which is the same list with nobody in danger
const $=id=>document.getElementById(id);
const CITIES=Object.keys(D.cities);
const PAGE=document.body.dataset.city||''; // set on the home page (Bhopal) and the city pages (nearme/<city>.html)
// Every label is written twice, English then Hindi: L('Call','कॉल'). T reads the Hindi twin of a field in the data ("name", "name_hi").
// Names of official pages, colonies and offices with no Hindi in the data stay as printed. The choice stays in this browser.
const L=(en,h)=>hi?h:en,T=(o,k)=>hi&&o[k+'_hi']||o[k];
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
const HI=document.documentElement.lang==='hi'; // the Hindi home page (/hi/) opens in Hindi whatever was chosen before
let hi=HI||new URLSearchParams(location.search).get('hi')==='1'||keep.get('livable-lang')==='hi',lg=keep.get('livable-large')==='1';
let city=PAGE||location.hash.slice(1).split('/')[0],q=(new URLSearchParams(location.search).get('q')||'').slice(0,80);
const HOME='home' in document.body.dataset,BASE=document.body.dataset.base||'',NEED0=new URLSearchParams(location.search).get('need')||document.body.dataset.need||''; // ?need=water: a shared answer opens on the answer
const OWN=document.body.dataset.need||''; // an answer page's own need
if(!q&&new URLSearchParams(location.search).get('topic')==='water-bill')q=L('water bill','पानी का बिल');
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

// what a partner's monthly report is made of: daily totals per paid card, never who. Fails quietly, like the counts above.
const seen=new Set();
function partner(e,kind){const a=e.closest('.ar-ad');if(LIVE&&a)rpc('partner_count',{p_partner:a.dataset.id,p_place:a.dataset.place,p_kind:kind}).catch(()=>{})}
function shown(){if(LIVE)box.querySelectorAll('.ar-ad').forEach(a=>{const k=a.dataset.id+a.dataset.place;if(!seen.has(k)){seen.add(k);partner(a,'shown')}})}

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
// one set of drawings: 20px, 1.5px lines, one colour
const icon=(p,cls='')=>`<svg class="i ${cls}" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const PHONE=icon('<path d="M5 3h2.200l1.500 3.800-1.900 1.300a9 9 0 0 0 5.100 5.100l1.300-1.900L17 12.800V15a2 2 0 0 1-2.200 2A12.300 12.300 0 0 1 3 5.200 2 2 0 0 1 5 3z"/>'),CHEV=icon('<path d="M5.500 8l4.500 4.500L14.500 8"/>','ch'),BACK=icon('<path d="M16 10H4M9 5l-5 5 5 5"/>');
const DRAW={water:'<path d="M10 3s5 5.200 5 9a5 5 0 0 1-10 0c0-3.800 5-9 5-9zM4 4l12 12"/>',water_dirty:'<path d="M10 3s5 5.200 5 9a5 5 0 0 1-10 0c0-3.800 5-9 5-9zM8.500 11h.01M11.500 12.500h.01M9.500 14.500h.01"/>',garbage:'<path d="M4 6h12M8 6V4h4v2M5.500 6l.8 10.500h7.400L14.500 6M8.500 9v4.500M11.500 9v4.500"/>',power:'<path d="M11 2.500L4.500 11.500H10l-1 6 6.500-9H10z"/>',power_bill:'<path d="M5 3h10v14l-2-1.300L11.500 17 10 15.700 8.500 17 7 15.700 5 17zM8 7h4M8 10.500h4"/>',sewage:'<path d="M3 6h7a3 3 0 0 1 3 3v2M3 10h5a1 1 0 0 1 1 1M8 11h6M3 16c1.200-1.300 2.300-1.300 3.500 0s2.300 1.300 3.500 0 2.300-1.300 3.500 0 2.300 1.300 3.500 0"/>',drainage:'<path d="M5 9l5-4.500L15 9M6.500 8v3.500M13.500 8v3.500M3 14c1.200-1.300 2.300-1.300 3.500 0s2.300 1.300 3.500 0 2.300-1.300 3.500 0 2.300 1.300 3.500 0M3 17h14"/>',hospital:'<rect x="3" y="3" width="14" height="14" rx="3.500"/><path d="M10 6.800v6.400M6.800 10h6.400"/>',roads:'<path d="M7 3L3.500 17M13 3l3.500 14M10 3.500v2.500M10 9v2.500M10 14.500V17"/>',streetlight:'<path d="M6 17V6.500A3.500 3.500 0 0 1 9.500 3H12M10.500 6h5L13 3zM4 17h4M13 9v1.500M10.500 8.500l-.8 1M15.500 8.500l.8 1"/>',animals:'<path d="M6.500 13.500C6.500 11.500 8.300 10 10 10s3.500 1.500 3.500 3.500S12 16 10 16s-3.500-.5-3.500-2.500z"/><circle cx="4.500" cy="9.500" r="1.200"/><circle cx="7.700" cy="5.700" r="1.300"/><circle cx="12.300" cy="5.700" r="1.300"/><circle cx="15.500" cy="9.500" r="1.200"/>',other:'<path d="M10 17v-5M10 3a4.500 4.500 0 0 1 3.500 7.300A3 3 0 0 1 11 12H9a3 3 0 0 1-2.500-1.700A4.500 4.500 0 0 1 10 3zM6.500 17h7"/>',
 police:'<path d="M10 2.500l6 2V10c0 3.500-2.500 6-6 7.500C6.500 16 4 13.500 4 10V4.500zM7.500 10l1.800 1.800 3.200-3.600"/>',blood:'<path d="M10 3s5 5.200 5 9a5 5 0 0 1-10 0c0-3.800 5-9 5-9zM10 9.500v4M8 11.500h4"/>',medicine:'<path d="M4.300 10.700l6.400-6.400a3.500 3.500 0 0 1 5 5l-6.400 6.400a3.500 3.500 0 0 1-5-5zM7.500 7.500l5 5"/>',women:'<circle cx="10" cy="6" r="3"/><path d="M4 17c.5-3.500 2.800-5.500 6-5.500s5.500 2 6 5.500"/>',passport:'<rect x="4.500" y="2.500" width="11" height="15" rx="2"/><circle cx="10" cy="8.500" r="2.500"/><path d="M7.500 14h5"/>',food:'<path d="M6 3v4a2 2 0 0 0 4 0V3M8 3v14M14 17V3c-1.500 1-2.500 3-2.500 5.500 0 1.500 1 2 2.500 2"/>',licence:'<path d="M3.500 8L5 3.500h10L16.500 8M4.500 8v8.500h11V8M3.500 8a2.200 2.200 0 0 0 4.300 0 2.200 2.200 0 0 0 4.400 0 2.200 2.200 0 0 0 4.300 0M8.500 16.500V12h3v4.500"/>',tax:'<path d="M3 10l7-6.500 7 6.500M5 8.500v8h10v-8M8.500 16.500V12h3v4.500"/>',
 pin:'<path d="M10 17.500s5.500-5 5.500-9.300a5.500 5.500 0 0 0-11 0c0 4.300 5.500 9.300 5.500 9.300z"/><circle cx="10" cy="8.200" r="1.800"/>',list:'<path d="M7 5h10M7 10h10M7 15h10M3.500 5h.01M3.500 10h.01M3.500 15h.01"/>',hand:'<path d="M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0M10 9v4M10 6.500h.01"/>'};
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
const numA=(p,more='')=>`<a class="btn" href="tel:${esc(tel(p))}"${more} aria-description="${callTo(p.n,say)}">${esc(num(p.n))}</a>`;
const callA=(p,need,cls='')=>`<a class="ar-call ${cls}" href="tel:${esc(tel(p))}" data-need="${esc(need)}" aria-description="${callTo(p.n,say)}">${PHONE}${callTo(p.n)}</a>`;
// the slip's own number: large enough to read across a room, and one button under it
const bigCall=(p,need)=>`<span class="ar-num${num(p.n).length>7?' long':''}" aria-hidden="true">${esc(num(p.n))}</span><a class="ar-call" href="tel:${esc(tel(p))}" data-need="${esc(need)}" aria-label="${L(`Call now: ${say(p.n)}`,`अभी कॉल करें: ${say(p.n)}`)}">${PHONE}${L('Call now','अभी कॉल करें')}</a>`;
// paper is what a person acts on and keeps; the night around it is what they look at
const slip=h=>`<div class="prt"><i class="slot"></i><div class="out"><div class="paper">${h}</div></div></div>`;
// one mark for every day a problem has waited, 60 at most
const ticks=d=>d>0?`<p class="ticks" aria-hidden="true">${'<i></i>'.repeat(Math.min(d,60))}</p>`:'';
// what to say on the phone: plain words of LIVABLE's own, not an official script
const SAYIT={water:['There is no water at my home.','मेरे घर पानी नहीं आ रहा है।'],power:['There is no electricity at my home.','मेरे घर बिजली नहीं है।'],garbage:['The garbage has not been picked up here.','यहां कचरा नहीं उठाया गया है।'],sewage:['The drain here is blocked and overflowing.','यहां नाली जाम है और पानी बाहर आ रहा है।'],roads:['The road here is broken.','यहां सड़क टूटी है।'],streetlight:['The streetlight here is not working.','यहां स्ट्रीट लाइट बंद है।'],water_dirty:['Dirty water is coming from my tap.','मेरे नल से गंदा पानी आ रहा है।'],animals:['There are stray animals causing trouble here.','यहां आवारा जानवरों से परेशानी है।'],drainage:['Water has collected on the road here.','यहां सड़क पर पानी भर गया है।'],power_bill:['My electricity bill is wrong.','मेरा बिजली का बिल गलत है।']};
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
 const help=isHosp(n)?[]:list.filter(s=>s.phones.some(p=>/help|complaint|control|call cent/i.test(p.label)));
 if(help.length===1)list=help;
 return {list:freshCards(list),ask:list.length?null:C.services.find(s=>s.cat==='municipal'&&!s.area)}}
// Why this contact, in the source's own words. When the source does not say, the page says that.
function why(n,s){const p=proofPhone(n,s)||s.phones.find(x=>/complaint/i.test(x.label)),f=s.phones[0];
 if(p)return L(`The official page lists ${esc(num(p.n))} for “${esc(p.label)}”.`,`आधिकारिक पेज पर ${esc(num(p.n))} “${esc(p.label)}” के लिए लिखा है।`);
 if(isHosp(n))return esc(s.note);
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
   from:call===zp&&zp?z.src:g.src.find(x=>/home page/i.test(x.name))||g.src[0],desk:n.desk,nat:!!g.everywhere,tip:T(g,'tip'),facts:T(g,'facts'),
   note:`${g.takes?`${esc(T(g.takes,'text'))} ${lab(g.takes.label)} ${ext(g.takes.src.url,g.takes.src.name)}`:bmc?L('BMC prints this as its “Help” number. It does not say which complaints it takes.','BMC इसे अपना “Help” नंबर बताता है। यह नहीं लिखा कि कौन सी शिकायतें ली जाती हैं।'):''}`,
   web:g.web?{url:g.web}:g.src.length>1?g.src.find(x=>/home page/i.test(x.name)):null,zoned,z,
   cover:g.covers?[T(g,'covers'),esc(T(g,'coversWhy')||'')]:null,label:'officially_reported',checked:g.checked,srcs:g.src}}
 const {list,ask}=serve(n,C),hosp=isHosp(n);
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
  :[P.z.area,'You picked this zone. Its number is from BMC’s own directory.',zoneName(P.z.area),'यह ज़ोन आपने चुना है। इसका नंबर BMC की अपनी डायरेक्टरी से है।']:P.zoned&&place?[cross(place),`${whyArea(C)} ${L(`${esc(P.call.n)} needs no zone.`,`${esc(P.call.n)} के लिए ज़ोन ज़रूरी नहीं।`)}`]:P.zoned?['Same number across Bhopal',`BMC prints ${esc(P.call.n)} on its home page without naming a zone, so you can call without knowing yours. Pick your zone to call its own officer instead. BMC has not published which colonies each zone covers.`,'पूरे भोपाल का एक ही नंबर',`BMC ने ${esc(P.call.n)} अपने होम पेज पर बिना ज़ोन के लिखा है, इसलिए ज़ोन जाने बिना भी कॉल कर सकते हैं। ज़ोन चुनने पर उसके अधिकारी का नंबर मिलेगा। BMC ने नहीं बताया कि किस ज़ोन में कौन सी कॉलोनियां हैं।`]
  :['Not confirmed','The official page does not say which areas it serves.','पक्का नहीं','आधिकारिक पेज पर नहीं लिखा कि यह किन इलाकों के लिए है।']);
 return [L(en,h||en),L(why,whyHi||why)]};
const cover=(P,C)=>{
 if(P.desk&&!P.cover)return '';
 const zones=P.zoned?[...new Set(C.services.map(s=>s.area).filter(a=>/^zone\b/i.test(a||'')))]:[];
 return `<section class="ar-cover">${tag(L('Covers your area?','आपके इलाके के लिए?'))}<h3>${esc(covers(P,C)[0])}</h3>
  ${P.zoned?`${pickWard(C)}<details class="ar-z"><summary class="btn ar-dd"><span>${P.z||place?L('Change area','इलाका बदलें'):L('Find my zone','मेरा ज़ोन खोजें')}</span>${CHEV}</summary>
   ${C.wards?`${wardBox('arW')}`:''}
   <label for="nmGZ">${L('Or pick your zone','या अपना ज़ोन चुनें')}</label><select id="nmGZ"><option value="">${L('Zone','ज़ोन')}</option>${zones.map(a=>`<option value="${esc(a)}"${a===area?' selected':''}>${esc(zoneName(a))}</option>`).join('')}</select></details>`:''}
 </section>`};

const waitedFor=d=>L(`waiting ${d} ${d===1?'day':'days'}`,`${d} दिन से इंतज़ार`);
// private power companies may not answer RTI requests, and a letter needs one office to go to
const writes=P=>!P.choose&&!/BSES|Tata/i.test(P.who);
function rtis(P,C,...told){const off=P.office||(P.place?P.place.name:'[OFFICE]'); // told: the date and number of a saved complaint
 return `<div class="ar-rtis">${[['hi','हिंदी'],['en','English']].map(([l,t])=>`<details class="ar-rti"><summary class="btn ar-dd"><span>${L('RTI draft','RTI का मसौदा')}, ${t}</span>${CHEV}</summary><textarea readonly rows="12" lang="${l}" aria-label="${L('RTI draft','RTI का मसौदा')}, ${t}">${esc(l==='hi'?RTI.hi(P.titleHi||P.title,(P.officeHi||off).replace(', '+cityName(city,true),''),cityName(city,true),...told):RTI.en(P.title,off,C.name,...told))}</textarea><button type="button" class="btn" data-copy>${L('Copy','कॉपी करें')}</button></details>`).join('')}</div>`}
function after(n,C,P,days){
 const x=C.next,step=(t,h,b)=>`<li>${tag(t)}<div><h3>${h}</h3>${b}</div></li>`,out=[];
 if(P.hosp)out.push(step(L('Life at risk','जान का खतरा'),L('Call 112 or go straight there','112 पर कॉल करें या सीधे पहुंचें'),`<p>${L('Do not wait for a hospital phone.','अस्पताल के फ़ोन का इंतज़ार न करें।')}</p>`));
 else{
  if(x)out.push(step(days?waitedFor(days):L('After a day','एक दिन बाद'),L(`Register it with the ${esc(x.name)}`,'सीएम हेल्पलाइन में शिकायत दर्ज करें'),`<p>${callA({n:x.n},n.id,'sm')} <a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">${L('Do it online','ऑनलाइन करें')}</a></p><p>${L(`Open ${esc(x.hours)}. Keep the complaint number.`,`${esc(x.hours_hi)}। शिकायत क्रमांक संभालकर रखें।`)} ${callNote({n:x.n},x.checked)}</p>`));
  else out.push(step(L('Not fixed','ठीक नहीं हुआ'),L('No official next step found yet','अगला आधिकारिक कदम अभी नहीं मिला'),`<p>${L('Note the date and any complaint number.','तारीख और शिकायत नंबर लिख लें।')}</p>`));
  if(writes(P)){
  out.push(step(L('Not fixed yet','अभी ठीक नहीं'),x?L(`Past the official limit of ${esc(x.limit)}? Send an RTI`,`${esc(x.limit_hi)} की आधिकारिक सीमा बीत गई? RTI भेजें`):L('Ask in writing with an RTI','RTI से लिखकर पूछें'),`<p>${L('The office must reply within 30 days.','दफ्तर को 30 दिन में जवाब देना होता है।')}</p>${rtis(P,C)}`))}
 }
 return `<details class="ar-after"${days?' open':''}><summary class="ar-dd"><span>${L('What to do next','आगे क्या करें')}</span>${CHEV}</summary><ol>${out.join('')}</ol></details>`}

// ---------- complaints this phone remembers: number, date and who gave it. In this browser only: nothing here is counted, shared or sent.
const KEPT='livable-complaints',date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Date.parse(v)<=Date.parse(today());
const kept=()=>{try{return JSON.parse(keep.get(KEPT)||'[]').filter(c=>c&&byId(c.need)&&D.cities[c.city]&&date(c.on)&&typeof c.no==='string')}catch(e){return []}};
const drop=id=>{const l=kept().filter(c=>c.id!==id);keep.set(KEPT,l.length?JSON.stringify(l):'');window.LIVABLE_COUNT&&LIVABLE_COUNT()};
const saveForm=(need,cm)=>`<form class="ar-save" data-need="${esc(need)}"><label>${L('Complaint number','शिकायत नंबर')}<input name="no" required maxlength="40" autocomplete="off"></label>
 <label>${L('Date','तारीख')}<input name="on" type="date" required max="${today()}" value="${today()}"></label>
 ${D.cities[city].next?`<label>${L('Who gave it?','किसने दिया?')}<select name="to"><option value="">${L('The office I called','जिस दफ्तर को कॉल किया')}</option><option value="cm"${cm?' selected':''}>${L(esc(D.cities[city].next.name),'सीएम हेल्पलाइन')} ${esc(D.cities[city].next.n)}</option></select></label>`:''}
 <button class="btn iv">${L('Save on this phone','इस फ़ोन पर रखें')}</button><p>${L('It stays on this phone. Write it down too: a browser can clear it.','यह इसी फ़ोन पर रहेगा। कहीं लिख भी लें: ब्राउज़र इसे मिटा सकता है।')}</p></form>`;
const forget=()=>`<button type="button" class="btn" data-c="drop">${L('Remove from this phone','इस फ़ोन से हटाएं')}</button>`;
const keptCard=c=>`<section class="paper ar-kept" data-id="${esc(c.id)}"><b>${esc(T(byId(c.need),'name'))}</b>${ticks(gone(c))}<h3>${L(`You complained on ${day(c.on)}. Fixed?`,`आपने ${day(c.on)} को शिकायत की थी। ठीक हुआ?`)}</h3>
 <p>${L('Complaint number','शिकायत नंबर')} ${esc(c.no)}${c.to==='cm'?`, ${L(esc((D.cities[c.city].next||{}).name),'सीएम हेल्पलाइन')}`:''}</p>
 <p class="ar-more"><button type="button" class="btn" data-c="yes">${L('Yes','हां')}</button><button type="button" class="btn" data-c="no">${L('No','नहीं')}</button>${forget()}</p></section>`;
const gone=c=>Math.round((Date.parse(today())-Date.parse(c.on))/864e5),keptCards=need=>kept().filter(c=>c.city===city&&(!need||c.need===need)).map(keptCard).join('');
// "No, not fixed": the helpline's own limit counts only for a complaint the helpline took. No office's limit is known, so none is claimed.
function notFixed(c){const n=byId(c.need),C=D.cities[c.city],x=C.next,P=plan(n,C,[]);
 if(!x)return `<p>${L('LIVABLE has not found an official time limit or next step for this yet.','LIVABLE को इसकी आधिकारिक समय सीमा या अगला कदम अभी नहीं मिला।')}</p>`;
 const online=t=>`<a class="btn" href="${esc(safe(x.web))}" target="_blank" rel="noopener">${t}</a>`,end=Date.parse(c.on)+x.limit_days*864e5;
 if(c.to!=='cm')return `<h3>${L(`Next: the ${esc(x.name)}`,'अगला कदम: सीएम हेल्पलाइन')}</h3><p>${callA({n:x.n},n.id,'sm')} ${online(L('Do it online','ऑनलाइन करें'))}</p><p>${L('LIVABLE has not found an official time limit for the first office. Keep the new complaint number.','पहले दफ्तर की आधिकारिक समय सीमा LIVABLE को नहीं मिली। नया शिकायत नंबर संभालकर रखें।')}</p>${saveForm(n.id,true)}`;
 if(Date.parse(today())<=end)return `<h3>${L(`The helpline has until ${day(new Date(end).toISOString().slice(0,10))}`,`हेल्पलाइन के पास ${day(new Date(end).toISOString().slice(0,10))} तक का समय है`)}</h3><p>${L(`Its own limit is ${esc(x.limit)}.`,`उसकी अपनी सीमा ${esc(x.limit_hi)} है।`)} ${ext(x.src.url,x.src.name)}</p><p>${online(L('See its status','स्थिति देखें'))} ${callA({n:x.n},n.id,'sm')}</p>`;
 return `<h3>${L(`Past the official limit of ${esc(x.limit)}`,`${esc(x.limit_hi)} की आधिकारिक सीमा बीत गई`)}</h3><p>${writes(P)?L('Send an RTI. Your date and number are filled in.','RTI भेजें। आपकी तारीख और नंबर भर दिए गए हैं।'):online(L('See its status','स्थिति देखें'))} ${ext(x.src.url,x.src.name)}</p>${writes(P)?rtis(P,C,c.on,c.no):''}`}

// ---------- paid spaces (nearme-ads.js). Same shapes as the page, always opening with "Ad" and who paid.
const AD_PLACES=['home','area','water','power','sewage','planned_care']; // never an emergency, a hospital search, or a licence or tax answer
const today=()=>new Date(Date.now()+198e5).toISOString().slice(0,10); // the date in India
// "Verified" beside "Sponsored" is LIVABLE's own dated check, listed in the card, and lapses after recheck_days. Money cannot buy or keep it.
const adChecked=a=>a.verified&&!old(a.verified.on)&&a.verified.what.length?a.verified:null;
function ad(place){
 if(!AD_PLACES.includes(place))return '';
 const a=(window.LIVABLE_ADS||[]).find(x=>x.city===city&&x.place===place&&x.by&&x.from<=today()&&today()<=x.to);
 if(!a)return ''; // nothing sold, nothing shown
 const v=adChecked(a),i=a.insurance;
 return `<aside class="pn dkp ar-ad" data-id="${esc(a.id)}" data-place="${place}" aria-label="Ad, paid for by ${esc(a.by)}"><p class="ar-adk">${L(`<span class="ar-adt">Sponsored${v?' · Verified':''}</span> Paid for by ${esc(a.by)}`,`<span class="ar-adt">विज्ञापन${v?' · सत्यापित':''}</span> पैसे देने वाले: ${esc(a.by)}`)}</p><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p>
  ${i?`<p class="ar-ins">${i.list.map(tag).join(' ')}</p><p class="ar-by">${L('Accepted, says the hospital’s own page:','अस्पताल के अपने पेज के अनुसार मान्य:')} ${ext(i.src.url,i.src.name)}, ${day(i.checked)}. ${L('Ask before you go.','जाने से पहले पूछें।')}</p>`:''}
  <p class="ar-more">${a.phone?`<a class="btn iv" href="tel:${esc(tel({n:a.phone}))}" data-need="ad">${L(`Call ${esc(a.by)}`,`${esc(a.by)} को कॉल करें`)}</a>`:''}${a.address?`<a class="btn" href="${esc(dirUrl({name:a.by,address:a.address}))}" target="_blank" rel="sponsored noopener">${L('Directions','रास्ता देखें')}</a>`:''}${safe(a.url)?`<a class="btn" href="${esc(safe(a.url))}" target="_blank" rel="sponsored noopener">${L(`Visit ${esc(host(a.url))}`,esc(host(a.url)))}</a>`:''}</p>
  <details class="ar-why"><summary>${L('Why this ad?','यह विज्ञापन क्यों?')}${CHEV}</summary><p>${L(`It is shown to everyone who opens this page for ${esc(D.cities[city].name)}, not because of who you are. ${v?`Verified means LIVABLE checked this on ${day(v.on)}: ${esc(v.what.join('; '))}. It is not a medical recommendation.`:'LIVABLE has not checked this business.'} Paying never changes an official number or its place.`,`यह ${esc(cityName(city))} का यह पेज खोलने वाले हर व्यक्ति को दिखता है, आपकी पहचान की वजह से नहीं। ${v?`सत्यापित का मतलब: LIVABLE ने ${day(v.on)} को यह जांचा: ${esc((v.what_hi||v.what).join('; '))}। यह इलाज की सलाह नहीं है।`:'LIVABLE ने इस कारोबार की जांच नहीं की है।'} पैसे देने से कोई आधिकारिक नंबर या उसकी जगह नहीं बदलती।`)}</p></details></aside>`}

// The complaint form, for the kinds of problem channels.json knows an office for. Closed until config.js opens it.
const REPORT=['water','water_dirty','sewage','garbage','drainage','roads','streetlight','power','animals','other','municipal'];
const report=n=>CFG.reportOpen&&CFG.reportCities.includes(city)&&REPORT.includes(n.id)?`<section class="ar-report"><div><h3>${L('Not fixed for days?','कई दिन से ठीक नहीं हुआ?')}</h3><p>${L('Report it with one photo. Everyone sees the days it’s open.','एक फ़ोटो के साथ बताएं। सबको दिखेगा कितने दिन हुए।')}</p></div><p><a class="btn" href="${BASE}report?city=${city}&need=${n.id}">${L('Report it','शिकायत करें')}</a></p></section>`:'';

const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// What a neighbour needs: the problem, the number on the card, the zone it is for, where the number was printed, and this answer. Never the ward or colony.
const shareText=(n,P)=>{const who=(P.callFor||'').replace(/[.।]$/,'').replace(P.z?/, [^,]*\d+$/:/$^/,'');return [`${T(n,'name')}, ${cityName(city)}`,
 P.call?L(`Call ${P.call.n} (${who})`,`कॉल करें: ${P.call.n} (${who})`):P.who,
 P.z?`${L('Zone:','ज़ोन:')} ${place||ward?L('likely ','संभावित '):''}${zoneName(P.z.area)}`:P.zoned?L('Zone: not needed for this number','ज़ोन: इस नंबर के लिए ज़रूरी नहीं'):'',
 P.from||P.srcs[0]?`${L('Source:','स्रोत:')} ${(P.from||P.srcs[0]).url}`:'',
 `${L('Next steps:','आगे के कदम:')} https://livable.today/${city==='bhopal'&&window.LIVABLE_SERVICES.pages[n.id]?`${L('','hi/')}guide/${window.LIVABLE_SERVICES.pages[n.id]}`:`${city==='bhopal'?'':`nearme/${city}`}?need=${n.id}`}`].filter(Boolean).join('\n')};
// The slip. One need, one answer, one tap: danger first, then the one number to call, what to say, who it falls to, and what to do after. What proves it is under "How we know".
// A bill enquiry is not a supply outage. We have general office contacts, not payment endpoints.
const waterBill=text=>{
 const words=split(text);
 return words.some(w=>['water','watr','pani','पानी','वाटर'].includes(w))&&words.some(w=>['bil','bils','बिल'].includes(w))
};
function billHelp(C){
 const id={bhopal:'bpl-bmc-helpline',dehradun:'ddn-ujs'}[city];
 const office=C.services.find(s=>s.id===id),phone=office&&fresh(office.phones,office.checked)[0];
 if(!phone)return noMatch(C);
 return slip(`<div class="ar-read"><h2 id="arRead" tabindex="-1">${L('Water bill','पानी का बिल')}</h2></div>
  <div class="ar-do"><p class="ar-for">${esc(T(office,'name'))}</p>${bigCall(phone,'water')}${callNote(phone,office.checked)}</div>
  <section class="ar-say"><h3>${L('Say this','यह कहें')}</h3><p>${L('I have a question about my water bill. Which office should I speak to?','मुझे पानी के बिल के बारे में पूछना है। किस दफ्तर से बात करूं?')}</p></section>
  <p>${L('This is a general contact. LIVABLE has no verified payment link here.','यह सामान्य संपर्क नंबर है। LIVABLE के पास भुगतान का जांचा हुआ लिंक नहीं है।')}</p>
  ${srcLine(office.label,office.checked,[office.src])}`)
}
function answer(n,C,words,also,days,risk){
 if(!risk&&!pick&&n.id==='water'&&waterBill(q))return billHelp(C);
 const P=plan(n,C,words),id=n.id,x=C.next,cov=cover(P,C);
 const web=P.web&&safe(P.web.url)?P.web.url:'',dir=P.place&&P.place.address?`<a class="btn" href="${esc(dirUrl(P.place))}" target="_blank" rel="noopener">${L('Directions','रास्ता देखें')}</a>`:'';
 const opts=P.ents&&P.ents.length>1?`<button type="button" class="btn" data-one="-">${L('Other options','दूसरे विकल्प')}</button>`:'';
 const more=(P.others||[]).map(p=>`<li>${numA(p,` data-need="${id}"`)} <span>${esc(p.label)}</span> ${callNote(p,p.at)}</li>`).join('')+(web&&P.call?`<li><a class="btn" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a> <span>${L('Official website','आधिकारिक वेबसाइट')}</span></li>`:'');
 const dark=P.choose&&P.hosp?nearList(n,P.choose):P.choose?`<h3>${L('Which one is yours?','आपका कौन सा है?')}</h3><div class="ar-opts">${P.choose.map(s=>`<button type="button" class="ar-opt" data-one="${esc(s.id)}">${esc(s.name)}${s.address?`<span>${esc(s.address)}</span>`:''}</button>`).join('')}</div>`
  :`<p class="ar-for">${esc(P.call?cap(P.callFor):P.noCall||P.callFor)}</p>${P.call?bigCall(P.call,id)+callNote(P.call,P.callAt||P.checked):web?`<a class="ar-call" href="${esc(web)}" target="_blank" rel="noopener">${esc(host(web))}</a>`:''}
   ${P.tip?`<p class="ar-note">${esc(P.tip)}</p>`:''}
   ${dir||opts?`<p class="ar-more">${dir}${opts}</p>`:''}
   ${P.facts?`<details class="ar-oth"><summary>${L('Fees','फीस')}${CHEV}</summary><dl class="ar-facts">${P.facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details>`:''}
   ${more?`<details class="ar-oth"><summary>${L('Other numbers','दूसरे नंबर')}${CHEV}</summary><ul class="ar-ph">${more}</ul></details>`:''}`;
 const how=[...(P.how||[]),P.note,cov?covers(P,C)[1]:'',n.safetySrc&&risk?`${L('Safety advice:','सुरक्षा सलाह:')} ${ext(n.safetySrc.url,n.safetySrc.name)}.`:'',
  x&&!P.hosp&&!P.nat&&!(P.desk&&!P.call)?L(`“After a day” is LIVABLE’s suggestion, not a rule. The hours and the ${esc(x.limit)} limit are from the helpline’s own page: ${ext(x.src.url,x.src.name)}, checked ${day(x.checked)}.`,`“एक दिन बाद” LIVABLE का सुझाव है, नियम नहीं। समय और ${esc(x.limit_hi)} की सीमा हेल्पलाइन के अपने पेज से हैं: ${ext(x.src.url,x.src.name)}, जांचा: ${day(x.checked)}।`):'',
  !P.hosp&&!P.nat&&!P.choose&&!(P.desk&&!P.call)?`${L('RTI reply in 30 days:','30 दिन में RTI का जवाब:')} ${ext(RTI_SRC.url,RTI_SRC.name)}.`:''].filter(Boolean);
 return `${risk?`<section class="pn alert ar-risk"><div><h3 aria-level="2">${esc(n.safety?T(n,'safety')[0]:L('Anyone hurt or in danger? Call 112 first.','कोई घायल है या खतरा है? पहले 112 पर कॉल करें।'))}</h3>${n.safety?`<p>${esc(T(n,'safety')[1])}</p>`:''}</div><a class="ar-call" href="tel:112" aria-description="${n.safety?L('Very ill? Call 1 1 2','तबीयत ज़्यादा खराब? 1 1 2'):callTo('112',say)}">${n.safety?L('Very ill? Call 112','तबीयत ज़्यादा खराब? 112'):callTo('112')}</a></section>`:''}
 ${keptCards(id)}
 ${slip(`<div class="ar-read"><h2 id="arRead" tabindex="-1">${pick?'':`<span class="sr">${L('Understood as','हमने समझा')} </span>`}${esc(label(n))}</h2>${days?` <span>${waitedFor(days)}</span>`:''}${also.map(x=>` <button type="button" class="btn" data-g="${x.id}">${L(`Or ${esc(x.name.toLowerCase())}?`,`या ${esc(T(x,'name'))}?`)}</button>`).join('')}</div>${ticks(days)}
  <div class="ar-do" data-need="${id}">${dark}</div>
  ${P.call&&SAYIT[id]?`<section class="ar-say"><h3>${L('Say this','यह कहें')}</h3><p>${L(...SAYIT[id])} ${place&&place.label?L(`My area is ${esc(place.label)}.`,`मेरा इलाका: ${esc(place.label)}।`)+' ':''}${L('Please give me a complaint number.','कृपया शिकायत नंबर दीजिए।')}</p></section>`:''}
  ${cov}
  <section class="ar-who"${P.un?' data-un':''}><h3>${P.desk?L('Who handles it','किसका काम है'):L('Who fixes it','कौन ठीक करेगा')}</h3><p><b>${esc(P.who)}</b></p>${P.whoSub||P.aka?`<p>${esc(P.whoSub||P.aka)}</p>`:''}</section>
  ${P.call?`<section class="ar-work" data-need="${id}" data-n="${esc(tel(P.call))}" data-next="${esc((P.others[0]||!P.hosp&&C.next||{n:''}).n)}"${P.hosp||P.desk?' data-short':''}><h3>${L('What happened?','क्या हुआ?')}</h3><p>${P.hosp||P.desk?`<button type="button" class="btn" data-w="worked">${L('It worked','काम हो गया')}</button><button type="button" class="btn" data-w="failed">${L('Nobody answered','किसी ने नहीं उठाया')}</button>`
   :`<button type="button" class="btn" data-w="worked">${L('I got a complaint number','शिकायत नंबर मिला')}</button><button type="button" class="btn" data-w="failed">${L('Nobody answered','किसी ने नहीं उठाया')}</button>${P.nat?'':`<button type="button" class="btn" data-late>${L('I called before. Still not fixed','पहले कॉल किया था, ठीक नहीं हुआ')}</button>`}`}</p></section>`:''}
  ${P.nat||P.desk&&!P.call?'':after(n,C,P,days)}
  <details class="ar-know"><summary>${lab(P.label)} <span>${L('Checked','जांचा:')} ${day(P.checked)}${due(P.checked)} · <u>${L('How we know','हमें कैसे पता')}</u></span>${CHEV}</summary>
  <p>${L('Source:','स्रोत:')} ${P.srcs.map(s=>ext(s.url,s.name)).join(', ')}</p>${how.map(t=>`<p>${t}</p>`).join('')}</details>
  <p class="ar-more ar-sh"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(shareText(n,P))}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a></p>`)}
 ${id==='power'&&city==='bhopal'?`<p class="ar-more"><a class="btn" href="${BASE}bhopal/power-cuts">${L('Planned power cuts today','आज की तय बिजली कटौती')}</a></p>`:''}
 ${report(n)}
 ${risk||also.some(x=>x.urgent)?'':ad(id)}`}

// ---------- where this phone is, and what is near it. "spot" lives in this page's memory only: never stored, never sent.
let spot=null,finding=false,spotMsg='',mapOpen=false;
const MAPS=()=>Promise.all([script('map-data.js','LIVABLE_MAP'),script('map-places.js','LIVABLE_MAP_PLACES')]); // both are in sw.js's offline list
const position=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lon:p.coords.longitude,acc:Math.round(p.coords.accuracy),at:p.timestamp}),no,{enableHighAccuracy:true,timeout:15000,maximumAge:60000}):no({code:2}));
const km=(a,b)=>{const r=Math.PI/180,h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(h))}; // haversine
// the middle of some wards, from the ward map's own outlines
function middle(wards){const M=window.LIVABLE_MAP,[x0,y0,x1,y1]=M.bounds,ps=wards.map(n=>{const v=M.wards.find(w=>w.n===n).d.match(/-?\d+/g).map(Number),xs=v.filter((_,i)=>i%2===0),ys=v.filter((_,i)=>i%2);return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]});
 const avg=i=>ps.reduce((a,p)=>a+p[i],0)/ps.length;return {lat:y1-avg(1)/M.h*(y1-y0),lon:x0+avg(0)/M.w*(x1-x0)}}
// a hospital's point from OpenStreetMap; without one, the middle of the ward its printed address names, and the page says so
function pointOf(s){if(city!=='bhopal'||!window.LIVABLE_MAP||!window.LIVABLE_MAP_PLACES)return null;
 const p=window.LIVABLE_MAP_PLACES.services.find(x=>x.name===s.name);if(p)return p;
 const at=N.place(s.address.replace(/\d{6}|\bno\.? ?\d+/gi,''),D.cities.bhopal,AREAS.bhopal);return at&&at.wards.length<9?{...middle(at.wards),area:at.label}:null}
const far=s=>{const p=spot&&pointOf(s);return p?{...p,km:km(spot,p)}:null};
// Minutes are a guess and say so: roads 1.3 to 1.6 times the straight line, at 30 down to 15 km an hour. shortcut: no traffic data, use a routing service when there is one.
const five=v=>Math.max(5,Math.round(v/5)*5);
const farText=f=>{const n=f.km<10?f.km.toFixed(1):Math.round(f.km),lo=five(f.km*2.6),hi=Math.max(lo+5,five(f.km*6.4));return L(`${f.area||spot.label?'About ':''}${n} km straight line${f.area?`, to ${f.area}`:''} · guess: ${lo} to ${hi} min by road`,`${f.area||spot.label?'लगभग ':''}${n} किमी सीधी दूरी${f.area?', अस्पताल के इलाके तक':''} · अंदाज़ा: सड़क से ${lo} से ${hi} मिनट`)};
const nearSort=l=>spot?l.map(s=>[s,far(s)]).sort((a,b)=>(a[1]?a[1].km:1e9)-(b[1]?b[1].km:1e9)):l.map(s=>[s,null]);
function nearList(n,l){
 // before a position is known the way to give one comes first; after that the hospitals do
 const danger=n.id==='hospital',C=D.cities[city],away=spot&&city==='bhopal'&&km(spot,{lat:C.centre[0],lon:C.centre[1]})>40;
 const ways=city==='bhopal'?`<div class="ar-from"><button type="button" class="btn iv" data-spot${finding?' disabled':''}>${finding?L('Finding you…','आपको ढूंढ रहे हैं…'):spot&&!spot.label?L('Update my location','लोकेशन फिर से लें'):L('Use my location','मेरी लोकेशन लें')}</button><label for="arFrom">${L('or type your colony or ward','या कॉलोनी या वार्ड लिखें')}</label><input id="arFrom" list="arWl" maxlength="60" autocomplete="off" value="${esc(spot&&spot.label||'')}"></div>`:'';
 return `${danger?`<p class="ar-first">${L('Life at risk? Do not read this list.','जान का खतरा है? यह सूची न पढ़ें।')} <a href="tel:112" aria-description="${callTo('112',say)}">${callTo('112')}</a></p>`:''}<h3>${spot?L('Nearest first','सबसे पास पहले'):L('Government hospitals','सरकारी अस्पताल')}</h3>
  ${spot?'':ways}${city==='bhopal'?`
  <p class="ar-by" role="status">${spotMsg?esc(spotMsg):spot?spot.label?L(`Measured from the middle of ${esc(spot.label)}.`,`${esc(spot.label)} के बीच से नापा गया।`):L(`Your location is good to about ${spot.acc} m. It stays on this phone.`,`आपकी लोकेशन लगभग ${spot.acc} मीटर तक सही है। यह इसी फ़ोन पर रहती है।`):''}${away?' '+L('You seem to be outside Bhopal, and LIVABLE lists only Bhopal’s hospitals here. Call 112.','आप भोपाल से बाहर लगते हैं, और यहाँ सिर्फ भोपाल के अस्पताल हैं। 112 पर कॉल करें।'):''}</p>`:''}
  <ol class="ar-near">${nearSort(l).map(([s,f],i)=>{const p=fresh(s.phones,s.checked)[0];return `<li id="arH${i+1}"><button type="button" class="ar-opt" data-one="${esc(s.id)}"><b>${i+1}. ${esc(s.name)}</b><span>${f?farText(f):esc(s.address)}</span></button><p class="ar-more">${p?`<a class="btn iv" href="tel:${esc(tel(p))}" data-need="${n.id}" aria-label="${callTo(p.n,say)}">${L('Call','कॉल करें')}</a>`:''}<a class="btn" href="${esc(f&&!f.area?`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lon}`:dirUrl(s))}" target="_blank" rel="noopener">${L('Directions','रास्ता देखें')}</a></p></li>`}).join('')}</ol>
  ${spot?ways:''}
  ${city==='bhopal'?`<details class="ar-oth" id="arMapD"${mapOpen?' open':''}><summary>${L('Show on a map','नक्शे पर देखें')}${CHEV}</summary><div id="arMap"></div></details>`:''}
  <p class="ar-by">${L('Government hospitals only. Their pages, as LIVABLE read them, do not say which have a 24-hour emergency ward, so ring or call 112. ','सिर्फ सरकारी अस्पताल। इनके पेजों पर LIVABLE को नहीं मिला कि 24 घंटे इमरजेंसी कहाँ है, इसलिए फ़ोन करें या 112 पर कॉल करें। ')}${city==='bhopal'?L('Points: © OpenStreetMap contributors.','जगहें: © OpenStreetMap.'):''}</p>`}
// Bhopal's ward outlines with the hospitals on them: no map tiles, so nothing is asked of another company and it works offline.
function drawMap(C){MAPS().then(()=>{const e=$('arMap');if(!e)return;const M=window.LIVABLE_MAP,[x0,y0,x1,y1]=M.bounds,xy=p=>[(p.lon-x0)/(x1-x0)*M.w,(y1-p.lat)/(y1-y0)*M.h],l=nearSort(cityList(C).filter(s=>s.cat==='hospital')),inside=([x,y])=>x>=0&&y>=0&&x<=M.w&&y<=M.h;
 const dot=(p,cls,t)=>{const [x,y]=xy(p);return `<g class="${cls}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><circle r="30"/>${t?`<text text-anchor="middle" dy="12">${t}</text>`:''}</g>`};
 e.innerHTML=`<svg class="ar-svg" viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="${L('Bhopal’s wards with the numbered hospitals above','भोपाल के वार्ड और ऊपर लिखे अस्पताल')}">${M.wards.map(w=>`<path d="${w.d}"/>`).join('')}${spot&&inside(xy(spot))?dot(spot,'me',''):''}${l.map(([s],i)=>{const p=pointOf(s);return p&&!p.area&&inside(xy(p))?`<a href="#arH${i+1}">${dot(p,'h',i+1)}</a>`:''}).join('')}</svg>
 <p class="ar-by">${spot?L('The plain dot is you. ','बिना नंबर वाला बिंदु आप हैं। '):''}${L('Ward outlines are approximate:','वार्ड की सीमाएं लगभग हैं:')} DataMeet, CC BY-SA 2.5 IN.</p>`}).catch(()=>{const e=$('arMap');if(e)e.textContent=L('The map could not load.','नक्शा नहीं खुल सका।')})}
const noSpot=e=>e&&e.code===1?L('Location is off. Type your colony or ward.','लोकेशन बंद है। कॉलोनी या वार्ड लिखें।'):L('Could not find you. Type your colony or ward.','आपकी जगह नहीं मिली। कॉलोनी या वार्ड लिखें।');
function locate(){if(finding)return;finding=true;spotMsg='';results();
 Promise.all([position(),MAPS()]).then(([p])=>{spot=p},e=>{spotMsg=noSpot(e)}).then(()=>{finding=false;results()})}
function from(t){const v=t.value.trim(),at=v&&N.place(v,D.cities[city],AREAS[city]);
 if(!at||at.wards.length>8){spotMsg=v?L('Not found, or too wide. Try a ward number.','नहीं मिला, या इलाका बहुत बड़ा है। वार्ड नंबर लिखें।'):'';results();return}
 MAPS().then(()=>{spot={...middle(at.wards),label:at.label||`${L('Ward','वार्ड')} ${at.wards[0]}`};spotMsg='';results()},()=>{spotMsg=L('The map could not load.','नक्शा नहीं खुल सका।');results()})}
function nearest(){pick='hospital';one='';all=mine=false;q='';$('nmQ').value='';enter();show();if(city==='bhopal')locate();else results()}
// One message with where the phone is now. The person sends it themselves; LIVABLE does not see it, and it does not follow them.
function whereAmI(){all='loc';mine=false;pick='';q='';$('nmQ').value='';enter();spotMsg='';finding=true;results();show();
 position().then(p=>{spot=p},e=>{spotMsg=noSpot(e)}).then(()=>{finding=false;results()})}
function wherePage(){
 const ok=spot&&!spot.label&&!finding,at=ok?`${spot.lat.toFixed(5)}, ${spot.lon.toFixed(5)}`:'',time=ok?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',day:'numeric',month:'short'}).format(spot.at):'';
 const text=ok?L(`I need help. I am here: https://maps.google.com/?q=${at.replace(' ','')} (within about ${spot.acc} m, ${time}). Emergency number: 112`,`मुझे मदद चाहिए। मैं यहाँ हूँ: https://maps.google.com/?q=${at.replace(' ','')} (लगभग ${spot.acc} मीटर तक, ${time})। इमरजेंसी नंबर: 112`):'',url=encodeURIComponent(text);
 return `<section class="pn alert ar-sos"><h2 id="arRead" tabindex="-1">${L('Send where I am','मेरी जगह भेजें')}</h2>
  ${finding?`<p role="status">${L('Finding you…','आपको ढूंढ रहे हैं…')}</p>`:ok?`<p class="ar-more"><a class="ar-call" href="https://wa.me/?text=${url}" target="_blank" rel="noopener">WhatsApp</a><a class="ar-call" href="sms:?&body=${url}">SMS</a></p><p>${L('On the phone with 112? Read this out:','112 से बात कर रहे हैं? यह पढ़कर बताएं:')}</p><div><b class="ar-at">${at}</b> <button type="button" class="btn" data-copy>${L('Copy','कॉपी करें')}</button></div><p>${L(`Good to about ${spot.acc} m. Say the nearest landmark too.`,`लगभग ${spot.acc} मीटर तक सही। पास की कोई पहचान भी बताएं।`)}</p>`
  :`<p role="status">${L('This phone did not give its location. Tell 112 the nearest landmark, shop or crossing.','फ़ोन ने लोकेशन नहीं दी। 112 को पास की पहचान, दुकान या चौराहा बताएं।')}</p><button type="button" class="btn" data-where>${L('Try again','फिर कोशिश करें')}</button>`}
  <a class="ar-call" href="tel:112" aria-description="${callTo('112',say)}">${callTo('112')}</a><p class="ar-by">${L('One message, for where you are now. It does not follow you, and LIVABLE does not receive it.','एक संदेश, अभी की जगह का। यह आपका पीछा नहीं करता, और LIVABLE को नहीं मिलता।')}</p></section>`}
// the city's own helpline of a kind, from its official list
const lineOf=(C,re)=>(C.services.find(s=>s.cat==='emergency')||{phones:[]}).phones.filter(p=>re.test(p.label));
// the emergency numbers: always on the first screen, four of the same shape, and never sold. The first screen opens with 112; beside an answer, where the header's 112 is enough, the women's helpline has its place.
const sosBar=C=>`<nav class="ar-bar" aria-label="${L('Emergency','इमरजेंसी')}">${([[0,L('Emergency','इमरजेंसी')],[/police/i,L('Police','पुलिस')],[/fire/i,L('Fire','आग')],[/ambulance/i,L('Ambulance','एम्बुलेंस')]]).map(([re,s])=>[re?lineOf(C,re)[0]:{n:'112'},s]).filter(([p])=>p).map(([p,s])=>`<a href="tel:${esc(tel(p))}" aria-description="${callTo(p.n,say)}"><b>${esc(num(p.n))}</b><span>${s}</span></a>`).join('')}</nav>`;

// ---------- new to the city: the few numbers and places to know first. Every line is from the same lists as the rest of the page.
function newPage(C){
 const z=area&&C.services.find(s=>s.area===area),zp=z&&z.phones.find(p=>/zonal officer/i.test(p.label)),pw=C.services.find(s=>s.cat==='electricity'),li=(h,b)=>`<li><h3>${h}</h3>${b}</li>`;
 return `<h2 id="arRead" tabindex="-1">${L(`New to ${esc(C.name)}?`,`${esc(cityName(city))} में नए हैं?`)}</h2><section class="pn dkp"><ol class="ar-five">
  ${li(L('Police','पुलिस'),`<p>${numA({n:'112'})} ${lineOf(C,/police/i).map(p=>numA(p)).join(' ')}</p><p class="ar-by">${L('LIVABLE has no official list of police stations yet, so it cannot name yours.','LIVABLE के पास थानों की आधिकारिक सूची अभी नहीं है, इसलिए आपका थाना नहीं बता सकता।')}</p>`)}
  ${pw?li(L('Power cut','बिजली गई'),`<p>${numA(pw.phones[0])}</p><p class="ar-by">${ext(pw.src.url,pw.src.name)}, ${day(pw.checked)}</p>`):''}
  ${li(L('Your zone office','आपका ज़ोन दफ्तर'),zp?`<p>${numA(zp)} ${place||ward?L('Likely ','संभावित '):''}${esc(zoneName(area))}</p><p class="ar-by">${ext(z.src.url,z.src.name)}, ${day(z.checked)}</p>`:`${place?`<p>${esc(cross(place))}.</p>${pickWard(C)}`:''}${wardBox('arW')}`)}
  ${li(L('Government hospitals','सरकारी अस्पताल'),`<p><button type="button" class="btn" data-near>${L('Nearest to me','मेरे सबसे पास')}</button></p>`)}
  ${li(L('Railway stations','रेलवे स्टेशन'),`<p class="ar-more">${[['Bhopal Junction',23.26648,77.41308],['Rani Kamlapati',23.22088,77.43937]].map(([s,a,o])=>`<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${a},${o}" target="_blank" rel="noopener">${esc(s)}</a>`).join('')}</p><p class="ar-by">${L('Points: © OpenStreetMap contributors.','जगहें: © OpenStreetMap.')}</p>`)}
 </ol></section>`}

// ---------- today, only when it matters: a planned power cut in the news, or air in India's Poor band or worse. Silent otherwise, and silent offline.
async function live(C){
 if(city!=='bhopal'||!CFG.supabaseUrl||!CFG.supabaseAnonKey)return;
 const ask=(f,o)=>{const u=new URL(CFG.readUrl+'/rest/v1/rpc/'+f);for(const k in o)u.searchParams.set(k,o[k]);return fetch(u,{headers:{apikey:CFG.supabaseAnonKey},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():[])};
 const [cut,air]=await Promise.all([
  Promise.all([script('power-cuts.js','cutDay'),ask('search_documents',{q:'"power cut"',city:'Bhopal',date_from:new Date(Date.now()-3*864e5).toISOString().slice(0,10),lim:20})]).then(([d,rows])=>rows.find(r=>d(r.title,r.published_at)===today())).catch(()=>null),
  ask('latest_air_quality',{city:'Bhopal'}).then(rows=>rows.filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&Date.now()-Date.parse(r.measured_at)<4*36e5).sort((a,b)=>b.value-a.value)[0]).catch(()=>null)]);
 const e=$('arLive');if(!e||city!=='bhopal')return;
 const w=wardRow(C),mine=cut&&w&&areaWords(w).length&&names(cut.title,areaWords(w));
 e.innerHTML=(cut?`<p><b>${mine?L('Power cut listed for your area today.','आज आपके इलाके में बिजली कटौती की सूचना है।'):L('Planned power cuts today.','आज तय बिजली कटौती है।')}</b> <a href="${BASE}bhopal/power-cuts">${L('See the areas','इलाके देखें')}</a> <small>${esc(cut.publisher)}, ${nice(cut.published_at)}</small></p>`:'')
  +(air&&air.value>90?`<p><b>${L(`Air is ${air.value>250?'Severe':air.value>120?'Very poor':'Poor'}: PM2.5 ${Math.round(air.value)}.`,`हवा ${air.value>250?'गंभीर':air.value>120?'बहुत खराब':'खराब'} है: PM2.5 ${Math.round(air.value)}.`)}</b> ${L('Trouble breathing?','सांस लेने में तकलीफ?')} ${lineOf(C,/ambulance/i).map(p=>`<a href="tel:${esc(tel(p))}" aria-description="${callTo(p.n,say)}">${callTo(p.n)}</a>`).join('')} <small>${esc(air.station_name)}, ${new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}).format(new Date(air.measured_at))}. ${L('One reading, so the band is rough.','एक रीडिंग है, इसलिए यह मोटा अंदाज़ा है।')}</small></p>`:'')}

// ---------- my area: who answers for it, what the news says about it, what the city still owes. Only for a city with a ward list.
const load={};
const script=(f,k)=>load[f]||(load[f]=new Promise((ok,no)=>{if(window[k])return ok(window[k]);const s=document.createElement('script');s.src=BASE+f;s.onload=()=>ok(window[k]);s.onerror=()=>{delete load[f];s.remove();no(new Error(f))};document.head.append(s)}));
// a page carries its own city's numbers; another city's are fetched when asked for
const CITY={bhopal:'nearme-data/bhopal.js',dehradun:'nearme-data/dehradun.js',delhi:'nearme-data/delhi.js',mumbai:'nearme-data/mumbai.js',bengaluru:'nearme-data/bengaluru.js',lucknow:'nearme-data/lucknow.js'}; // build_site_pages.py marks these addresses
const withCity=c=>D.cities[c].services?Promise.resolve():script(CITY[c]);
const wardRow=C=>ward&&C.wards?C.wards.list.find(x=>x[0]===+ward):null;
const wardName=w=>w[2].split(' · ')[0];
const areaTitle=C=>{const w=wardRow(C);return place&&place.label?place.label:w?`${L('Ward','वार्ड')} ${w[0]}, ${wardName(w)}`:zoneName(area)};
const areaWords=w=>w&&w[3]?[...w[2].split(' · '),...w[3].split('|')].map(s=>s.trim()).filter(Boolean):[];
// "Kolar dam" is the city's reservoir, not the ward. Read after split(), which drops the nasal mark of बांध.
const NOT_AREA=/\b(?:dam|river|reservoir)\b|डैम|बाध|नदी/i;
const names=(t,ws)=>{const k=' '+split(t).join(' ')+' ';return ws.some(w=>{const i=k.indexOf(' '+split(w).join(' ')+' ');return i>=0&&!NOT_AREA.test(k.slice(i,i+split(w).join(' ').length+9))})};
const LOAD=()=>`<p class="state ld" aria-label="${L('Loading','खुल रहा है')}"></p>`;
function areaPage(C){
 const w=wardRow(C),z=C.services.find(s=>s.area===area);
 return `<h2 id="arRead" tabindex="-1">${esc(areaTitle(C))}</h2>
 <div class="ar-grid">
  <section class="pn dkp ar-half">${tag(L('Your councillor','आपके पार्षद'))}<div id="arCo">${w?LOAD():pickWard(C)||`<p>${L('Pick your ward, not only your zone, to see your councillor.','पार्षद देखने के लिए ज़ोन नहीं, अपना वार्ड चुनें।')}</p>`}</div></section>
  <section class="pn dkp ar-half">${tag(`${w||place?L('Likely ','संभावित '):''}${zoneName(area)}`)}<ul class="ar-ph">${fresh(z.phones,z.checked).map(p=>`<li><a class="btn" href="tel:${esc(tel(p))}" data-need="area">${L('Call','कॉल')}</a> <span>${esc(phLabel(p))}</span> ${callNote(p)}</li>`).join('')}</ul>
   <details class="ar-why"><summary>${L('How we know','हमें कैसे पता')}${CHEV}</summary><p>${lab(z.label)} ${ext(z.src.url,z.src.name)}, ${L('checked','जांचा:')} ${day(z.checked)}${due(z.checked)}.${w||place?' '+whyArea(C):''}</p></details></section>
  <section class="pn dkp ar-wide">${tag(L('In the news, last 30 days','पिछले 30 दिन की खबरें'))}<div id="arNews" aria-live="polite">${LOAD()}</div></section>
  <section class="pn dkp ar-wide">${tag(L('Your city’s money and promises','शहर का पैसा और वादे'))}<div id="arOwe">${LOAD()}</div></section>
 </div>
 ${ad('area')}
 <p class="ar-src"><span>${L('Not here yet: money spent ward by ward, and your MLA. LIVABLE has no official list that matches wards to either.','अभी नहीं है: हर वार्ड का खर्च और आपके विधायक। LIVABLE के पास इन्हें वार्ड से जोड़ने वाली आधिकारिक सूची नहीं है।')}</span></p>`}
const nice=v=>day(String(v||'').slice(0,10));
async function fillArea(C){
 const w=wardRow(C),at=city+area+ward,still=()=>mine&&at===city+area+ward,put=(id,h)=>{const e=$(id);if(still()&&e)e.innerHTML=h};
 const fail=`<p>${L('Could not load this just now.','यह अभी नहीं खुल सका।')}</p>`;
 if(w)script('representatives-data.js','LIVABLE_REPS').then(R=>{const W=R.cities[city].local.wards,c=W.list[w[0]-1];
  put('arCo',`<h3>${esc(c[0])}</h3><p lang="hi">${esc(c[1])}</p><p>${L(`Councillor for ward ${w[0]}${place?', likely yours':''}.`,`वार्ड ${w[0]} के पार्षद${place?', संभवतः आपके':''}।`)} <a href="${esc(safe(W.url))}" target="_blank" rel="noopener">${L('Contact number on BMC’s list','BMC की सूची में नंबर')}</a></p><details class="ar-why"><summary>${L('How we know','हमें कैसे पता')}${CHEV}</summary><p>${lab('officially_reported')} ${L(`BMC’s councillor list, checked ${day(R.checked)}. The list shows no date.`,`BMC की पार्षद सूची, जांचा: ${day(R.checked)}। सूची पर कोई तारीख नहीं है।`)}</p></details>`)}).catch(()=>put('arCo',fail));
 script('reel-cards.js','LIVABLE_REEL_CARDS').then(R=>{const cs=R.filter(c=>c.kind==='record'&&c.city===city);
  put('arOwe',cs.length?`<ul class="ar-news">${cs.map(c=>`<li><b>${esc(c.title)}</b>${c.next?`<p>${L('Whose move:','अब किसकी बारी:')} ${esc(c.next.who)}. ${esc(c.next.what)}.</p>`:''}<p class="ar-by">${lab(c.label)} ${c.sources.map(s=>`${ext(s.url,s.name)}, ${day(s.published)}`).join('; ')}. ${L('Checked','जांचा:')} ${day(c.checked)}</p></li>`).join('')}</ul>`:`<p>${L('Nothing recorded yet.','अभी कुछ दर्ज नहीं है।')}</p>`)}).catch(()=>put('arOwe',fail));
 const ws=areaWords(w);
 if(!ws.length)return put('arNews',`<p>${w?L('This ward is named after a person or a temple, not a place, so headlines about it cannot be told apart yet.','इस वार्ड का नाम किसी व्यक्ति या मंदिर पर है, इसलिए इसकी खबरें अभी अलग नहीं की जा सकतीं।'):L('Pick your ward to see headlines that name it.','खबरें देखने के लिए अपना वार्ड चुनें।')}</p>`);
 try{
  if(!CFG.supabaseUrl||!CFG.supabaseAnonKey)throw new Error('no database');
  const u=new URL(CFG.readUrl+'/rest/v1/rpc/search_documents');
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
  ${rows.map(p=>`<a class="ar-big" href="tel:${esc(tel(p))}" aria-description="${callTo(p.n,say)}, ${esc(phLabel(p))}"><b>${esc(num(p.n))}</b><span>${esc(phLabel(p))}</span></a>${callNote(p)}`).join('')}
  ${n.line&&!own.length?`<p>${L(`LIVABLE has not found a separate ${esc(n.line.toLowerCase())} number for ${esc(C.name)} on an official page.`,`LIVABLE को ${esc(cityName(city))} में इसका अलग नंबर किसी आधिकारिक पेज पर नहीं मिला।`)}</p>`:''}
  ${n.id==='ambulance'?`<button type="button" class="btn" data-near>${L('Nearest government hospital','सबसे पास का सरकारी अस्पताल')}</button>`:''}
  <button type="button" class="btn" data-where>${L('Send where I am','मेरी जगह भेजें')}</button>
  <p class="ar-src"><span>${esc(labName(n112.label))}. ${L('Checked','जांचा:')} ${day(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}${due(own.length?[n112.checked,em.checked].sort()[0]:n112.checked)}.</span><span>${L('Source:','स्रोत:')} ${[n112.src,...(own.length?[em.src]:[])].map(x=>ext(x.url,x.name)).join(', ')}</span></p></section>`}

// ---------- offices looked up by name, number or place: "AIIMS", "155304", "zone 5"
const squash=t=>split(t).join('');
const nameHit=(s,w,n)=>/^\d+$/.test(w)?w.length>2&&s.phones.some(p=>{const d=tel(p).replace(/\D/g,'');return d===w||w.length>5&&d.includes(w)})
 :w.length>2&&split(s.name).some(t=>t.startsWith(w))||(w.length>2||n)&&[squash(s.name),squash(host(s.web).replace(/\..*$/,''))].some(t=>t.startsWith(w))||w.length>2&&host(s.web).split('.').includes(w);
const CITYWORDS={bhopal:'bhopal भोपाल',dehradun:'dehradun देहरादून',delhi:'delhi dilli दिल्ली',mumbai:'mumbai bombay मुंबई',bengaluru:'bengaluru bangalore बेंगलुरु',lucknow:'lucknow लखनऊ'};
// A named city or a supported PIN is a suggestion, never permission to give another city's office.
const cityIn=ws=>CITIES.find(c=>split(CITYWORDS[c]||D.cities[c].name).some(w=>ws.includes(w)));
const queryPin=words=>words.map(w=>w.replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406))).find(w=>/^\d{6}$/.test(w)&&pinCity(w));
const switchPrompt=to=>`<section class="ar-read"><h2 id="arRead" tabindex="-1" data-un>${L('Which city do you need?','किस शहर की मदद चाहिए?')}</h2>
 <p><button type="button" class="btn iv" data-city="${to}">${L(`Show this for ${esc(D.cities[to].name)}`,`${esc(cityName(to))} के लिए दिखाएं`)}</button></p>
 <p><button type="button" class="btn" data-here>${L(`Stay in ${esc(D.cities[city].name)}`,`${esc(cityName(city))} में रहें`)}</button></p></section>`;
const areaIn=(t,C)=>{const z=/\b(?:zone|ज़ोन|जोन)\s*(?:no\.?\s*)?(\d{1,2})\b/i.exec(t),ws=split(t),as=[...new Set(C.services.map(s=>s.area).filter(Boolean))];
 return as.find(a=>z?a.toLowerCase()==='zone '+(+z[1]):!/^zone\b/i.test(a)&&ws.includes(split(a)[0]))||''};
function lookup(C){
 const a=areaIn(q,C),at=/^\D*$|ward|वार्ड|\d{6}/i.test(q)?N.place(q,C,AREAS[city]):null,drop=a?split(a):[],raw=split(q),c=cityIn(raw)||pinCity(queryPin(raw)),cw=c?split(CITYWORDS[c]||D.cities[c].name):[];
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
const TILES=['water','power','garbage','sewage','roads','streetlight','water_dirty','animals','hospital','drainage','power_bill','tax'],REST=['other','police','women','blood','medicine','passport','food','licence'];
// a problem in a resident's own words. English is "say" in bhopal/services.json; the search still reads paani, bijli and kachra
const SAY_HI={water:'पानी नहीं आया',garbage:'कचरा नहीं उठा',power:'बिजली चली गई',sewage:'नाली जाम',hospital:'अस्पताल चाहिए',roads:'सड़क टूटी है',streetlight:'स्ट्रीट लाइट बंद',water_dirty:'नल का गंदा पानी',drainage:'पानी भर गया',power_bill:'बिजली का गलत बिल'},label=n=>L(n.say||n.name,SAY_HI[n.id]||n.name_hi);
// a need with a guide (guide/<slug>) is a link, so search engines and "open in new tab" find it; a plain tap still answers here
const needEl=(id,cls,html)=>(D.cities[city].guides||[]).some(g=>g.id===id)&&window.LIVABLE_SERVICES.pages[id]?`<a class="${cls}" href="${BASE}${L('','hi/')}guide/${window.LIVABLE_SERVICES.pages[id]}" data-g="${id}">${html}</a>`:`<button type="button" class="${cls}" data-g="${id}">${html}</button>`;
const tile=id=>`<li>${needEl(id,'ar-t',`${icon(DRAW[id])}<b>${esc(label(byId(id)))}</b>`)}</li>`;
const tiles=()=>`<ul class="ar-tiles">${TILES.map(tile).join('')}</ul>
 <p class="ar-rest"><span>${L('Something else:','कुछ और:')}</span> ${REST.map(id=>needEl(id,'ar-l',esc(label(byId(id))))).join(' ')}</p>`;
// the first screen: the six asked most, water and power larger; the other fourteen wait behind one button
const UP=icon('<path d="M6 14L14 6M7.500 6H14v6.500"/>'),TOP=['water','power'],SIX=[...TOP,'garbage','sewage','hospital','roads'],FOLD=['water_dirty','power_bill','drainage','streetlight','animals','other','food','licence','tax','police','women','blood','medicine','passport'];
// Contours of water and a current. Decorative only; the text stays visible at all sizes.
const lines=id=>`<svg class="ar-lines" aria-hidden="true" viewBox="0 0 200 120" fill="none" stroke="currentColor">${Array.from({length:12},(_,i)=>`<path transform="translate(0 ${i*6})" d="${id==='water'?'M0 63C47 63 48 14 96 29S153 60 210 7':'M0 56H60L98 17L86 50L141 -4L124 34L201 -22'}"/>`).join('')}</svg>`;
const topTile=id=>`<li>${needEl(id,'ar-t top',`${lines(id)}<span>${icon(DRAW[id])}${UP}</span><b>${esc(label(byId(id)))}</b>`)}</li>`;
const six=()=>`<ul class="ar-tiles">${SIX.map(id=>TOP.includes(id)?topTile(id):tile(id)).join('')}</ul>
 <details class="ar-morep"><summary class="btn ar-dd"><span>${L('More problems','और समस्याएं')}</span>${CHEV}</summary><ul class="ar-tiles">${FOLD.map(tile).join('')}</ul></details>`;
const contactLink=()=>['bhopal','dehradun'].includes(city)?`<a class="ar-book" href="/${L('','hi/')}${city}/contacts">${icon(DRAW.list)}<b>${esc(cityName(city))} · ${L('City contacts','ज़रूरी नंबर')}</b>${UP}</a>`:'';
const links=C=>`<ul class="ar-links">${city==='bhopal'?`<li><a href="${BASE}${L('','hi/')}bhopal/power-cuts">${icon(DRAW.power)}${L('Power cuts today','आज की बिजली कटौती')}</a></li>`:''}<li><button type="button" data-where>${icon(DRAW.pin)}${L('Share my location','मेरी जगह भेजें')}</button></li>${C.wards?`<li><button type="button" data-new>${icon(DRAW.hand)}${L(`New to ${esc(C.name)}?`,`${esc(cityName(city))} में नए हैं?`)}</button></li>`:''}<li><button type="button" id="arAll">${icon(DRAW.list)}${L('All numbers','सभी नंबर')}</button></li></ul>`;
// the first screen's own-area panel: asks once, then opens in one tap
const areaPanel=C=>!C.wards?'':area||place?`<section class="ar-mine"><div>${tag(L('Your area','आपका इलाका'))}<h3 aria-level="2">${esc(areaTitle(C))}</h3>${area?'':`<p>${esc(cross(place))}.</p>${pickWard(C)}`}</div><p class="ar-more">${area?`<button type="button" class="btn iv" id="arMine">${L('What’s near me','मेरे आसपास')}</button>`:''}<button type="button" class="btn" id="arForget">${L('Change area','इलाका बदलें')}</button></p></section>`
 :`<section class="ar-mine"><div><h3 aria-level="2">${L('Your area','आपका इलाका')}</h3><p>${L('Councillor, zone office, local news','पार्षद, ज़ोन दफ्तर, इलाके की खबरें')}</p></div><div class="ar-ask1">${wardBox('arW0')}</div></section>`;
// iPhones never offer an install, so the page says how
const IOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)&&!navigator.standalone?L('To keep LIVABLE on your phone: tap Share, then Add to Home Screen.','LIVABLE को फ़ोन पर रखने के लिए: Share दबाएं, फिर Add to Home Screen।'):'';
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
// the area this phone remembers. A colony or PIN is kept as typed and worked out again, so a corrected list corrects it.
function recall(){const C=D.cities[city];place=N.place(keep.get('livable-place-'+city),C,AREAS[city]);
 area=place?place.zone:keep.get('livable-zone-'+city);if(!C.services.some(s=>s.area===area))area='';
 ward=place?place.wards.length===1?String(place.wards[0]):'':area?keep.get('livable-ward-'+city):''}
// the city in the heading is the city menu: the phone's own list, laid over the name and its arrow
const cityMenu=()=>`<span class="ar-city"><span aria-hidden="true">${esc(cityName(city))}${CHEV}</span><select id="nmCity" aria-label="${L('City','शहर')}">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${esc(cityName(c))}${c==='bhopal'?'':' (Beta)'}</option>`).join('')}</select></span>`;
let rate=null;
const sayRate=()=>{const e=$('arRate');if(!rate||!e)return;e.lang=L('en','hi');e.hidden=false;
 e.innerHTML=`${L(`In the last 28 days this page answered ${+rate.answered} of ${+rate.searches} searches in Bhopal.`,`पिछले 28 दिनों में इस पेज ने भोपाल की ${+rate.searches} में से ${+rate.answered} खोजों का जवाब दिया।`)} <a href="${BASE}methodology#rate">${L('How this is counted','यह कैसे गिना जाता है')}</a>`};
function render(){
 const C=D.cities[city];
 const at=document.querySelector('.nav [aria-current]');if(at)at.href=city==='bhopal'?L('/','/hi/'):BASE+'nearme/'+city;
 document.documentElement.lang=L('en','hi');
 if(window.LIVABLE_SAY)LIVABLE_SAY(hi);
 // A language change in place must update destinations as well as their labels.
 for(const a of document.querySelectorAll('.mn a,.map a,.menu-link')){
  const path=a.pathname.replace(/^\/hi\//,'/');
  if(['/everything','/guide','/bhopal/power-cuts','/bhopal/zones','/bhopal/councillors'].includes(path))a.href=(hi?'/hi':'')+path;
  if(path==='/track')a.href=path+(hi?'?hi=1':'')
 }
 document.documentElement.classList.toggle('doon',city==='dehradun');
 const fix=document.querySelector('.nav .ic-fx');
 if(fix&&fix.closest){
  const params=new URLSearchParams();
  if(['bhopal','dehradun'].includes(city))params.set('city',city);
  if(hi)params.set('hi','1');
  fix.closest('a').href='/report'+(params.toString()?'?'+params:'')
 }
 const know=document.querySelector('.nav .ic-kc');
 if(know&&know.closest){
  const a=know.closest('a');
  const view=new URLSearchParams();
  if(city!=='bhopal')view.set('city',city);
  if(hi)view.set('hi','1');
  a.href='/city'+(view.toString()?'?'+view:'');
  a.querySelector('small').textContent=city==='bhopal'?L('Air, public money, news','हवा, सरकारी पैसा, खबरें'):L('Air, numbers, news','हवा, आँकड़े, खबरें')
 }
 document.documentElement.classList.toggle('lake',city==='bhopal'); // the painting is Bhopal's lake
 document.documentElement.classList.toggle('lg',lg);recall();one='';typed=false;box.lang=$('nmTitle').lang=L('en','hi');
 const s0=$('nmSos0');if(s0)s0.remove(); // the static 112 line, shown while loading
 if(HOME)document.title=L('Who to call in Bhopal for water, garbage, power and roads · LIVABLE','भोपाल में किसे कॉल करें: पानी, कचरा, बिजली, सड़क · LIVABLE');else document.title=`${C.name} helpline numbers: who to call · LIVABLE`;
 main.classList.remove('doc');
 box.innerHTML=`<div class="ar-ask">
  <div class="ar-row"><button type="button" class="btn ar-back" id="nmBack">${BACK}${L('Back','वापस')}</button><button type="button" class="btn" id="arLang" hidden>${L('हिंदी','English')}</button><button type="button" class="btn" id="arLg" aria-pressed="${lg}" aria-label="${L('A+ Large text','अ+ बड़े अक्षर')}">${L('A+','अ+')}</button></div>
  <div class="ar-q">${icon('<circle cx="9" cy="9" r="5.500"/><path d="M13.200 13.200L17 17"/>')}<label class="sr" for="nmQ">${L('What’s wrong?','क्या समस्या है?')}</label><input id="nmQ" type="search" placeholder="${L('Try “no water” or “power cut”','जैसे “पानी नहीं आया”')}" autocomplete="off" enterkeyhint="search" maxlength="80" value="${esc(q)}">${Speech?`<button type="button" id="arMic" aria-label="${L('Speak instead of typing','लिखने की जगह बोलें')}" aria-pressed="false">${icon('<rect x="7.500" y="2.500" width="5" height="9" rx="2.500"/><path d="M4.500 9.500a5.500 5.500 0 0 0 11 0M10 15v2.500"/>')}</button>`:''}</div>
  <p class="ar-msg" id="arMsg" aria-live="polite"></p>
  <div id="arBar">${sosBar(C)}</div></div>
 <div class="ar-home">
  <div id="arLive" class="ar-live"></div>
  <div id="arSaved">${keptCards()}</div>
  <div id="arTiles">${six()}</div>
 </div>
 <div class="ar-idle">
  ${contactLink()}
  ${links(C)}
  <div id="arArea0">${areaPanel(C)}</div>
  ${ad('home')}
 </div>
 ${C.wards?`<datalist id="arWl">${C.wards.list.map(x=>`<option value="${x[0]} · ${esc(x[2])}">`).join('')}${((AREAS[city]||{}).colonies||{list:[]}).list.map(c=>`<option value="${esc(c[0])}">`).join('')}</datalist>`:''}
 <div id="nmRes" class="ar-res"></div>
 <p class="ar-foot"><button type="button" class="linkb" id="arInstall"${install?'':' hidden'}>${L('Add to home screen','होम स्क्रीन पर रखें')}</button>${IOS()?`<span>${IOS()}</span>`:''}<span class="ar-inf">${LIVABLE_INFO('list',L('How this list is made','यह सूची कैसे बनी'),`<span class="p">${L('Copied by hand from official pages. No one can buy a place among the official numbers.','आधिकारिक पेजों से हाथ से लिखा गया। आधिकारिक नंबरों में कोई पैसे देकर जगह नहीं ले सकता।')}</span><a href="${BASE}methodology#around">${L('How this works','यह कैसे काम करता है')}</a>`,hi)}</span></p>`;
 sayRate();results();live(C)}
// Nothing matched: say so, and give a next step. "Not the corporation's job" is said only of papers another office issues by law.
const DANGER=()=>`${L('In danger?','खतरा है?')} <a href="tel:112" aria-description="${callTo('112',say)}">${callTo('112')}</a>${L('.','।')}`;
function noMatch(C){const out=notCity(q),x=C.next;
 return `<h2 id="arRead" tabindex="-1">${out?L('That isn’t handled by the city corporation','यह काम नगर निगम का नहीं है'):L('LIVABLE couldn’t match that','LIVABLE यह समझ नहीं पाया')}</h2>
 <p>${out?L('LIVABLE doesn’t cover this yet.','LIVABLE में यह अभी नहीं है।'):L('It may be something LIVABLE doesn’t cover yet. Try one word, like water, garbage or power.','हो सकता है यह LIVABLE में अभी न हो। एक शब्द लिखें, जैसे पानी, कचरा या बिजली।')} ${DANGER()}</p>
 ${x&&!out?`<p>${L(`A complaint about a state government service? ${esc(x.name)}:`,'राज्य सरकार की किसी सेवा की शिकायत है? सीएम हेल्पलाइन:')} <a class="btn" href="tel:${esc(tel(x))}" aria-description="${callTo(x.n,say)}">${callTo(x.n)}</a> ${L(`Open ${esc(x.hours)}.`,`${esc(x.hours_hi)}।`)} ${L('Source:','स्रोत:')} ${ext(x.src.url,x.src.name)}, ${L('checked','जांचा:')} ${day(x.checked)}${due(x.checked)}.</p>`:''}${tiles()}`}
let drawn='',titled='',about='',solved=false; // solved: the search on screen ended in an official contact.
function results(){
 const C=D.cities[city],r=pick?{need:byId(pick),also:[],rest:[],hits:[]}:q.length>2?lookup(C):null,n=r&&r.need,on=!!r||all||mine;
 // a zone, ward, colony or PIN typed with the problem is used for this answer and not remembered.
 // An area picked while those words are on screen is the newer answer, so it wins until the words change.
 if(r&&!r.other&&!pick&&q!==pickedFor&&(r.area||r.at)){place=r.area||!r.at.label?null:r.at;area=r.area||r.at.zone;ward=!r.area&&r.at.wards.length===1?String(r.at.wards[0]):'';typed=true}else if(typed){typed=false;recall()}
 main.classList.toggle('ar-on',!!on);main.classList.toggle('ar-full',!!(all||mine));main.classList.toggle('ar-pick',!!pick);
 main.classList.toggle('ar-answer',!!r&&!all&&!mine);
 const own=!!OWN&&pick===OWN;main.classList.toggle('ar-own',own);const title=own?esc(L(`${C.guides.find(g=>g.id===OWN).title} in ${C.name}`,`${byId(OWN).name_hi}, ${cityName(city)}`)):!all&&!mine?L(`Who to call in ${cityMenu()}`,`${cityMenu()} में किसे कॉल करें`):`${L('What do you need?','क्या मदद चाहिए?')}<span class="ar-wh">${L(`Who to call in ${cityMenu()}`,`${cityMenu()} में किसे कॉल करें`)}${C.wards?` <button type="button" class="linkb" id="arWhere">${area||place?esc(areaTitle(C)):L('Add your area','अपना इलाका जोड़ें')}</button>`:''}</span>`;
 if(title!==titled){$('nmTitle').innerHTML=title;titled=title}
 const byName=r&&r.hits.length>0,pinTo=r&&/^\d{6}$/.test(q)&&pinCity(q),other=r&&(r.other||pinTo&&pinTo!==city&&pinTo);
 main.classList.toggle('ar-cross',!!other&&!all&&!mine);
 const html=mine?areaPage(C):all==='new'?newPage(C):all==='loc'?wherePage():all?allNumbers(C):!r?'':
  other?switchPrompt(other):
  !n&&['bhopal','dehradun'].includes(city)&&/^(?:new to |moving to |नया |नई )/i.test(q)&&cityIn(split(q))===city?contactLink():
  (byName?`<p class="ar-read" id="arRead" tabindex="-1">${tag(L('Found','मिला'))} <b>${esc(q)}</b></p><ul class="ar-list">${freshCards(r.hits).map(card).join('')}</ul>`
  :n&&n.urgent?urgent(n,C):n&&!(n.id==='municipal'&&/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q))?answer(n,C,r.rest,r.also,pick?0:waited(q),!!n.risk||!pick&&risky(q))
  :n||pinTo||/complain|shikayat|शिकायत|report|problem|समस्या/i.test(q)?`<h2 id="arRead" tabindex="-1" data-un>${pinTo&&!n?L(`What’s wrong in ${esc(D.cities[pinTo].name)}?`,`${esc(cityName(pinTo))} में क्या समस्या है?`):L('Which problem is it?','कौन सी समस्या है?')}</h2><p>${DANGER()}</p>${tiles()}`
  :noMatch(C));
 solved=!other&&(byName||!!n&&(n.urgent||!/ data-un>/.test(html)));
 if(r&&solved)visit();
 // the same answer is not redrawn on every key, so it does not flicker or close what was opened
 if(html!==drawn||!$('nmRes').innerHTML){const now=city+(n?n.id:mine||all),same=now===about,was=same?folds():[];about=now;
  $('nmRes').innerHTML=html;drawn=html;unfold(was);$('nmRes').classList.toggle('print',!same);if(mine)fillArea(C);if(mapOpen)drawMap(C);shown();save()}
 else later();
 for(const t of document.querySelectorAll('.ar-home .ar-t')){const own=!!n&&t.dataset.g===n.id;t.classList.toggle('on',own);own?t.setAttribute('aria-current','true'):t.removeAttribute('aria-current')}}
// Which folds are open, by class and place, so a new zone or language does not shut what someone is reading. The zone picker closes: its job is done.
const named=()=>{const seen={};return [...document.querySelectorAll('#nm details:not(.ar-z)')].map(d=>[d,d.className+(seen[d.className]=(seen[d.className]||0)+1)])};
const folds=()=>named().filter(([d])=>d.open).map(([,k])=>k),unfold=l=>named().forEach(([d,k])=>{if(l.includes(k))d.open=true});
// A refresh, or Back from another page, returns to the same screen. Kept in this tab's history entry, on this phone only. An ordinary problem is also in the address (?need=water); typed words, an area, an emergency and anything about health never are.
let timer=0;
const save=()=>{clearTimeout(timer);timer=0;history.replaceState({...history.state,city,pick,q,all,mine,one,pickedFor,folds:folds(),y:window.scrollY},'',address())};
const OPEN=n=>n&&!n.urgent&&n.group!=='health';
const address=()=>{const u=new URL(location.href);u.searchParams.delete('need');u.searchParams.delete('q');u.searchParams.delete('topic');if(pick&&OPEN(byId(pick)))u.searchParams.set('need',pick);return u.pathname+u.search+u.hash};
const later=()=>{clearTimeout(timer);timer=setTimeout(save,400)}; // Safari refuses more than 100 changes in 30 seconds
const top=y=>scrollTo({top:y,behavior:'instant'});
function restore(s){
 if(s.city&&s.city!==city&&D.cities[s.city])return withCity(s.city).then(()=>{city=s.city;render();restore(s)},()=>{});
 ({pick='',q='',all=false,mine=false,one='',pickedFor=null}=s);if(q)counted.add(q);
 if(all==='loc'&&!spot)all=false; // a position is asked for only on a tap
 $('nmQ').value=q;results();unfold(s.folds||[]);top(s.y||0)}
// Back on a phone returns to the first screen. The words typed never go in the address.
const enter=()=>{if(history.state&&history.state.on)return;clearTimeout(timer);history.replaceState({...history.state,y:window.scrollY},'');history.pushState({on:1},'')};
const home=()=>{settle();$('arSaved').innerHTML=keptCards();pick='';q='';all=mine=false;one='';$('nmQ').value='';results();top(0)};
const show=()=>{top(0);const h=$('arRead');if(h)h.focus({preventScroll:true})};
addEventListener('popstate',e=>{
 const back=$('nmBack')===document.activeElement;
 settle();$('arSaved').innerHTML=keptCards();restore(e.state||{});
 if(back&&!pick&&!q&&!all&&!mine)$('nmQ').focus({preventScroll:true})});
addEventListener('scroll',later,{passive:true});const hd=document.querySelector('.hd'),shade=()=>hd&&hd.classList.toggle('scrolled',scrollY>8);addEventListener('scroll',shade,{passive:true});shade();addEventListener('pagehide',save);
function go(c){
 if(!CITIES.includes(c)||c===city)return;
 if(c==='bhopal'||(PAGE&&!/\/nearme\//.test(location.pathname))){
  const r=pick||(q.length>2&&(lookup(D.cities[city]).need||{}).id),params=new URLSearchParams();
  if(!pick&&r==='water'&&waterBill(q)&&!risky(q))params.set('topic','water-bill');
  else if(r&&OPEN(byId(r)))params.set('need',r);
  if(hi&&c!=='bhopal')params.set('hi','1');
  keep.set('livable-city',c);
  location.href=(c==='bhopal'?L('/','/hi/'):'/nearme/'+c)+(params.toString()?'?'+params:'');return
 }
 withCity(c).then(()=>{city=c;mine=false;keep.set('livable-city',c);history.replaceState(history.state,'',PAGE?c:'#'+c);render()},
  ()=>{$('nmCity').value=city;$('arMsg').textContent=L('Could not load that city. Check your connection.','वह शहर नहीं खुल सका। इंटरनेट देखें।')})}
// kept in this browser only. at: what N.place() found, or null when the zone was picked from the list or the area is being changed
function setArea(z,at){typed=false;pickedFor=q;
 keep.set('livable-place-'+city,at?at.label.replace(/^PIN /,''):'');keep.set('livable-zone-'+city,at?at.zone:z);keep.set('livable-ward-'+city,at&&!at.label?String(at.wards[0]):'');
 recall();$('arArea0').innerHTML=areaPanel(D.cities[city]);results()}
const openArea=()=>{mine=true;all=false;pick='';q='';$('nmQ').value='';enter();results();show()};

$('nmTitle').addEventListener('click',e=>{if(!e.target.closest('#arWhere'))return;if(area)return openArea();const w=$('arW0')||$('arForget');if(w){w.scrollIntoView({block:'center'});w.focus({preventScroll:true})}});
box.addEventListener('click',e=>{
 const link=e.target.closest('a[data-need][href^="tel:"]');
 const paid=e.target.closest('.ar-ad a');if(paid)partner(paid,/^tel:/.test(paid.href)?'call':/google\.com\/maps/.test(paid.href)?'directions':'link');
 if(link)count('call',{need:link.dataset.need,n:link.getAttribute('href').slice(4)});
 const b=e.target.closest('button,a[data-g]');if(!b)return;
 if(b.href){if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault()}
 if('near' in b.dataset)nearest();
 else if('where' in b.dataset)whereAmI();
 else if('spot' in b.dataset)locate();
 else if('new' in b.dataset){all='new';mine=false;pick='';enter();results();show()}
 else if(b.id==='arLg'){lg=!lg;keep.set('livable-large',lg?'1':'');document.documentElement.classList.toggle('lg',lg);b.setAttribute('aria-pressed',lg)}
 else if(b.dataset.g){pick=b.dataset.g;one='';all=mine=false;q='';$('nmQ').value='';enter();results();show()}
 else if(b.dataset.ward)setArea('',N.place(b.dataset.ward,D.cities[city]));
 else if('late' in b.dataset){const n=box.querySelector('.ar-after');if(n){n.open=true;n.querySelector('summary').focus();n.scrollIntoView({block:'start'})}}
 else if('one' in b.dataset){one=b.dataset.one;results()}
 else if('here' in b.dataset){
  const need=lookup(D.cities[city]).need,bill=need&&need.id==='water'&&waterBill(q)&&!risky(q);
  home();
  if(bill){q=$('nmQ').value=L('water bill','पानी का बिल');results();show();return}
  if(need){pick=need.id;results();const h=$('arRead');if(h)h.focus()}else $('nmQ').focus()
 }
 else if(b.dataset.city)go(b.dataset.city)
 else if(b.id==='nmBack'){if(history.state&&history.state.on)history.back();else{home();$('nmQ').focus({preventScroll:true})}}
 else if(b.id==='arLang'){const o=one,f=folds(),y=window.scrollY;hi=!hi;
 if(!HOME){const u=new URL(location.href);if(hi)u.searchParams.set('hi','1');else u.searchParams.delete('hi');history.replaceState(history.state,'',u)}
 keep.set('livable-lang',hi?'hi':'');if(HOME)history.replaceState(history.state,'',(hi?'/hi/':'/')+location.search);render();one=o;results();unfold(f);($('hdLang')||$('arLang')).focus({preventScroll:true});top(y)}
 else if(b.id==='arMine')openArea();
 else if(b.id==='arForget'){setArea('');$('arW0').focus()}
 else if(b.id==='arInstall'&&install||b.dataset.install&&install){install.prompt();install=null;b.hidden=true}
 else if(b.id==='arAll'){all=true;mine=false;pick='';enter();results();show()}
 else if(b.id==='arMic')listen(b);
 else if('copy' in b.dataset){const t=b.previousElementSibling;(navigator.clipboard?navigator.clipboard.writeText(t.value||t.textContent):Promise.reject()).then(()=>{b.textContent=L('Copied','कॉपी हो गया')},()=>{t.focus();if(t.select)t.select();b.textContent=L('Selected. Copy it from the menu.','चुन लिया गया। मेनू से कॉपी करें।')})}
 else if(b.dataset.w){const s=b.closest('.ar-work'),d=s.dataset,anon=L('Counted, without knowing who you are.','गिन लिया गया, आपकी पहचान जाने बिना।');count(b.dataset.w,d);
  const x='short' in d?null:D.cities[city].next,form='short' in d?'':b.dataset.w==='worked'?saveForm(d.need):`<details class="ar-oth"><summary class="btn ar-dd"><span>${L('Got a complaint number? Save it','शिकायत नंबर मिला? यहाँ रखें')}</span>${CHEV}</summary>${saveForm(d.need,!!x)}</details>`;
  s.innerHTML=b.dataset.w==='worked'?`<h3>${form?L('Good. Save the complaint number.','बढ़िया। शिकायत नंबर रख लें।'):L('Good.','बढ़िया।')}</h3>${form}<p>${anon}</p>`+(install?`<button type="button" class="btn" data-install="1">${L('Keep LIVABLE on your home screen','LIVABLE को होम स्क्रीन पर रखें')}</button>`:IOS()?`<p>${IOS()}</p>`:'')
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
 keep.set(KEPT,JSON.stringify([...kept(),c]));window.LIVABLE_COUNT&&LIVABLE_COUNT();
 const s=f.closest('.ar-work,.ar-kept'),ok=kept().some(x=>x.id===c.id);
 s.innerHTML=`<h3>${ok?L('Saved on this phone only.','सिर्फ इस फ़ोन पर रखा गया।'):L('This browser could not save it. Write it down.','यह ब्राउज़र इसे नहीं रख सका। लिख लें।')}</h3><p>${ok?`${L('It is in My slips, and LIVABLE will ask if it is fixed when you come back.','यह मेरी पर्चियां में है। अगली बार आने पर LIVABLE पूछेगा कि ठीक हुआ या नहीं।')} <a href="${BASE}track">${L('Open My slips','मेरी पर्चियां खोलें')}</a>`:`${L('Complaint number','शिकायत नंबर')} ${esc(c.no)}`}</p>`;
 s.tabIndex=-1;s.focus();if(s.parentNode!==$('arSaved'))$('arSaved').innerHTML=keptCards()});
$('nmTitle').addEventListener('change',e=>go(e.target.value));
box.addEventListener('change',e=>{const t=e.target;
 if(t.id==='nmQ')settle();
 else if(t.id==='nmGZ')setArea(t.value);
 else if(t.id==='arArea')$('arAreaL').innerHTML=D.cities[city].services.filter(s=>t.value&&s.area===t.value).map(card).join('');
 else if(t.id==='arFrom')from(t);
 else if(t.classList.contains('ar-w')){const v=t.value.trim(),at=N.place(v,D.cities[city],AREAS[city]),first=t.id==='arW0';
  if(at){setArea('',at);if(first&&at.zone)openArea()}
  else if(v)t.nextElementSibling.textContent=L('Not confirmed. LIVABLE has no source for that place yet. Try your ward number, or call 155304 and ask your zone.','पक्का नहीं। LIVABLE के पास इस जगह का स्रोत अभी नहीं है। वार्ड नंबर लिखें, या 155304 पर कॉल करके अपना ज़ोन पूछें।')}});
box.addEventListener('input',e=>{const t=e.target;
 if(t.id==='nmQ'){q=t.value.trim();pick='';all=mine=false;one='';if(q.length>2)enter();results()}
 else if(t.classList.contains('ar-w')&&/ · /.test(t.value))t.dispatchEvent(new Event('change',{bubbles:true}))}); // picked from the list
box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;
 if(e.target.id==='nmQ'&&q){e.target.blur();show()}else if(e.target.classList.contains('ar-w'))e.target.blur()});
// "toggle" does not bubble, so it is caught on the way down
box.addEventListener('toggle',e=>{later();if(e.target.id==='arMapD'){mapOpen=e.target.open;if(mapOpen)drawMap(D.cities[city])}},true);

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
if(LIVE&&$('arRate'))rpc('around_rate',{p_city:'bhopal'}).then(r=>r.ok?r.json():[]).then(([x])=>{rate=x;sayRate()}).catch(()=>{});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;const b=$('arInstall');if(b)b.hidden=false});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register(BASE+'sw.js').catch(()=>{});

const fallback=box.innerHTML;
history.scrollRestoration='manual'; // the page is drawn by script, so the browser cannot know where to return to
const start=()=>{const was=history.state;try{render();if(was&&'pick' in was)restore(was)}catch(err){main.classList.add('doc');main.classList.remove('ar-on');box.innerHTML=fallback;console.error('Around could not draw the search; showing the plain list.',err)}};
addEventListener('hashchange',()=>{const c=location.hash.slice(1).split('/')[0];if(!PAGE&&D.cities[c]&&c!==city)withCity(c).then(()=>{city=c;start()},()=>{})});
if(D.cities[city].services)start();else withCity(city).then(start,()=>{city='bhopal';start()}); // only /nearme, which carries Bhopal, can open on another city
})();
