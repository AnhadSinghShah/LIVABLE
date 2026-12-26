/* /track: the complaints this phone sent. /track/<code>: one complaint, step by step, for anyone with the link (docs/complaints.md).
   Only the phone that sent it can say "fixed", "not fixed" or add an official number: it holds the secret the database asks for. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,N=window.LIVABLE_NEEDS,P=window.LIVABLE_PHOTO,box=document.getElementById('tk'),$=id=>document.getElementById(id),{L,T,esc,day}=X;
const RTI_AFTER=15; // LIVABLE's suggestion where no official limit applies: the longest first limit the MP helpline prints for these kinds of problem
let code=((/\/track\/([^/]+)/.exec(location.pathname)||[])[1]||new URLSearchParams(location.search).get('code')||'').toUpperCase(),t=null,said='';
const GONE={false:['LIVABLE checked this complaint and removed it: it does not match what the photo shows.','LIVABLE ने जांचकर यह शिकायत हटा दी: यह फ़ोटो से मेल नहीं खाती।'],same:['LIVABLE removed this complaint: the same problem is already on LIVABLE.','LIVABLE ने यह शिकायत हटा दी: यही समस्या LIVABLE पर पहले से है।'],private:['LIVABLE removed this complaint to protect someone’s privacy.','किसी की निजता बचाने के लिए LIVABLE ने यह शिकायत हटा दी।'],abuse:['LIVABLE removed this complaint: abusive words or photo.','LIVABLE ने यह शिकायत हटा दी: गलत शब्द या फ़ोटो।'],not_civic:['LIVABLE removed this complaint: no city department can fix it.','LIVABLE ने यह शिकायत हटा दी: इसे शहर का कोई विभाग ठीक नहीं कर सकता।']};
const STATUS={registered:['Registered with LIVABLE','LIVABLE पर दर्ज'],sent:['Sent, waiting','भेजी गई, इंतज़ार'],escalated:['With the CM Helpline','सीएम हेल्पलाइन के पास'],fixed:['Fixed','ठीक हो गया'],no_update:['No update for 60 days','60 दिन से कोई खबर नहीं'],removed:['Removed','हटाई गई']};
const status=s=>L(...(STATUS[s]||[s,s])),sugg=()=>L('LIVABLE’s suggestion, not an official rule.','LIVABLE का सुझाव, सरकारी नियम नहीं।');
const add=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const step=(state,h,body)=>`<li class="${state}"><span class="cv-dot" aria-hidden="true"></span><div><h3>${h}${state==='done'?`<span class="sr">, ${L('done','हो गया')}</span>`:state==='now'?`<span class="sr">, ${L('now','अभी')}</span>`:''}</h3>${body}</div></li>`;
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

function timeline(){
 const d=X.dept(t.city,t.need),e=X.CH[t.city].escalation,ev=k=>(t.events||[]).filter(x=>x.kind===k),last=k=>ev(k).pop(),fixed=t.status==='fixed',s=ev('sent')[0],today=X.today(),k=clock(d),past=today>k.end,mail=d.email.status==='official',li=[];
 li.push(step('done',L('Registered with LIVABLE','LIVABLE पर दर्ज'),`<p>${day(t.made_on)}</p>`));
 li.push(s?step('done',L(`Sent to ${esc(d.short)}`,`${esc(T(d,'short'))} को भेजी गई`),`<p>${day(s.on)}, ${L('by email to','ईमेल से')} ${esc(s.note.to||'')}. ${X.src(t.city,d.email.source)}</p>`)
  :mail?step('now',L(`Next: ${esc(d.short)}`,`अगला: ${esc(T(d,'short'))}`),`<p>${L('It goes in the next morning list, around 9 am, once LIVABLE has looked at it.','LIVABLE के देखने के बाद यह अगली सुबह लगभग 9 बजे की सूची में जाएगी।')}</p>`)
  :step('now',L(`No official channel yet for ${esc(d.short)}`,`${esc(T(d,'short'))} का आधिकारिक ईमेल अभी नहीं मिला`),`<p>${L(`LIVABLE never sends to an address it could not confirm. File on the ${esc(e.name)} to get an official number.`,`LIVABLE बिना पुष्टि के किसी पते पर नहीं भेजता। सरकारी नंबर पाने के लिए ${esc(T(e,'name'))} पर दर्ज करें।`)}</p>${helpline(d)}`));
 if(t.official_on)li.push(step('done',L(`Official number from ${esc(t.official_to==='cm'?e.name:d.short)}`,`${esc(T(t.official_to==='cm'?e:d,t.official_to==='cm'?'name':'short'))} का सरकारी नंबर`),`<p><b>${esc(t.official_no)}</b>, ${day(t.official_on)}${e.track&&t.official_to==='cm'?`. ${X.link(e.track,L('See its status there','वहां स्थिति देखें'))}`:''}</p>`));
 const c=last('dept_closed');if(c)li.push(step('done',L(`${esc(d.short)} says it is done`,`${esc(T(d,'short'))} के अनुसार काम हो गया`),`<p>${day(c.on)}. ${c.note.by==='resident'?L('Told by the person who complained.','शिकायत करने वाले ने बताया।'):L('Told to LIVABLE by the department.','विभाग ने LIVABLE को बताया।')}</p>`));
 if(fixed){const f=last('fixed');li.push(step('done',L('Fixed','ठीक हो गया'),`<p>${day(t.fixed_on)}, ${L(`after ${X.daysText(t.days)}. The person who complained sent a photo, and LIVABLE checked it.`,`${X.daysText(t.days)} में। शिकायत करने वाले ने फ़ोटो भेजी और LIVABLE ने जांची।`)}</p>`));return `<ol class="cv-line">${li.join('')}</ol>`}
 const no=last('still_open'),lim=d.limit;
 li.push(step(past?'done':'now',past&&k.official?L('Past the official limit','आधिकारिक सीमा बीत गई'):L('Waiting','इंतज़ार'),k.official?`<p>${L(`The official limit is ${X.daysText(k.days)}, until ${day(k.end)}.`,`आधिकारिक सीमा ${X.daysText(k.days)} है, ${day(k.end)} तक।`)}</p><p class="small">${X.src(t.city,k.src)}</p>`
  :`<p>${L(`Check after ${k.days} days, on ${day(k.end)}.`,`${k.days} दिन बाद देखें, ${day(k.end)} को।`)} ${sugg()}</p>${lim&&!t.official_on?`<p class="small">${lim.from==='helpline'?L(`Once the ${esc(e.name)} takes a complaint like this, its own limit is ${X.daysText(lim.days)}.`,`${esc(T(e,'name'))} ऐसी शिकायत ले ले, तो उसकी अपनी सीमा ${X.daysText(lim.days)} है।`):L(`Once ${esc(d.short)} takes it, its own limit is ${X.daysText(lim.days)}.`,`${esc(T(d,'short'))} इसे ले ले, तो उसकी अपनी सीमा ${X.daysText(lim.days)} है।`)} ${X.src(t.city,lim.source)}</p>`:''}`));
 const wait=t.after_on?`<p>${L(`You sent an after-photo on ${day(t.after_on)}. LIVABLE is checking it.`,`${day(t.after_on)} को बाद की फ़ोटो भेजी गई। LIVABLE इसे जांच रहा है।`)}</p>`:last('after_refused')?`<p>${L('LIVABLE could not accept the last after-photo. Take a clearer one of the same spot.','पिछली फ़ोटो स्वीकार नहीं हुई। उसी जगह की साफ फ़ोटो लें।')}</p>`:'';
 li.push(step(past?'now':'todo',L(`Day ${t.days}: is it fixed?`,`दिन ${t.days}: क्या ठीक हुआ?`),t.mine?`${wait}<div class="ar-more" role="group" aria-label="${L('Is it fixed?','क्या ठीक हुआ?')}"><label class="btn iv" for="tkAfter">${L('Yes, add a photo','हां, फ़ोटो जोड़ें')}</label><input class="sr" id="tkAfter" type="file" accept="image/jpeg,image/png,image/webp"><button type="button" class="btn" data-act="still_open">${L('No','नहीं')}</button><button type="button" class="btn" data-act="dept_closed">${L('No, but they say it is done','नहीं, पर वे कहते हैं हो गया')}</button></div>${no?`<p class="small">${L('Last “not fixed”:','पिछली बार “ठीक नहीं”:')} ${day(no.on)}</p>`:''}${numForm()}`
  :`${wait.replace('You sent an after-photo','An after-photo was sent')}<p>${L('Only the phone that sent this complaint can say it is fixed.','ठीक हुआ या नहीं, यह सिर्फ वही फ़ोन बता सकता है जिससे शिकायत भेजी गई।')}</p>`));
 if(t.official_to!=='cm'&&(mail||s))li.push(step(past?'now':'todo',L(`Not fixed: the ${esc(e.name)}`,`ठीक नहीं हुआ: ${esc(T(e,'name'))}`),past?helpline(d):`<p>${L(`${esc(e.phone)} gives you an official number.`,`${esc(e.phone)} से सरकारी नंबर मिलता है।`)}</p>`));
 const late=k.official?past:t.days>=RTI_AFTER;
 li.push(step(late?'now':'todo',L('Still open: ask in writing with an RTI','अब भी बाकी: RTI से लिखकर पूछें'),late?`<p>${k.official?L('The official limit has passed.','आधिकारिक सीमा बीत चुकी है।'):`${L(`Open for ${X.daysText(t.days)}.`,`${X.daysText(t.days)} से बाकी।`)} ${sugg()}`}</p>${letters(d)}`:`<p>${k.official?L(`After ${day(k.end)}, the draft appears here.`,`${day(k.end)} के बाद मसौदा यहाँ मिलेगा।`):L(`After ${RTI_AFTER} days, the draft appears here.`,`${RTI_AFTER} दिन बाद मसौदा यहाँ मिलेगा।`)} ${k.official?'':sugg()}</p>`));
 return `<ol class="cv-line">${li.join('')}</ol>`}

const metooKey='livable-metoo',me=()=>X.keep.get(metooKey).split(' ').includes(code);
function one(){
 $('tkT').textContent=X.need(t.need);$('tkL').textContent='';document.title=`${X.need(t.need)}, ${t.code} · LIVABLE`;
 if(t.status==='removed'){$('tkT').textContent=t.code;return box.innerHTML=`<p class="ar-row">${X.langBtn()}</p><section class="pn dkp"><h2>${status('removed')}</h2><p>${L(...(GONE[((t.events||[])[0]||{note:{}}).note.reason]||['LIVABLE removed this complaint.','LIVABLE ने यह शिकायत हटा दी।']))}</p></section>${lists()}`}
 const open=t.status!=='fixed',share=[`${X.need(t.need)}, ${X.place(t).replace(/&amp;/g,'&')}`,open?L(`Open for ${t.days<1?'less than a day':X.daysText(t.days)}. Same problem? Say “me too”:`,`${X.daysText(t.days)} से बाकी। आपके यहाँ भी? “मैं भी” बताएं:`):L(`Fixed after ${X.daysText(t.days)}:`,`${X.daysText(t.days)} में ठीक हुआ:`),X.url(t.code)].join('\n');
 box.innerHTML=`<p class="ar-row">${X.langBtn()}<a class="btn" href="/track">${L('My complaints','मेरी शिकायतें')}</a></p>
 <section class="pn ${open?'lav':'mint'} cv-top"><p><span class="pill">${status(t.status)}</span></p><p class="cv-big">${open?t.days<1?L('Registered today','आज दर्ज हुई'):L(`Open for ${X.daysText(t.days)}`,`${X.daysText(t.days)} से बाकी`):L(`Fixed in ${X.daysText(t.days)}`,`${X.daysText(t.days)} में ठीक`)}</p><p>${X.place(t)}, ${X.cityName(t.city)}</p><p>${t.code}</p>
  <p class="ar-more">${open&&!t.mine?`<button type="button" class="btn ink" id="tkMe"${me()?' disabled':''}>${me()?L('You said me too','आपने “मैं भी” बताया'):L('Still not fixed (me too)','अब भी ठीक नहीं (मैं भी)')}</button>`:''}<a class="btn" href="${X.wa(share)}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a><button type="button" class="btn" id="tkCopy">${L('Copy the link','लिंक कॉपी करें')}</button></p>
  <p>${t.metoo?L(`${t.metoo} ${t.metoo===1?'person says':'people say'} me too.`,`${t.metoo} लोगों ने “मैं भी” कहा।`):L('Nobody else has said me too yet.','अभी किसी और ने “मैं भी” नहीं कहा।')}</p></section>
 <p class="cv-msg cv-end" id="tkMsg" role="status">${esc(said)}</p>
 <section class="pn dkp"><h2>${L('Where it stands','अभी कहां है')}</h2>${timeline()}</section>
 ${open&&X.CFG.pushKey?`<section class="pn dkp"><h2>${L('Tell me when it changes','बदलाव होने पर बताएं')}</h2><p>${L('A message on this phone. No phone number or email needed.','इसी फ़ोन पर संदेश। फ़ोन नंबर या ईमेल नहीं चाहिए।')} ${/iphone|ipad|ipod/i.test(navigator.userAgent)&&!navigator.standalone?L('On an iPhone, first tap Share, then Add to Home Screen, and open LIVABLE from there.','iPhone पर पहले Share, फिर Add to Home Screen दबाएं, और LIVABLE वहां से खोलें।'):''}</p><p><button type="button" class="btn iv" id="tkPush">${L('Tell me','मुझे बताएं')}</button></p></section>`:''}
 <p class="small">${L('LIVABLE is not the government. “Fixed” counts only when the person who complained sends a photo and LIVABLE checks it.','LIVABLE सरकार नहीं है। “ठीक” तभी गिना जाता है जब शिकायत करने वाला फ़ोटो भेजे और LIVABLE जांच ले।')} <button type="button" class="linkb" id="tkBad">${L('Report abuse','गलत इस्तेमाल बताएं')}</button></p>
 <form class="cv-form" id="tkWhy" hidden novalidate><label for="tkWhyT">${L('What is wrong with this complaint?','इस शिकायत में क्या गलत है?')}</label><input class="cv-in" id="tkWhyT" maxlength="200"><button class="btn">${L('Send','भेजें')}</button></form>`}
const row=c=>{const s=c.live;return `<li class="pn dkp"><h3><a href="/track/${esc(c.code)}">${X.need(c.need)}</a></h3><p>${s?X.place(s):`${esc(c.area)} · ${esc(c.pin)}`}</p><p>${s?`<span class="pill">${status(s.status)}</span> ${s.status==='fixed'?L(`in ${X.daysText(s.days)}`,`${X.daysText(s.days)} में`):X.daysText(s.days)}`:c.gone?status('removed'):L('Could not check it just now.','अभी जांच नहीं हो सकी।')}</p><p class="small">${esc(c.code)}, ${day(c.on)}</p></li>`};
const lists=()=>`<form class="cv-form pn dkp" id="tkFind" novalidate><h2><label for="tkCode">${L('Have a code?','कोड है?')}</label></h2><div class="cv-find"><input class="cv-in" id="tkCode" autocomplete="off" autocapitalize="characters" placeholder="LIV-BPL-7K4M9Q" maxlength="20"><button class="btn iv">${L('Find','खोजें')}</button></div></form>`;
async function mine(){const l=X.mine();$('tkT').textContent=L('My complaints','मेरी शिकायतें');$('tkL').textContent=l.length?L('Kept on this phone only.','सिर्फ इसी फ़ोन पर रखी हैं।'):L('No complaint was sent from this phone.','इस फ़ोन से कोई शिकायत नहीं भेजी गई।');document.title=L('My complaints · LIVABLE','मेरी शिकायतें · LIVABLE');
 const show=()=>{box.innerHTML=`<p class="ar-row">${X.langBtn()}${X.open?`<a class="btn" href="/report">${L('Report a problem','समस्या की शिकायत करें')}</a>`:''}</p>${l.length?`<ul class="cv-cards">${l.map(row).join('')}</ul>`:''}${lists()}`};
 show();if(!l.length)return;
 try{const rows=await X.list({code:`in.(${l.map(c=>c.code).join(',')})`});for(const c of l){c.live=rows.find(r=>r.code===c.code);c.gone=!c.live}}catch(e){}
 if(!code)show()}
async function load(){
 document.documentElement.lang=L('en','hi');
 if(!code)return mine();
 $('tkT').textContent=code;box.innerHTML=`<p class="state">${L('Loading…','खुल रहा है…')}</p>`;
 try{t=await X.rpc('complaint_track',{p_code:code,p_owner:X.owner(code)});code=t.code;one();if(location.hash==='#abuse'&&$('tkBad'))$('tkBad').click()}
 catch(e){box.innerHTML=`<p class="ar-row">${X.langBtn()}</p><p role="alert">${X.wrong(e)}</p>${e.message==='not_found'?lists():`<p><button type="button" class="btn iv" id="tkRe">${L('Try again','फिर कोशिश करें')}</button></p>`}`}}
const act=async(f,b,ok,then)=>{const m=$('tkMsg');try{const r=await X.rpc(f,b);if(then)then();said=ok;await load();said='';const n=$('tkMsg');if(n)n.scrollIntoView({block:'center'});return r}catch(e){m.textContent=X.wrong(e);m.scrollIntoView({block:'center'})}};
const mine1=o=>({p_code:code,p_owner:X.owner(code),...o});

async function after(f){const m=$('tkMsg');m.scrollIntoView({block:'center'});m.textContent=L('Sending the photo…','फ़ोटो भेज रहे हैं…');
 try{const s=await P.prepare(f),r=await X.rpc('complaint_say',mine1({p_act:'after'}));await X.send(r.photo,s.blob);await act('complaint_say',mine1({p_act:'after_done'}),L('Photo sent. LIVABLE checks it, then marks it fixed.','फ़ोटो भेज दी गई। LIVABLE जांचकर इसे “ठीक” करेगा।'))}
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
 else if(b.id==='tkCopy')X.copy(b,X.url(code));
 else if('copy' in b.dataset)X.copy(b,b.previousElementSibling.value);
 else if(b.dataset.act)act('complaint_say',mine1({p_act:b.dataset.act}),b.dataset.act==='still_open'?L('Noted: not fixed. The next step is below.','दर्ज हुआ: ठीक नहीं। अगला कदम नीचे है।'):L('Noted: they say it is done, you say it is not.','दर्ज हुआ: वे कहते हैं हो गया, आप कहते हैं नहीं।'));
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
