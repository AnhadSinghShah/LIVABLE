/* /track: the complaints this phone sent. /track/<code>: one complaint, step by step, for anyone with the link (docs/complaints.md).
   Only the phone that sent it can say "fixed", "not fixed" or add an official number: it holds the secret the database asks for. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,N=window.LIVABLE_NEEDS,P=window.LIVABLE_PHOTO,box=document.getElementById('tk'),$=id=>document.getElementById(id),{L,T,esc,day}=X;
const RTI_AFTER=15; // LIVABLE's suggestion where no official limit applies: the longest first limit the MP helpline prints for these kinds of problem
let code=((/\/track\/([^/]+)/.exec(location.pathname)||[])[1]||new URLSearchParams(location.search).get('code')||'').toUpperCase(),t=null,said='';
const GONE={false:['LIVABLE checked this complaint and removed it: it does not match what the photo shows.','LIVABLE ने जांचकर यह शिकायत हटा दी: यह फ़ोटो से मेल नहीं खाती।'],same:['LIVABLE removed this complaint: the same problem is already on LIVABLE.','LIVABLE ने यह शिकायत हटा दी: यही समस्या LIVABLE पर पहले से है।'],private:['LIVABLE removed this complaint to protect someone’s privacy.','किसी की निजता बचाने के लिए LIVABLE ने यह शिकायत हटा दी।'],abuse:['LIVABLE removed this complaint: abusive words or photo.','LIVABLE ने यह शिकायत हटा दी: गलत शब्द या फ़ोटो।'],not_civic:['LIVABLE removed this complaint: no city department can fix it.','LIVABLE ने यह शिकायत हटा दी: इसे शहर का कोई विभाग ठीक नहीं कर सकता।']};
const STATUS={registered:['Registered with LIVABLE','LIVABLE पर दर्ज'],sent:['Sent','भेजी गई'],escalated:['With the CM Helpline','सीएम हेल्पलाइन के पास'],closed:['Closed by department (not confirmed)','विभाग ने बंद बताई (पुष्टि नहीं)'],fixed:['Fixed (resident-confirmed)','ठीक (नागरिकों ने पुष्टि की)'],no_update:['No update','कोई खबर नहीं'],removed:['Removed','हटाई गई']};
const status=s=>L(...(STATUS[s]||[s,s])),sugg=()=>L('LIVABLE’s suggestion, not an official rule.','LIVABLE का सुझाव, सरकारी नियम नहीं।');
const add=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const step=(state,h,body)=>`<li class="${state}"><span class="cv-dot" aria-hidden="true"></span><div><h3>${h}${state==='done'?`<span class="sr">, ${L('done','हो गया')}</span>`:state==='now'?`<span class="sr">, ${L('now','अभी')}</span>`:''}</h3>${body}</div></li>`;
const plain=h=>h.replace(/&amp;/g,'&');
const tel=n=>`<a class="btn iv" href="tel:${esc(n)}">${L(`Call ${esc(n)}`,`${esc(n)} पर कॉल करें`)}</a>`;
const out=(u,s)=>`<a class="btn" href="${esc(X.safe(u))}" target="_blank" rel="noopener">${s}</a>`;

// ---------- the text a person can read out or paste. The line they typed is on their own phone only.
const mineOf=()=>X.mine().find(c=>c.code===code);
const ready=()=>{const m=mineOf();return L(`Problem: ${X.need(t.need)}${m&&m.what?` (${m.what})`:''}\nPlace: ${(t.area||m&&m.area||'')} ${t.pin}${t.ward?`, ward ${t.ward}`:''}\nSince: ${day(t.made_on)}\nLIVABLE code: ${t.code}\nPlease give me a complaint number.`,
 `समस्या: ${X.need(t.need)}${m&&m.what?` (${m.what})`:''}\nजगह: ${(t.area||m&&m.area||'')} ${t.pin}${t.ward?`, वार्ड ${t.ward}`:''}\nकब से: ${day(t.made_on)}\nLIVABLE कोड: ${t.code}\nकृपया शिकायत नंबर दें।`)};
const readyBox=()=>`<details class="ar-rti"><summary class="btn">${L('Text to read out or paste','पढ़ने या चिपकाने के लिए संदेश')}</summary><textarea class="cv-ta" readonly rows="6" aria-label="${L('Complaint text','शिकायत का संदेश')}">${esc(ready())}</textarea><button type="button" class="btn" data-copy>${L('Copy','कॉपी करें')}</button></details>`;
function helpline(d){const e=X.CH[t.city].escalation;
 return `<p class="ar-more">${tel(e.phone)}${X.safe(e.portal&&e.portal.to)?out(e.portal.to,L('File online','ऑनलाइन दर्ज करें')):''}${d&&d.portal.status==='official'?out(d.portal.to,L(`${esc(d.short)} website`,`${esc(T(d,'short'))} की वेबसाइट`)):''}${d&&d.whatsapp.status==='official'?`<a class="btn" href="https://wa.me/91${esc(d.whatsapp.to.replace(/^0/,''))}?text=${encodeURIComponent(ready())}" target="_blank" rel="noopener">${L(`${esc(d.short)} on WhatsApp`,`${esc(T(d,'short'))} को WhatsApp करें`)}</a>`:''}</p>${readyBox()}
 <p class="small">${L('Source:','स्रोत:')} ${X.src(t.city,e.source)}${e.hours?`. ${L('Open','समय')} ${esc(T(e,'hours'))}`:''}</p>`}

// the clock that applies now: an official limit runs only from the day an official office took it
function clock(d){const l=d.limit,to=t.official_to;
 if(l&&to&&t.official_on&&(l.from==='helpline')===(to==='cm'))return {official:true,start:t.official_on,days:l.days,end:add(t.official_on,l.days),src:l.source};
 return {official:false,start:t.sent_on||t.made_on,days:X.CH[t.city].check_days,end:add(t.sent_on||t.made_on,X.CH[t.city].check_days)}}
const numForm=()=>`<details class="ar-oth"><summary class="btn">${L('Got an official complaint number? Add it','सरकारी शिकायत नंबर मिला? जोड़ें')}</summary><form class="cv-form" id="tkNo" novalidate>
 <p><label for="tkN">${L('Complaint number','शिकायत नंबर')}</label><input class="cv-in" id="tkN" maxlength="40" autocomplete="off"></p>
 <p><label for="tkW">${L('Who gave it?','किसने दिया?')}</label><select id="tkW"><option value="cm">${esc(T(X.CH[t.city].escalation,'name'))}</option><option value="dept">${esc(T(X.dept(t.city,t.need),'short'))}</option></select></p>
 <p><label for="tkD">${L('Date','तारीख')}</label><input class="cv-in" id="tkD" type="date" max="${X.today()}" value="${X.today()}"></p>
 <button class="btn iv">${L('Add the number','नंबर जोड़ें')}</button><p class="small">${L('Others see only its last 3 digits.','दूसरों को सिर्फ आखिरी 3 अंक दिखते हैं।')}</p></form></details>`;
const letters=d=>`<div class="ar-more">${[['hi','हिंदी'],['en','English']].map(([l,n])=>`<details class="ar-rti"><summary class="btn">${L('RTI draft','RTI का मसौदा')}, ${n}</summary><textarea class="cv-ta" readonly rows="12" lang="${l}" aria-label="${L('RTI draft','RTI का मसौदा')}, ${n}">${esc(N.RTI[l](X.needIn(t.need,l),l==='hi'?d.name_hi:d.name,l==='hi'?{bhopal:'भोपाल',dehradun:'देहरादून'}[t.city]:{bhopal:'Bhopal',dehradun:'Dehradun'}[t.city],t.official_on||t.sent_on||t.made_on,t.official_no&&!/^…/.test(t.official_no)?t.official_no:''))}</textarea><button type="button" class="btn" data-copy>${L('Copy','कॉपी करें')}</button></details>`).join('')}</div>
 <p class="small">${L('The office must reply within 30 days.','दफ्तर को 30 दिन में जवाब देना होता है।')} ${X.link(N.RTI_SRC.url,N.RTI_SRC.name)}</p>`;

const unsent=d=>d.email.status==='official'?L('LIVABLE does not email this kind of complaint yet.','LIVABLE इस तरह की शिकायत अभी ईमेल नहीं करता।'):L(`LIVABLE has no confirmed email for ${esc(d.short)}.`,`LIVABLE के पास ${esc(T(d,'short'))} का पक्का ईमेल नहीं है।`);
// LIVABLE cannot email it, so the step gives a person to call: the zone office for the corporation's work, else the department's or the state's own line.
// A ward's zone is likely, not confirmed, and a PIN code can cross zones: then each office is listed and the caller asks first.
const ROLES=[['Zonal officer','ज़ोन अधिकारी'],['Sanitation and garbage in-charge','सफाई और कचरा प्रभारी'],['Water and sewage engineer','जल और सीवेज, सहायक यंत्री']],OWN={garbage:1,water:2,water_dirty:2,sewage:2};
const spoken=n=>n.replace(/^(\d{5})(\d{5})$/,'$1 $2');
function callNow(d){const Z=t.city==='bhopal'&&/^bmc/.test(d.id)&&window.LIVABLE_ZONES;
 if(!Z){const g=t.city==='bhopal'&&window.LIVABLE_SERVICES.guides.find(g=>g.id===t.need),e=X.CH[t.city].escalation;return `<p class="ar-more">${tel(g?g.phones[0].n:e.phone)}</p>`}
 const own=t.zone||Z.ward[t.ward],list=own?[own]:Z.pin[t.pin]||[];
 const who=(z,i)=>{const [name,n]=Z.zones[z][i];return `<p>${L(...ROLES[i])}: <span lang="hi">${esc(name)}</span><br><a class="btn" href="tel:${esc(n)}">${L(`Call ${spoken(esc(n))}`,`${spoken(esc(n))} पर कॉल करें`)}</a></p>`};
 const rows=list.map(z=>`<div class="tk-zone"><p><b><a href="${L('','/hi')}/bhopal/zone-${z}">${L('Zone','ज़ोन')} ${z}</a></b></p>${who(z,0)}${OWN[t.need]?who(z,OWN[t.need]):''}</div>`).join('');
 return `<p>${!list.length?L('Call the city-wide number and ask for your zone office.','पूरे शहर के नंबर पर कॉल करके अपना ज़ोन दफ्तर पूछें।'):list.length===1?L(`Call the zone office yourself. Likely Zone ${list[0]}, so ask first.`,`ज़ोन दफ्तर को खुद कॉल करें। संभवतः ज़ोन ${list[0]}, इसलिए पहले पूछें।`)
  :L(`Call the zone office yourself. PIN code ${esc(t.pin)} crosses ${list.length} zones, so say your area and ask if it is theirs.`,`ज़ोन दफ्तर को खुद कॉल करें। पिन कोड ${esc(t.pin)} ${list.length} ज़ोन में आता है, इसलिए अपना इलाका बताकर पूछें कि क्या यह उनका है।`)}</p>
  ${list.length>3?`<details><summary class="btn">${L(`Show the ${list.length} zone offices`,`${list.length} ज़ोन दफ्तर देखें`)}</summary>${rows}</details>`:rows}${list.length?`<p class="small">${X.link(Z.src.url,Z.src.name)}, ${L('checked','जांचा:')} ${day(Z.src.checked)}</p>`:`<p class="ar-more">${tel('155304')}</p>`}`}
// the step about sending leads to how Fix It works, on the form's page
const howTo=s=>`<a href="/report#how">${s}</a>`;
// still open past the day to check: who has it and who must act, from the record only. It says "sent" only when an email or an official number is on record.
function silent(){const d=X.dept(t.city,t.need),e=X.CH[t.city].escalation;if(t.closed_on||X.today()<=clock(d).end)return '';
 const n=esc(d.short),h=esc(T(d,'short')),cm=t.official_to==='cm',on=t.official_on||t.sent_on;
 return `<section class="pn dkp" id="tkSilent"><h2>${on?L('No reply on record','कोई जवाब दर्ज नहीं'):L('Still open','अब भी बाकी')}</h2><p>${t.official_on?L(`${cm?esc(e.name):n} has had this since ${day(on)}. No reply has been recorded here.`,`${cm?esc(T(e,'name')):h} के पास यह ${day(on)} से है। यहाँ कोई जवाब दर्ज नहीं हुआ।`)
  :on?L(`LIVABLE sent this to ${n} on ${day(on)}. No reply has been recorded here.`,`LIVABLE ने इसे ${day(on)} को ${h} को भेजा। यहाँ कोई जवाब दर्ज नहीं हुआ।`):X.sends(t.city,t.need)?L('LIVABLE has not sent it yet.','LIVABLE ने इसे अभी नहीं भेजा है।'):unsent(d)}</p>
  <p>${L(`We are sorry it is not fixed. The repair is in ${n}’s hands; LIVABLE cannot do it for them. This record stays public until residents confirm the fix.`,`हमें खेद है कि यह ठीक नहीं हुआ। मरम्मत ${h} के हाथ में है; LIVABLE यह काम नहीं कर सकता। नागरिकों की पुष्टि तक यह रिकॉर्ड सार्वजनिक रहेगा।`)}</p></section>`}

function timeline(){
 const d=X.dept(t.city,t.need),e=X.CH[t.city].escalation,ev=k=>(t.events||[]).filter(x=>x.kind===k),last=k=>ev(k).pop(),fixed=t.status==='fixed',s=ev('sent')[0],today=X.today(),k=clock(d),past=today>k.end,mail=X.sends(t.city,t.need),li=[];
 li.push(step('done',L('Registered with LIVABLE','LIVABLE पर दर्ज'),`<p>${day(t.made_on)}</p>`));
 li.push(s?step('done',howTo(L(`Sent to ${esc(d.short)}`,`${esc(T(d,'short'))} को भेजी गई`)),`<p>${day(s.on)}, ${L('by email to','ईमेल से')} ${esc(s.note.to||'')}. ${X.src(t.city,d.email.source)}</p>`)
  :mail?step('now',L(`Next: ${esc(d.short)}`,`अगला: ${esc(T(d,'short'))}`),`<p>${L('It goes in the 6:30 pm list, once LIVABLE has looked at it.','LIVABLE के देखने के बाद यह शाम 6:30 बजे की सूची में जाएगी।')}</p>`)
  :step('done',howTo(L('Not emailed by LIVABLE','LIVABLE ने ईमेल नहीं की')),`<p>${unsent(d)}</p>${fixed?'':callNow(d)}`));
 if(t.official_on)li.push(step('done',L(`Official number from ${esc(t.official_to==='cm'?e.name:d.short)}`,`${esc(T(t.official_to==='cm'?e:d,t.official_to==='cm'?'name':'short'))} का सरकारी नंबर`),`<p><b>${esc(t.official_no)}</b>, ${day(t.official_on)}${e.track&&t.official_to==='cm'?`. ${X.link(e.track,L('See its status there','वहां स्थिति देखें'))}`:''}</p>${t.mine&&t.official_to==='cm'?numForm():''}`));
 const c=last('dept_closed');if(c)li.push(step('done',L(`Marked closed by ${esc(d.short)}`,`${esc(T(d,'short'))} ने बंद बताई`),`<p>${day(c.note.date||c.on)}. ${t.reopened_on?L(`Later reported still open, ${day(t.reopened_on)}.`,`बाद में फिर खुली बताई गई, ${day(t.reopened_on)}।`):L('Not confirmed by residents yet.','नागरिकों ने अभी पुष्टि नहीं की।')} ${c.note.by==='resident'?L('Told by the person who complained.','शिकायत करने वाले ने बताया।'):L('Told to LIVABLE by the department.','विभाग ने LIVABLE को बताया।')}</p>`));
 if(fixed){const f=last('fixed'),two=f&&f.note.by==='two';li.push(step('done',L('Fixed','ठीक हो गया'),`<p>${day(t.fixed_on)}, ${L(`after ${X.daysText(t.days)}. ${two?'Two people said it is fixed.':'The person who complained sent a photo, and LIVABLE checked it.'}`,`${X.daysText(t.days)} में। ${two?'दो लोगों ने बताया कि ठीक हो गया।':'शिकायत करने वाले ने फ़ोटो भेजी और LIVABLE ने जांची।'}`)}</p>`));return `<ol class="cv-line">${li.join('')}</ol>`}
 const no=last('still_open'),lim=d.limit;
 li.push(step(past?'done':'now',past&&k.official?L('Past the official limit','आधिकारिक सीमा बीत गई'):L(`Waiting for ${esc(d.short)}`,`${esc(T(d,'short'))} का इंतज़ार`),k.official?`<p>${L(`The official limit is ${X.daysText(k.days)}, until ${day(k.end)}.`,`आधिकारिक सीमा ${X.daysText(k.days)} है, ${day(k.end)} तक।`)}</p><p class="small">${X.src(t.city,k.src)}</p>`
  :`<p>${L(`Check after ${k.days} days, on ${day(k.end)}.`,`${k.days} दिन बाद देखें, ${day(k.end)} को।`)} ${sugg()}</p>${lim&&!t.official_on?`<p class="small">${lim.from==='helpline'?L(`Once the ${esc(e.name)} takes a complaint like this, its own limit is ${X.daysText(lim.days)}.`,`${esc(T(e,'name'))} ऐसी शिकायत ले ले, तो उसकी अपनी सीमा ${X.daysText(lim.days)} है।`):L(`Once ${esc(d.short)} takes it, its own limit is ${X.daysText(lim.days)}.`,`${esc(T(d,'short'))} इसे ले ले, तो उसकी अपनी सीमा ${X.daysText(lim.days)} है।`)} ${X.src(t.city,lim.source)}</p>`:''}`));
 const wait=t.after_on?`<p>${L(`You sent an after-photo on ${day(t.after_on)}. LIVABLE is checking it.`,`${day(t.after_on)} को बाद की फ़ोटो भेजी गई। LIVABLE इसे जांच रहा है।`)}</p>`:last('after_refused')?`<p>${L('LIVABLE could not accept the last after-photo. Take a clearer one of the same spot.','पिछली फ़ोटो स्वीकार नहीं हुई। उसी जगह की साफ फ़ोटो लें।')}</p>`:'';
 li.push(step(past?'now':'todo',L(`Day ${t.days}: is it fixed?`,`दिन ${t.days}: क्या ठीक हुआ?`),t.mine?`${wait}<div class="ar-more" role="group" aria-label="${L('Is it fixed?','क्या ठीक हुआ?')}"><label class="btn iv" for="tkAfter">${L('Yes, add a photo','हां, फ़ोटो जोड़ें')}</label>${tapBtn(L('Yes, no photo','हां, फ़ोटो नहीं है'))}<input class="sr" id="tkAfter" type="file" accept="image/jpeg,image/png,image/webp"><button type="button" class="btn" data-act="still_open">${L('No','नहीं')}</button><button type="button" class="btn" data-act="dept_closed">${L('No, but the department marked it closed','नहीं, पर विभाग ने बंद बताई')}</button></div>${no?`<p class="small">${L('Last reported still open:','पिछली बार खुली बताई:')} ${day(no.on)}</p>`:''}${taps()}`
  :`${wait.replace('You sent an after-photo','An after-photo was sent')}<div class="ar-more">${tapBtn(L('Yes, it is fixed','हां, ठीक हो गया'))}</div>${taps()}`));
 const late=k.official?past:t.days>=RTI_AFTER;
 li.push(step(late?'now':'todo',L('Still open: ask in writing with an RTI','अब भी बाकी: RTI से लिखकर पूछें'),late?`<p>${k.official?L('The official limit has passed.','आधिकारिक सीमा बीत चुकी है।'):`${L(`Open for ${X.daysText(t.days)}.`,`${X.daysText(t.days)} से बाकी।`)} ${sugg()}`}</p>${letters(d)}`:`<p>${k.official?L(`After ${day(k.end)}, the draft appears here.`,`${day(k.end)} के बाद मसौदा यहाँ मिलेगा।`):L(`After ${RTI_AFTER} days, the draft appears here.`,`${RTI_AFTER} दिन बाद मसौदा यहाँ मिलेगा।`)} ${k.official?'':sugg()}</p>`));
 return `<ol class="cv-line">${li.join('')}</ol>`}

// the step that starts an official clock, above everything else until a helpline number is there
const file181=()=>{const d=X.dept(t.city,t.need),e=X.CH[t.city].escalation;return `<section class="pn dkp" id="tk181"><h2>${L(`Get an official complaint number: file on ${esc(e.phone)}`,`सरकारी शिकायत नंबर लें: ${esc(e.phone)} पर दर्ज करें`)}</h2><p><b>${L(`Only a ${esc(e.name)} number starts the official time limit.`,`सरकारी समय सीमा सिर्फ ${esc(T(e,'name'))} के नंबर से शुरू होती है।`)}</b></p>${helpline(d)}${t.mine?numForm():`<p class="small">${L('The person who complained can add the number here.','शिकायत करने वाला यहाँ नंबर जोड़ सकता है।')}</p>`}</section>`};
const tapKey='livable-fixed',tapped=()=>X.keep.get(tapKey).split(' ').includes(code);
const tapBtn=s=>`<button type="button" class="btn" id="tkFix"${tapped()?' disabled':''}>${tapped()?L('You said it is fixed','आपने “ठीक” बताया'):s}</button>`;
const taps=()=>`<p class="small">${t.fix_taps?L('1 of 2 people has said it is fixed. ','2 में से 1 व्यक्ति ने बताया कि ठीक हो गया। '):''}${L('“Fixed” = two people say so, or one checked photo.','“ठीक” = दो लोग बताएं, या एक जांची हुई फ़ोटो।')}</p>`;
// "me too" from the people around, and a picture of the public record for a Story
const crowd=()=>{const n=+t.metoo||0;return `<section class="pn dkp" id="tkFive"><h2>${n>=X.GOAL?L(`${n} people said “me too”`,`${n} लोगों ने “मैं भी” बताया`):L(`Get ${X.GOAL} neighbours to say “me too”`,`${X.GOAL} पड़ोसियों से “मैं भी” कहलवाएं`)}</h2>
 ${n<X.GOAL?`<p><progress class="cv-prog" max="${X.GOAL}" value="${n}" aria-label="${L('Me too','मैं भी')}"></progress> <span class="cv-n">${L(`${n} of ${X.GOAL} so far`,`अब तक ${X.GOAL} में से ${n}`)}</span></p>`:''}
 <p class="ar-more"><a class="btn iv" href="${X.wa(X.ask(t))}" target="_blank" rel="noopener">${L('Ask on WhatsApp','WhatsApp पर पूछें')}</a><button type="button" class="btn" id="tkCard">${L('Picture for your Story','स्टोरी के लिए तस्वीर')}</button></p>
 <p class="small">${L(`${X.GOAL} is LIVABLE’s goal, not an official rule. One “me too” is one phone; LIVABLE does not check addresses.`,`${X.GOAL} LIVABLE का लक्ष्य है, सरकारी नियम नहीं। एक “मैं भी” एक फ़ोन से है; LIVABLE पता नहीं जांचता।`)}</p></section>`};
const card=()=>LIVABLE_CARD({kick:`Fix It · ${X.cityName(t.city)}`,title:`${X.need(t.need)}, ${plain(X.place(t))}`,big:t.days<1?L('Reported today','आज दर्ज हुई'):L(`Open ${X.daysText(t.days)}`,`${X.daysText(t.days)} से बाकी`),
 rows:[[L('Status','स्थिति'),plain(X.waits(t))],[L('Me too','मैं भी'),`${+t.metoo||0}`]],label:L(`Citizen submitted. Registered with LIVABLE, not the government. As of ${day(X.today())}.`,`नागरिक ने बताया। LIVABLE के पास दर्ज, सरकार के पास नहीं। ${day(X.today())} तक।`),
 note:L('Same problem? Say “me too”:','आपके यहाँ भी? “मैं भी” बताएं:'),url:X.url(t.code),file:t.code,text:X.ask(t)});
const metooKey='livable-metoo',me=()=>X.keep.get(metooKey).split(' ').includes(code);
function one(){
 $('tkT').textContent=X.need(t.need);$('tkL').textContent='';document.title=`${X.need(t.need)}, ${t.code} · Fix It · LIVABLE`;
 if(t.status==='removed'){$('tkT').textContent=t.code;return box.innerHTML=`<p class="ar-row">${X.langBtn()}</p><section class="pn dkp"><h2>${status('removed')}</h2><p>${L(...(GONE[((t.events||[])[0]||{note:{}}).note.reason]||['LIVABLE removed this complaint.','LIVABLE ने यह शिकायत हटा दी।']))}</p></section>${lists()}`}
 const open=t.status!=='fixed',share=[`Fix It: ${X.need(t.need)}, ${plain(X.place(t))}`,open?plain(X.waits(t))+'. '+L(`Open for ${t.days<1?'less than a day':X.daysText(t.days)}. Same problem? Say “me too”:`,`${X.daysText(t.days)} से बाकी। आपके यहाँ भी? “मैं भी” बताएं:`):L(`Fixed after ${X.daysText(t.days)}:`,`${X.daysText(t.days)} में ठीक हुआ:`),X.url(t.code)].join('\n');
 box.innerHTML=`<p class="ar-row">${X.langBtn()}<a class="btn" href="/track">${L('My complaints','मेरी शिकायतें')}</a></p>
 <section aria-label="${L('Receipt','रसीद')}">${X.slip(t,{head:`<p class="sl-h">${status(t.status)}</p>`,rows:[[L('Problem','समस्या'),X.need(t.need)],[L('Place','जगह'),X.place(t)],[L('Date','तारीख'),day(t.made_on)],[L('Status','स्थिति'),X.waits(t)],[L('Me too','मैं भी'),`${+t.metoo}`]],
  sum:t.status==='closed'?L(`Marked closed on ${day(t.closed_on)}`,`${day(t.closed_on)} को बंद बताई गई`):t.status==='no_update'?L(`Nothing new for 60 days. Made ${X.daysText(t.days)} ago.`,`60 दिन से कुछ नया नहीं। ${X.daysText(t.days)} पहले दर्ज हुई।`):open?t.days<1?L('Registered today','आज दर्ज हुई'):L(`Open for ${X.daysText(t.days)}`,`${X.daysText(t.days)} से बाकी`):t.days<1?L('Fixed the same day','उसी दिन ठीक'):L(`Fixed in ${X.daysText(t.days)}`,`${X.daysText(t.days)} में ठीक`)})}</section>
 <div class="fx-acts">${open&&!t.mine?`<button type="button" class="btn iv" id="tkMe"${me()?' disabled':''}>${me()?L('You said me too','आपने “मैं भी” बताया'):L('Still open (me too)','अब भी बाकी (मैं भी)')}</button>`:''}<a class="btn" href="${X.wa(share)}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a><button type="button" class="btn" id="tkCopy">${L('Copy the link','लिंक कॉपी करें')}</button></div>
 ${open?`<p class="fx-next">${X.roles(t)}</p>${crowd()}${silent()}`:''}
 <p class="cv-msg cv-end" id="tkMsg" role="status">${esc(said)}</p>
 ${open&&t.official_to!=='cm'?file181():''}
 <section class="pn dkp"><h2>${L('Where it stands','अभी कहां है')}</h2>${timeline()}</section>
 ${open&&X.CFG.pushKey?`<section class="pn dkp"><h2>${L('Tell me when it changes','बदलाव होने पर बताएं')}</h2><p>${L('A message on this phone. No phone number or email needed.','इसी फ़ोन पर संदेश। फ़ोन नंबर या ईमेल नहीं चाहिए।')} ${/iphone|ipad|ipod/i.test(navigator.userAgent)&&!navigator.standalone?L('On an iPhone, first tap Share, then Add to Home Screen, and open LIVABLE from there.','iPhone पर पहले Share, फिर Add to Home Screen दबाएं, और LIVABLE वहां से खोलें।'):''}</p><p><button type="button" class="btn iv" id="tkPush">${L('Tell me','मुझे बताएं')}</button></p></section>`:''}
 <p class="small">${L('LIVABLE isn’t the government. This is a record, not a finding against anyone.','LIVABLE सरकार नहीं है। LIVABLE का रिकॉर्ड किसी के ख़िलाफ़ फ़ैसला नहीं है।')} <button type="button" class="linkb" id="tkBad">${L('Report abuse','गलत इस्तेमाल बताएं')}</button></p>
 <form class="cv-form" id="tkWhy" hidden novalidate><label for="tkWhyT">${L('What is wrong with this complaint?','इस शिकायत में क्या गलत है?')}</label><input class="cv-in" id="tkWhyT" maxlength="200"><button class="btn">${L('Send','भेजें')}</button></form>`}
const row=c=>{const s=c.live;return `<li class="pn dkp"><h3><a href="/track/${esc(c.code)}">${X.need(c.need)}</a></h3><p>${s?X.place(s):`${esc(c.area)} · ${esc(c.pin)}`}</p><p class="cv-wait4">${s&&s.status!=='removed'?X.waits(s):''}</p><p>${s?`<span class="pill">${status(s.status)}</span> ${s.status==='fixed'?L(`in ${X.daysText(s.days)}`,`${X.daysText(s.days)} में`):X.daysText(s.days)}`:c.gone?status('removed'):L('Could not check it just now.','अभी जांच नहीं हो सकी।')}</p><p class="small">${esc(c.code)}, ${day(c.on)}</p></li>`};
const lists=()=>`<form class="cv-form pn dkp" id="tkFind" novalidate><h2><label for="tkCode">${L('Have a code?','कोड है?')}</label></h2><div class="cv-find"><input class="cv-in" id="tkCode" autocomplete="off" autocapitalize="characters" placeholder="LIV-BPL-7K4M9Q" maxlength="20"><button class="btn iv">${L('Find','खोजें')}</button></div></form>`;
async function mine(){const l=X.mine();$('tkT').textContent=L('My complaints','मेरी शिकायतें');$('tkL').textContent=l.length?L('Kept on this phone only.','सिर्फ इसी फ़ोन पर रखी हैं।'):L('No complaint was sent from this phone.','इस फ़ोन से कोई शिकायत नहीं भेजी गई।');document.title=L('My complaints · Fix It · LIVABLE','मेरी शिकायतें · Fix It · LIVABLE');
 const show=()=>{box.innerHTML=`<p class="ar-row">${X.langBtn()}${X.open?`<a class="btn" href="/report">${L('Report a problem','समस्या की शिकायत करें')}</a>`:''}</p>${l.length?`<ul class="cv-cards">${l.map(row).join('')}</ul>`:''}${lists()}`};
 show();if(!l.length)return;
 try{const rows=await X.list({code:`in.(${l.map(c=>c.code).join(',')})`});for(const c of l){c.live=rows.find(r=>r.code===c.code);c.gone=!c.live}}catch(e){}
 if(!code)show()}
async function load(){
 document.documentElement.lang=L('en','hi');X.say();
 if(!code)return mine();
 $('tkT').textContent=code;box.innerHTML=`<p class="state ld" aria-label="${L('Loading','खुल रहा है')}"></p>`;
 try{t=await X.rpc('complaint_track',{p_code:code,p_owner:X.owner(code)});code=t.code;one();if(location.hash==='#abuse'&&$('tkBad'))$('tkBad').click()}
 catch(e){box.innerHTML=`<p class="ar-row">${X.langBtn()}</p><p role="alert">${X.wrong(e)}</p>${e.message==='not_found'?lists():`<p><button type="button" class="btn iv" id="tkRe">${L('Try again','फिर कोशिश करें')}</button></p>`}`}}
const act=async(f,b,ok,then)=>{const m=$('tkMsg');try{const r=await X.rpc(f,b);if(then)then();said=ok;await load();said='';const n=$('tkMsg');if(n)n.scrollIntoView({block:'center'});return r}catch(e){m.textContent=X.wrong(e);m.scrollIntoView({block:'center'})}};
const mine1=o=>({p_code:code,p_owner:X.owner(code),...o});

async function after(f){const m=$('tkMsg');m.scrollIntoView({block:'center'});m.textContent=L('Sending the photo…','फ़ोटो भेज रहे हैं…');
 try{const s=await P.prepare(f);if(await P.belongs(s,t.need,'place')==='no')throw new Error('not_place');const r=await X.rpc('complaint_say',mine1({p_act:'after'}));await X.send(r.photo,s.blob);await act('complaint_say',mine1({p_act:'after_done'}),L('Photo sent. LIVABLE checks it, then marks it fixed.','फ़ोटो भेज दी गई। LIVABLE जांचकर इसे “ठीक” करेगा।'))}
 catch(e){m.textContent=X.wrong(e)}}
async function push(b){const m=$('tkMsg'),no=x=>{m.textContent=x;m.scrollIntoView({block:'center'})};
 if(!('serviceWorker' in navigator)||!('PushManager' in window))return no(L('This browser cannot show messages. On an iPhone, open LIVABLE from the home screen.','यह ब्राउज़र संदेश नहीं दिखा सकता। iPhone पर LIVABLE को होम स्क्रीन से खोलें।'));
 try{if(await Notification.requestPermission()!=='granted')return no(L('Messages are blocked in this browser’s settings.','इस ब्राउज़र की सेटिंग में संदेश बंद हैं।'));
  await navigator.serviceWorker.register('/sw.js');const r=await navigator.serviceWorker.ready,k=Uint8Array.from(atob(X.CFG.pushKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const s=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});await X.rpc('complaint_push',{p_code:code,p_endpoint:s.endpoint,p_on:true});
  b.disabled=true;b.textContent=L('This phone will be told','इस फ़ोन को बताया जाएगा')}catch(e){no(X.wrong(e))}}

box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='cvLang'){X.flip();if(t){document.documentElement.lang=L('en','hi');one()}else load();const l=$('cvLang');if(l)l.focus()}
 else if(b.id==='tkMe')act('complaint_metoo',{p_code:code,p_device:X.device()},L('Counted. Thank you.','गिन लिया गया। धन्यवाद।'),()=>X.keep.set(metooKey,`${X.keep.get(metooKey)} ${code}`.trim()));
 else if(b.id==='tkFix')act('complaint_fixed',{p_code:code,p_device:X.device()},L('Counted. Thank you.','गिन लिया गया। धन्यवाद।'),()=>X.keep.set(tapKey,`${X.keep.get(tapKey)} ${code}`.trim()));
 else if(b.id==='tkCard'){b.disabled=true;card().then(r=>{if(r==='saved')b.textContent=L('Saved to your downloads','डाउनलोड में सेव हो गई')},e=>{$('tkMsg').textContent=L('Could not make the picture. Take a screenshot instead.','तस्वीर नहीं बन सकी। स्क्रीनशॉट ले लें।')}).finally(()=>{b.disabled=false})}
 else if(b.id==='tkCopy')X.copy(b,X.url(code));
 else if('copy' in b.dataset)X.copy(b,b.previousElementSibling.value);
 else if(b.dataset.act)act('complaint_say',mine1({p_act:b.dataset.act}),b.dataset.act==='still_open'?L('Noted: still open.','दर्ज हुआ: अब भी बाकी।'):L('Noted: marked closed by the department, and you reported it still open.','दर्ज हुआ: विभाग ने बंद बताई, और आपने बताया कि अब भी बाकी है।'));
 else if(b.id==='tkBad'){$('tkWhy').hidden=false;$('tkWhyT').focus()}
 else if(b.id==='tkPush')push(b);
 else if(b.id==='tkRe')load()});
box.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
 if(f.id==='tkFind'){const v=$('tkCode').value.trim().toUpperCase();if(v)location.href='/track/'+encodeURIComponent(v)}
 else if(f.id==='tkNo')act('complaint_say',mine1({p_act:'number',p_no:$('tkN').value.trim(),p_to:$('tkW').value,p_on:$('tkD').value||null}),L('Number added.','नंबर जोड़ दिया गया।'));
 else if(f.id==='tkWhy'){const v=$('tkWhyT').value.trim();if(v.length>1)act('complaint_abuse',{p_code:code,p_why:v},L('Sent to LIVABLE’s owner. Thank you.','LIVABLE के मालिक को भेज दिया गया। धन्यवाद।'))}});
box.addEventListener('change',e=>{if(e.target.id==='tkAfter'&&e.target.files[0])after(e.target.files[0])});
load();
})();
