/* /report: the complaint form, one thing per screen: what is wrong, a photo, where it is and send, then a receipt to share.
   Everything is checked here first and again in the database (0032). */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,N=window.LIVABLE_NEEDS,P=window.LIVABLE_PHOTO,D=window.LIVABLE_NEARME,AREAS=window.LIVABLE_AREAS||{},box=document.getElementById('rp'),$=id=>document.getElementById(id),{L,esc}=X;
const ask=new URLSearchParams(location.search),CITIES=['bhopal','dehradun'],TOUCH=matchMedia('(pointer:coarse)').matches;
let city=[ask.get('city'),X.keep.get('livable-city'),'bhopal'].find(c=>CITIES.includes(c));
// what the person gave so far; it survives going back a screen
const F={shots:{},what:'',show:false,map:'',mapOn:false,need:X.needs.includes(ask.get('need'))?ask.get('need'):'',picked:X.needs.includes(ask.get('need')),area:X.keep.get('livable-place-'+city).replace(/^\d{6}$/,''),pin:(X.keep.get('livable-place-'+city).match(/^\d{6}$/)||[''])[0],ward:0,name:'',named:false};
const held={}; // the photos as text, for a refresh
let ticket=null,busy=false,at=F.need?2:1,sent=false,near=0;
const last=X.mine()[0];
const PIN={bhopal:/^46[23]\d{3}$/,dehradun:/^248\d{3}$/};
// eight tiles hold all the kinds the database knows; a tile with more than one asks which on the last screen
const TILES=[
 {id:'garbage',en:'Garbage',hi:'कचरा',say:'Not picked up',say_hi:'कचरा नहीं उठा',art:'<path class="hi" d="M22 13V8c0-3 2-5 5-5h6c3 0 5 2 5 5v5h-5V8h-6v5z"/><rect x="4" y="13" width="52" height="9" rx="3"/><path d="M8 25h44l-4 39H12z"/><path class="lo" d="M18 32h3.500l1.500 22h-3.200zM28.300 32h3.400v22h-3.400zM38.500 32H42l-1.800 22H37z"/>'},
 {id:'roads',en:'Road',hi:'सड़क',say:'Broken or potholed',say_hi:'सड़क टूटी है',art:'<path d="M-6 43h31l2 6 4 2 1 4h13l2-5 4-1 2-6h17v26H-6z"/><g transform="translate(-1 5) rotate(17 24 26) scale(.9)"><path class="hi" d="M2 29c0-3 2-4 5-5l5-1 6-9c1-2 3-3 5-3h13c3 0 4 1 6 3l7 8 7 2c3 1 4 3 4 5v7H2z"/><path class="lo" d="M17 22l4-6c.6-1 1.500-1 2.500-1H28v7zM31 15h5c1 0 2 .3 3 1l5 6H31z"/><circle cx="14" cy="36" r="8"/><circle class="lo" cx="14" cy="36" r="3"/><circle cx="46" cy="37" r="8"/><circle class="lo" cx="46" cy="37" r="3"/></g>'},
 {id:'sewage',en:'Sewage, drain',hi:'सीवर, नाली',say:'Blocked or overflowing',say_hi:'नाली जाम',more:['sewage','drainage'],art:'<path d="M4 10h28a14 14 0 0 1 14 14v6h4v9H28v-9h4v-5a1 1 0 0 0-1-1H4z"/><path class="hi" d="M39 43v5" fill="none" stroke-width="5" stroke-linecap="round"/><path d="M4 56c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0v5H4z"/>'},
 {id:'water',en:'Water',hi:'पानी',say:'None, or dirty',say_hi:'पानी नहीं आया',more:['water','water_dirty'],art:'<path d="M20 6h20v6h-6v6h6a16 16 0 0 1 16 16v5H44v-4a4 4 0 0 0-4-4H6V18h20v-6h-6z"/><path class="hi" d="M50 45c4 5 6 8 6 10a6 6 0 0 1-12 0c0-2 2-5 6-10z" stroke="none"/>'},
 {id:'streetlight',en:'Streetlight',hi:'स्ट्रीट लाइट',say:'Not working',say_hi:'लाइट बंद है',art:'<path d="M9 64V22C9 10 16 5 27 5h6v6h-6c-8 0-11 3-11 11v42z"/><path d="M4 53h17v11H4z"/><path d="M30 4h14c7 0 11 4 12 10H30z"/><path class="hi" d="M34 16h19c-1 6-5 8.500-9.500 8.500S35 22 34 16z"/>'},
 {id:'power',en:'Electricity',hi:'बिजली',say:'No power',say_hi:'बिजली नहीं है',art:'<path d="M37 1L10 37h17l-5 26 29-38H33z"/><path class="hi" d="M50 44l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>'},
 {id:'animals',en:'Stray animals',hi:'आवारा जानवर',say:'Dogs or cattle',say_hi:'आवारा कुत्ते',art:'<ellipse cx="13" cy="29" rx="7" ry="9"/><ellipse cx="26" cy="15" rx="7" ry="10"/><ellipse class="hi" cx="42" cy="16" rx="7" ry="10"/><ellipse cx="54" cy="31" rx="7" ry="9"/><path d="M33 31c10 0 20 14 20 23 0 6-5 8-9 7-5-1-8-2-11-2s-6 1-11 2c-4 1-9-1-9-7 0-9 10-23 20-23z"/>'},
 {id:'other',en:'Other',hi:'कुछ और',say:'Something else',say_hi:'कुछ और खराब है',more:['other','power','animals'],art:'<path d="M27 5h10l-1.500 18.500L52 13l5 8.700L40 30l17 8.300-5 8.700-15.500-10.500L37 55H27l1.500-18.500L13 47l-5-8.700L25 30 8 21.700 13 13l15.500 10.500z"/>'}];
const OTHER=TILES[TILES.length-1],tile=()=>TILES.find(t=>t.id===F.need)||TILES.find(t=>(t.more||[]).includes(F.need))||OTHER; // municipal sits under Other
const art=t=>`<svg class="fx-art" viewBox="0 0 64 64" aria-hidden="true">${t.art}</svg>`;
const kept=()=>last&&X.days(last.on,X.today())<3;

// ---------- which office, read from the line typed
const read=t=>{const f=N.find(t),n=f.need;return n&&n.urgent?{urgent:n}:n&&X.needs.includes(n.id)&&!f.also.length&&n.id!=='municipal'?{need:n.id}:n&&!X.needs.includes(n.id)?{other:n}:{}};
function calls(n){const C=D.cities[city],s=D.national.find(x=>x.id==='erss-112'),em=(C.services||[]).find(x=>x.cat==='emergency'),ph=(em?em.phones:[]).filter(p=>/police|fire|ambulance/i.test(p.label));
 const hiL={Police:'पुलिस',Fire:'फायर ब्रिगेड',Ambulance:'एम्बुलेंस'},name=l=>{const k=Object.keys(hiL).find(x=>l.includes(x));return L(k,hiL[k])};
 return `<section class="pn alert ar-sos" id="cvSos" tabindex="-1"><h2>${L('This is an emergency. Call now.','यह इमरजेंसी है। अभी कॉल करें।')}</h2><a class="ar-big" href="tel:112" aria-label="${L('Call 1 1 2, emergency','1 1 2 पर कॉल करें, इमरजेंसी')}"><b>112</b><span>${L('Police, fire and ambulance','पुलिस, फायर ब्रिगेड, एम्बुलेंस')}</span></a>
 <p class="ar-more">${ph.map(p=>`<a class="btn" href="tel:${esc(p.n)}">${esc(name(p.label))} ${esc(p.n)}</a>`).join('')}</p><p>${L('This form is not for emergencies. Not one? Change what you wrote.','यह फ़ॉर्म इमरजेंसी के लिए नहीं है। इमरजेंसी नहीं है? अपनी बात बदलकर लिखें।')}</p>
 <p class="small">${X.link(s.src.url,s.src.name)}, ${em?X.link(em.src.url,em.src.name)+', ':''}${L('checked','जांचा:')} ${X.day((em||s).checked)}</p></section>`}
// The tile decides. Only under "Other" can the line change the kind, until the person picks one there.
function office(){const e=$('cvOffice');if(!e)return;const r=F.what.length>2?read(F.what):{};
 if(!F.picked)F.need=r.need||'other';
 const d=X.dept(city,F.need),t=tile(),more=(F.picked?t:OTHER).more||[];
 const html=r.urgent?calls(r.urgent):r.other&&!F.picked?`<p>${L(`This form does not take “${esc(X.T(r.other,'name'))}”.`,`यह फ़ॉर्म “${esc(X.T(r.other,'name'))}” नहीं लेता।`)} <a href="/nearme/${city}?need=${r.other.id}">${L('See who to call','किसे कॉल करें, देखें')}</a></p>`
  :`${more.length?`<div class="fx-pick" role="group" aria-label="${L('Which one is it?','इनमें से क्या है?')}">${[...new Set([...more,F.need])].map(n=>`<button type="button" class="btn${n===F.need?' ink':''}" data-kind="${n}" aria-pressed="${n===F.need}">${X.need(n)}</button>`).join('')}</div>`:''}<p>${L('Goes to','जाएगी:')} <b>${esc(X.T(d,'short'))}</b>${d.sure==='official'?'':L(' (likely)',' (संभावित)')}</p>${N.risky(F.what)?`<p><b>${L('Could someone get hurt? Call','किसी को चोट लग सकती है? कॉल करें')} <a href="tel:112">112</a>${L(' first.','')}</b></p>`:''}`;
 if(e.dataset.h!==html){e.innerHTML=html;e.dataset.h=html}
 $('cvGo').disabled=!!r.urgent||busy;box.classList.toggle('cv-urgent',!!r.urgent)}

// ---------- area and PIN to a ward, from LIVABLE's own lists. The person picks when it crosses wards; the page never does.
function spot(){const C=D.cities[city];if(!C.wards)return {wards:[]};
 const a=F.area&&N.place(F.area,C,AREAS[city]),p=/^\d{6}$/.test(F.pin)&&N.place(F.pin,C,AREAS[city]),both=a&&p?a.wards.filter(w=>p.wards.includes(w)):null;
 return {wards:both||(a||p||{wards:[]}).wards,odd:!!both&&!both.length}}
const zoneOf=w=>{const r=w&&D.cities[city].wards&&D.cities[city].wards.list.find(x=>x[0]===w);return r?r[1]:null};
function ward(){const s=spot(),e=$('cvWard');if(!e)return;if(s.wards.length===1)F.ward=s.wards[0];else if(!s.wards.includes(F.ward)&&!(near&&F.ward===near))F.ward=0;
 // the phone's place gives a ward; several PIN codes can share one, so the person says which
 const pins=near&&!F.pin?Object.entries(AREAS[city].pins.list).filter(([,p])=>p[0].includes(near)).map(([p])=>p):[];
 const html=pins.length?`<p id="cvPl">${L('Which PIN code is yours?','आपका पिन कोड कौन सा है?')}</p><p class="fx-pick" role="group" aria-labelledby="cvPl">${pins.map(p=>`<button type="button" class="btn" data-pin="${p}">${p}</button>`).join('')}</p>`
  :F.ward&&(s.wards.length===1||F.ward===near)?`<p>${L('Likely','संभावित')} ${L('ward','वार्ड')} ${F.ward}, ${L('zone','ज़ोन')} ${zoneOf(F.ward)}</p>`
  :s.wards.length>1&&s.wards.length<9?`<p id="cvWl">${L('Know your ward? You can skip this.','अपना वार्ड पता है? छोड़ भी सकते हैं।')}</p><p class="fx-pick" role="group" aria-labelledby="cvWl">${s.wards.map(w=>`<button type="button" class="btn${w===F.ward?' ink':''}" data-ward="${w}" aria-pressed="${w===F.ward}" aria-label="${L('Ward','वार्ड')} ${w}">${w}</button>`).join('')}</p>`:'';
 if(e.innerHTML!==html)e.innerHTML=html;dup()}
// "Use my location": worked out on this phone against LIVABLE's own ward map. LIVABLE never gets the position; it stays on this phone only when the person ticks the map link.
const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
// the page carries Bhopal's numbers; Dehradun's are fetched when that is the city. Without them the emergency card still shows 112
const cityData=()=>!X.on(city)||D.cities[city].services?Promise.resolve():add('nearme-data/dehradun.js').catch(()=>{});
async function here(b){b.disabled=true;say('m_where',L('Finding your area…','आपका इलाका ढूंढ रहे हैं…'),1);
 try{const [p]=await Promise.all([new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:15000,maximumAge:60000})),add('map-data.js'),add('map-places.js')]);
  const M=window.LIVABLE_MAP,[x0,y0,x1,y1]=M.bounds,{latitude:a,longitude:o,accuracy}=p.coords,c=document.createElement('canvas').getContext('2d');
  const w=accuracy<=500&&M.wards.find(w=>c.isPointInPath(new Path2D(w.d),(o-x0)/(x1-x0)*M.w,(y1-a)/(y1-y0)*M.h));if(!w)throw new Error('outside');
  const far=q=>Math.hypot((q.lat-a)*111,(q.lon-o)*102),n=window.LIVABLE_MAP_PLACES.places.filter(q=>far(q)<1).sort((q,r)=>far(q)-far(r))[0]; // km at Bhopal's latitude
  near=w.n;F.map=`https://maps.google.com/?q=${a.toFixed(5)},${o.toFixed(5)}`;$('cvMapP').hidden=false;F.ward=w.n;F.pin='';F.area=n?n.name:'';ticket=null;$('cvArea').value=F.area;$('cvPin').value='';
  const pins=Object.entries(AREAS.bhopal.pins.list).filter(([,q])=>q[0].includes(near));if(pins.length===1)$('cvPin').value=F.pin=pins[0][0];
  ward();say('m_where',n?L('Close to you. Change it if it’s wrong.','आपके पास। गलत हो तो बदलें।'):L('Ward found. Add your area.','वार्ड मिल गया। अपना इलाका लिखें।'),1);if(!n)$('cvArea').focus()}
 catch(e){say('m_where',e.code===1?L('Location is off. Type your area.','लोकेशन बंद है। अपना इलाका लिखें।'):L('Could not find it. Type your area.','नहीं मिला। अपना इलाका लिखें।'))}
 b.disabled=false}

// ---------- the same problem nearby, already on LIVABLE: joining it says more than a second report
let asked='';
async function dup(){const e=$('cvDup');if(!e||!F.need||!PIN[city].test(F.pin))return void(e&&(e.innerHTML=''));const key=F.need+F.pin;asked=key;let r=[];
 try{r=await X.list({city:'eq.'+city,need:'eq.'+F.need,pin:'eq.'+F.pin,status:'neq.fixed',order:'made_on.desc',limit:5})}catch(x){return}
 if(asked!==key||!$('cvDup'))return;const w=F.ward?r.filter(c=>!c.ward||c.ward===F.ward):r;
 $('cvDup').innerHTML=w.length?`<section class="pn cream fx-dup"><h2>${L('Already reported near you','आपके पास पहले से दर्ज')}</h2><p>${L('The same one? Join it instead of reporting again.','यही समस्या है? दोबारा लिखने की जगह इसी से जुड़ें।')}</p><ul>${w.slice(0,3).map(c=>`<li><p><a href="/track/${esc(c.code)}">${X.need(c.need)}, ${X.place(c)}</a><br>${c.days<1?L('Reported today','आज दर्ज'):L(`Open for ${X.daysText(c.days)}`,`${X.daysText(c.days)} से बाकी`)}${c.metoo?`, ${L(`${c.metoo} joined`,`${c.metoo} जुड़े`)}`:''}</p><button type="button" class="btn ink" data-join="${esc(c.code)}">${L('I face this too','मुझे भी यही समस्या है')}</button></li>`).join('')}</ul></section>`:'';
 if(w.length)X.tally('near')}
async function join(b){b.disabled=true;try{await X.rpc('complaint_metoo',{p_code:b.dataset.join,p_device:X.device()});const k='livable-metoo';X.keep.set(k,`${X.keep.get(k)} ${b.dataset.join}`.trim());X.tally('joined');location.href='/track/'+b.dataset.join}
 catch(e){b.disabled=false;say(at===2?'m_photo':'m_where',X.wrong(e))}}
// speech to text by the phone's own browser, where it has it (in Chrome, Google's service does it). LIVABLE never gets the sound.
const SPEAK=window.SpeechRecognition||window.webkitSpeechRecognition;
function speak(b){const r=new SPEAK(),was=b.textContent;r.lang=L('en-IN','hi-IN');r.onresult=e=>{const t=$('cvWhat');t.value=X.tidy(e.results[0][0].transcript).slice(0,140);t.dispatchEvent(new Event('input',{bubbles:true}))};r.onerror=()=>say('m_what',L('Could not hear that. Type it instead.','सुनाई नहीं दिया। लिखकर बताएं।'));
 r.onend=()=>{b.disabled=false;b.textContent=was};b.disabled=true;b.textContent=L('Listening…','सुन रहे हैं…');r.start()}

// ---------- the screens
const top=back=>`<div class="fx-bar" role="progressbar" aria-label="${L('Steps','चरण')}" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${at}"><i class="fx-p${at}"></i></div><div class="fx-top">${back?`<button type="button" class="btn" id="cvBack"><span aria-hidden="true">←</span> ${L('Back','वापस')}</button>`:`<p class="bk"><a class="btn" href="/${L('','hi/')}"><span aria-hidden="true">←</span> ${L('Back','वापस')}</a></p>`}<span>${X.cityName(city)}</span></div>`;
const shut=(h,p,href)=>`<div class="fx-top"><b>${L('Report a problem','समस्या बताएं')}</b><span>${X.cityName(city)}</span></div><h1 id="fxH" tabindex="-1">${h}</h1><section class="pn"><p>${p}</p><p><a class="btn ink" href="${href}">${L('See who to call','किसे कॉल करें, देखें')}</a></p></section>`;
const one=()=>`${top()}<h1 id="fxH" tabindex="-1">${L('What’s wrong?','क्या खराब है?')}</h1>
 ${kept()?`<p class="fx-note">${L('One complaint every 3 days from a phone.','एक फ़ोन से 3 दिन में एक शिकायत।')} <a href="/track">${L('See yours','अपनी देखें')}</a></p>`:''}
 <ul class="fx-tiles">${TILES.map(t=>`<li><button type="button" class="pn dkp" data-need="${t.id}"><b>${L(t.en,t.hi)}</b><span>${L(t.say,t.say_hi)}</span>${art(t)}</button></li>`).join('')}</ul>
 <p class="fx-sos">${L('Someone in danger? Do not file here.','किसी की जान को खतरा है? यहाँ न लिखें।')} <a href="tel:112">${L('Call 112','112 पर कॉल करें')}</a></p>`;
const SHOT={photo:()=>[L('The problem','समस्या'),L('Show it clearly','साफ दिखाएं')],place:()=>[L('The place','जगह'),L('A shop, gate or landmark. Optional','दुकान, गेट या कोई पहचान। ज़रूरी नहीं')]};
// the inputs stay for the whole screen, so a tap on a tile can open the camera at once
const input=k=>`<input hidden id="f_${k}" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" data-shot="${k}"><input hidden id="g_${k}" type="file" accept="image/jpeg,image/png,image/webp" data-shot="${k}">`;
const thumb=k=>`<figure class="fx-shot" data-thumb="${k}"><figcaption>${SHOT[k]()[0]}</figcaption><button type="button" class="btn" data-open="f_${k}" aria-label="${L('Retake','फिर से लें')}: ${SHOT[k]()[0]}">${L('Retake','फिर से लें')}</button></figure>`;
const two=()=>`${top(1)}<h1 id="fxH" tabindex="-1">${L('Show it.','दिखाएं।')}</h1><div id="cvDup" aria-live="polite"></div><div id="fxCam">${input('photo')}${input('place')}<div id="fxShots" class="fx-shots"></div><p class="cv-msg" id="m_photo" role="status"></p><p class="cv-msg" id="m_place" role="status"></p></div>
 <p class="fx-priv">${L('Nobody sees it in public unless you say yes.','आपकी हां के बिना इसे कोई और नहीं देखता।')} <button type="button" id="cvInfo" aria-label="${L('Who sees my photos?','मेरी फ़ोटो कौन देखता है?')}">ⓘ</button></p>
 <div class="fx-go" id="fxNext" hidden><button type="button" class="btn iv cv-go" id="cvNext">${L('Next','आगे')}</button></div>
 <dialog class="fx-sheet" id="fxSheet" aria-labelledby="fxSt"><h2 id="fxSt">${L('Who sees my photo?','मेरी फ़ोटो कौन देखता है?')}</h2><p>${L('Cloudflare’s AI looks at a small copy to see if it shows the problem, and keeps nothing. Then LIVABLE’s owner checks it. It goes on the public page only if you tick the box on the last screen. This phone removes the location and phone details before sending. Try to keep faces out.','Cloudflare का AI एक छोटी कॉपी देखकर बताता है कि समस्या दिखती है या नहीं, और कुछ नहीं रखता। फिर LIVABLE के मालिक जांचते हैं। यह सार्वजनिक पेज पर तभी दिखती है जब आप आखिरी स्क्रीन पर हां कहें। लोकेशन और फ़ोन की जानकारी भेजने से पहले इसी फ़ोन पर हटती है। चेहरे न आएं तो अच्छा।')} <a href="/privacy#complaints">${L('What is stored','क्या रखा जाता है')}</a></p><form method="dialog"><button class="btn ink">${L('Got it','ठीक है')}</button></form></dialog>`;
function shots(){const e=$('fxShots'),k=!F.shots.photo?'photo':'';
 e.innerHTML=k?`<div class="pn fx-cam"><button type="button" class="fx-shoot" data-open="f_${k}"><b>${SHOT[k]()[0]}</b><span>${SHOT[k]()[1]}</span><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M23 12l-4 7H9a5 5 0 0 0-5 5v26a5 5 0 0 0 5 5h46a5 5 0 0 0 5-5V24a5 5 0 0 0-5-5H45l-4-7z"/><circle class="hi" cx="32" cy="36" r="11" stroke="none"/></svg><i>${TOUCH?L('Open camera','कैमरा खोलें'):L('Choose a photo','फ़ोटो चुनें')}</i></button>${TOUCH?`<button type="button" class="fx-pickp" data-open="g_${k}">${L('Choose from phone','फ़ोन से चुनें')}</button>`:''}</div>`
  :thumb('photo')+(F.shots.place?thumb('place'):`<button type="button" class="btn fx-more" data-open="f_place">${L('Add a photo of the place (optional)','जगह की फ़ोटो भी जोड़ें (ज़रूरी नहीं)')}</button>`);
 e.classList.toggle('both',!!F.shots.place);$('fxNext').hidden=!!k;pics();dup()}
const pics=()=>box.querySelectorAll('[data-thumb]').forEach(f=>{const s=F.shots[f.dataset.thumb];if(!s)return;s.canvas.setAttribute('role','img');s.canvas.setAttribute('aria-label',f.querySelector('figcaption').textContent);f.prepend(s.canvas)});
const three=()=>{const t=tile();return `${top(1)}<h1 id="fxH" tabindex="-1">${L('Send it.','भेजें।')}</h1>
 <form id="cvForm" novalidate><section class="pn fx-card"><div class="pn cream fx-what">${art(t)}<b>${L(t.en,t.hi)}</b><button type="button" class="btn" id="cvChange">${L('Change','बदलें')}</button></div><div id="cvOffice" aria-live="polite"></div>
  <div class="fx-shots${F.shots.place?' both':''}">${thumb('photo')}${F.shots.place?thumb('place'):''}</div>${input('photo')}${input('place')}<p class="cv-msg" id="m_photo" role="status"></p><p class="cv-msg" id="m_place" role="status"></p>
  <div class="fx-where"><p><label for="cvArea">${L('Area','इलाका')}</label><input class="cv-in" id="cvArea" maxlength="60" autocomplete="off" value="${esc(F.area)}" placeholder="${city==='bhopal'?L('Kolar','कोलार'):L('Rajpur Road','राजपुर रोड')}"></p>
   <p><label for="cvPin">${L('PIN code','पिन कोड')}</label><input class="cv-in" id="cvPin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${esc(F.pin)}" placeholder="${city==='bhopal'?'462042':'248001'}"></p></div>
  ${city==='bhopal'&&navigator.geolocation?`<button type="button" class="btn fx-here" id="cvHere">${L('Use my location','मेरी लोकेशन लें')}</button>`:''}<p class="cv-msg" id="m_where" role="status"></p><p class="fx-tick" id="cvMapP"${F.map?'':' hidden'}><input type="checkbox" id="cvMap"${F.mapOn?' checked':''}><label for="cvMap">${L('Put a map link in the messages I send. It stays on this phone and is never on the public page.','मेरे भेजे संदेशों में नक्शे का लिंक जोड़ें। यह इसी फ़ोन पर रहता है, सार्वजनिक पेज पर कभी नहीं।')}</label></p><div id="cvWard" aria-live="polite"></div><div id="cvDup" aria-live="polite"></div>
  <p><label for="cvWhat">${L('What is wrong, in one line','क्या हुआ है, एक लाइन में')} <span id="cvOpt"></span></label><span class="fx-say"><input class="cv-in" id="cvWhat" maxlength="140" autocomplete="off" value="${esc(F.what)}" placeholder="${L('Not picked up for 5 days','5 दिन से नहीं उठा')}" aria-describedby="m_what">${SPEAK?`<button type="button" class="btn" id="cvMic" aria-label="${L('Say it instead of typing','लिखने की जगह बोलें')}">${L('Speak','बोलें')}</button>`:''}</span></p><p class="cv-msg" id="m_what" role="status"></p>
  <p class="fx-tick"><input type="checkbox" id="cvShow"${F.show?' checked':''}><label for="cvShow">${L('Show my photo on the public page, once LIVABLE has looked at it. I can take it down later.','LIVABLE के देखने के बाद मेरी फ़ोटो सार्वजनिक पेज पर दिखाएं। मैं इसे बाद में हटा सकता/सकती हूं।')}</label></p>
  <p class="fx-anon"><label for="cvAnon">${L('Stay anonymous','पहचान न बताएं')}</label><input type="checkbox" role="switch" id="cvAnon"${F.named?'':' checked'}></p>
  <p id="cvNameP"${F.named?'':' hidden'}><label for="cvName">${L('Name. Only LIVABLE and the department see it','नाम। सिर्फ LIVABLE और विभाग देखते हैं')}</label><input class="cv-in" id="cvName" maxlength="60" autocomplete="name" value="${esc(F.name)}"></p></section>
  <div id="cvHuman"></div><div class="fx-go"><p class="cv-msg cv-end" id="m_all" role="alert"></p><button class="btn iv cv-go" id="cvGo">${L('Send','भेजें')}</button></div></form>`};
const opt=()=>{const e=$('cvOpt');if(e)e.textContent=F.need==='other'?L('(say what it is)','(क्या है, लिखें)'):L('(optional)','(ज़रूरी नहीं)')};
function draw(focus){
 document.documentElement.lang=L('en','hi');X.say();document.title=L('Report a civic problem in Bhopal · LIVABLE','भोपाल में समस्या बताएं · LIVABLE');
 if(city==='dehradun'&&(!X.open||!X.on(city))){
  document.title=L('Dehradun contacts · LIVABLE','देहरादून के ज़रूरी नंबर · LIVABLE');
  const around=document.querySelector('.nav .ic-ar');
  if(around)around.closest('a').href=L('/nearme/dehradun','/nearme/dehradun?hi=1');
  box.className='';
  box.innerHTML=shut(L('Reporting is closed in Dehradun.','देहरादून में अभी शिकायत दर्ज नहीं होती।'),
   L('For Dehradun, call the water, power or municipal office directly.','देहरादून में जल संस्थान, बिजली दफ्तर या नगर निगम को सीधे कॉल करें।'),L('/dehradun/contacts','/hi/dehradun/contacts'));
  return
 }
 if(!X.open||!X.on(city)){box.className='';box.innerHTML=X.open?shut(L(`Coming soon in ${X.cityName(city)}.`,`${X.cityName(city)} में जल्द।`),L('Bhopal is first. LIVABLE has the official numbers for your city.','पहले भोपाल। आपके शहर के आधिकारिक नंबर LIVABLE पर हैं।'),`/nearme/${city}`):shut(L('Not open yet.','अभी शुरू नहीं हुआ।'),L('Until then, LIVABLE has the official number for your problem.','तब तक आपके शहर के आधिकारिक नंबर LIVABLE पर हैं।'),'./');return}
 if(at>1&&!F.need)at=1;if(at>2&&!F.shots.photo)at=2;
 box.className='fx-s'+at;box.innerHTML=[one,two,three][at-1]();
 X.tally(['start','photo','check'][at-1]);
 if(at===2)shots();if(at===3){pics();office();opt();ward()}
 if(focus){scrollTo(0,0);$('fxH').focus({preventScroll:true})}}
const go=n=>{at=n;history.pushState({at:n},'');draw(1)};
addEventListener('popstate',e=>{if(sent||busy)return;at=e.state&&e.state.at||(ask.get('need')?2:1);draw(1)});
const say=(id,t,ok)=>{const e=$(id);if(!e)return;e.textContent=t||'';e.classList.toggle('ok',!!ok)};

async function take(t){const k=t.dataset.shot,f=t.files[0],need=F.need,o=F.shots[k==='photo'?'place':'photo'];if(!f)return;
 say('m_'+k,L('Checking the photo…','फ़ोटो जांच रहे हैं…'),1);ticket=null;
 try{const s=await P.prepare(f);if(o&&P.same(o.look,s.look))throw new Error('twice');const m=await P.belongs(s,need,k);if(need!==F.need)return;if(m==='no')throw new Error('other');F.shots[k]=s;const rd=new FileReader();rd.onload=()=>{held[k]=rd.result};rd.readAsDataURL(s.blob);if(at===2)shots();else pics0(k);
  say('m_'+k,m==='unsure'&&k==='photo'?L('Hard to see the problem in this one. A clearer photo helps.','इसमें समस्या साफ नहीं दिख रही। साफ फ़ोटो से मदद मिलेगी।'):'',1);
  }
 catch(e){t.value='';say('m_'+k,e.message==='other'?k==='photo'?L(`This does not look like “${X.need(need)}”. Take a photo of the problem.`,`यह “${X.need(need)}” जैसी नहीं लगती। समस्या की फ़ोटो लें।`):L('This does not look like a place. Take a shop, gate or street nearby.','यह कोई जगह नहीं लगती। पास की दुकान, गेट या सड़क की फ़ोटो लें।'):e.message==='twice'?L('Same photo twice. This one should show the place.','दोनों फ़ोटो एक जैसी हैं। एक में जगह दिखनी चाहिए।'):X.wrong(e))}}
const pics0=k=>{box.querySelectorAll(`[data-thumb=${k}] canvas`).forEach(c=>c.remove());pics()};

// the first thing missing, said beside it, with the cursor put there
function check(){for(const m of ['m_what','m_where','m_all'])say(m);
 const no=(m,t,f)=>{say(m,t);$(f).focus();return false},C=X.cityName(city);
 if(F.area.length<2)return no('m_where',L('Write your area or colony.','अपना इलाका या कॉलोनी लिखें।'),'cvArea');
 if(!PIN[city].test(F.pin))return no('m_where',L(`Write a ${C} PIN code, 6 digits.`,`${C} का 6 अंकों का पिन कोड लिखें।`),'cvPin');
 if(F.what.length<3&&(F.what||F.need==='other'))return no('m_what',L('Write it in one line.','एक लाइन में लिखें।'),'cvWhat');
 return true}
// Cloudflare Turnstile, loaded only when somebody sends: usually nothing shows, sometimes a box to tick. A pass works once, so each try asks for its own; the database checks it (0037).
async function human(){if(!window.turnstile)await add('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').catch(()=>{throw new Error('human_down')});
 const e=$('cvHuman');e.textContent='';const d=e.appendChild(document.createElement('div'));
 return new Promise((ok,no)=>{const fail=()=>{no(new Error('human'));return true};turnstile.render(d,{sitekey:X.CFG.turnstileKey,action:'fixit',appearance:'interaction-only',callback:t=>{say('m_all');ok(t)},'before-interactive-callback':()=>{say('m_all',L('Tick the box to send.','भेजने के लिए बॉक्स पर टिक करें।'),1);e.scrollIntoView({block:'center'})},'error-callback':fail,'timeout-callback':fail,'unsupported-callback':fail})})}
async function send(){if(busy||!check())return;busy=true;const b=$('cvGo'),step=t=>{b.disabled=true;b.textContent=t},what=F.what||X.need(F.need); // the database wants a line; with no note, the kind of problem is the line
 try{
  if(!ticket){step(L('Sending…','भेज रहे हैं…'));const c={p_city:city,p_need:F.need,p_what:what,p_area:F.area,p_pin:F.pin,p_device:X.device(),p_look:F.shots.photo.look,p_ward:F.ward||null,p_zone:zoneOf(F.ward),p_name:F.named&&F.name||null,p_show:F.show};
   ticket=await X.rpc('complaint_new',{p_human:await human(),...c})}
  step(L('Sending the photo…','फ़ोटो भेज रहे हैं…'));await X.send(ticket.photo,F.shots.photo.blob);if(F.shots.place)await X.send(ticket.place,F.shots.place.blob);
  await X.rpc('complaint_done',{p_code:ticket.code,p_owner:ticket.owner,p_device:X.device()});
  done({code:ticket.code,owner:ticket.owner,city,need:F.need,area:F.area,pin:F.pin,what,on:X.today(),...(F.mapOn&&F.map?{map:F.map}:{})})
 }catch(e){if(['not_found','bad_form','same_photo','upload'].includes(e.message))ticket=null;busy=false;b.disabled=false;b.textContent=L('Try again','फिर कोशिश करें');say('m_all',X.wrong(e))}}
let receipt;
function done(c){
 sent=true;X.tally('sent');
 receipt={c,saved:X.save(c),when:new Date()};
 showReceipt(receipt)
}
function showReceipt({c,saved,when}){
 const d=X.dept(c.city,c.need),mail=X.sends(c.city,c.need),cm=X.CH[c.city].escalation;
 const time=new Intl.DateTimeFormat(L('en-IN','hi-IN'),{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(when);
 box.className='fx-done';box.innerHTML=`<section class="fx-print" id="cvDone" tabindex="-1" aria-label="${L('Complaint registered','शिकायत दर्ज हो गई')}">${X.slip(c,{head:`<h1>${L('Registered','दर्ज हो गई')}</h1>`,
   rows:[[L('Area','इलाका'),`${esc(c.area)}, ${esc(c.pin)}`],[L('Date','तारीख'),`${X.day(c.on)}, <span class="sl-time">${time}</span>`],[L('Photo','फ़ोटो'),F.show?L('public after a check','जांच के बाद सार्वजनिक'):L('not public','सार्वजनिक नहीं')],[L('Status','स्थिति'),X.waits(c)]],sum:X.need(c.need)})}</section>
  ${saved?'':`<p class="fx-note">${L('This browser could not save it. Take a screenshot.','यह ब्राउज़र इसे नहीं रख सका। स्क्रीनशॉट ले लें।')}</p>`}
  <p class="fx-next">${L('This case now has its own public page:','इस शिकायत का अपना सार्वजनिक पेज है:')}<br><a href="/track/${c.code}">livable.today/track/${c.code}</a></p>
  <div class="fx-acts"><a class="btn iv" href="/track/${c.code}">${L('Next: send it to the office','आगे: दफ्तर को भेजें')}</a><a class="btn" id="cvWa" href="${X.wa(X.ask(c))}" target="_blank" rel="noopener">${L('Ask neighbours on WhatsApp','WhatsApp पर पड़ोसियों से कहें')}</a><button type="button" class="btn" data-link="${c.code}">${L('Copy the link','लिंक कॉपी करें')}</button></div>
  <p class="fx-next">${mail?L(`LIVABLE checks it and emails ${esc(d.short)} at 6:30 pm.`,`LIVABLE इसे जांचकर शाम 6:30 बजे ${esc(X.T(d,'short'))} को ईमेल करेगा।`):L(`LIVABLE has not filed this with the government. The case page has the message to send, and helps you get an official number from ${esc(cm.phone)}.`,`LIVABLE ने इसे सरकार के पास दर्ज नहीं किया है। शिकायत के पेज पर भेजने का संदेश है, और ${esc(cm.phone)} से सरकारी नंबर लेने में मदद।`)}</p>`;
 scrollTo(0,0);$('cvDone').focus({preventScroll:true})}

box.addEventListener('click',e=>{if(e.target.closest('#cvWa'))X.tally('share','whatsapp')});
box.addEventListener('submit',e=>{if(e.target.id!=='cvForm')return;e.preventDefault();send()});
box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;
 if(b.dataset.need){const same=tile().id===b.dataset.need&&F.need;if(!same){delete F.shots.photo;F.need=b.dataset.need;F.picked=F.need!=='other';ticket=null}
  go(F.shots.photo?3:2);if(at===2&&TOUCH&&!F.shots.photo)$('f_photo').click()}
 else if(b.dataset.kind){F.need=b.dataset.kind;F.picked=true;ticket=null;office();opt();box.querySelector(`[data-kind="${F.need}"]`).focus()}
 else if(b.dataset.link){X.tally('share','other');X.copy(b,X.url(b.dataset.link))}
 else if(b.dataset.join)join(b);
 else if(b.id==='cvMic')speak(b);
 else if(b.dataset.open)$(b.dataset.open).click();
 else if(b.id==='cvNext')go(3);
 else if(b.id==='cvBack'){if(history.state&&history.state.at===at)history.back();else{at--;draw(1)}}
 else if(b.id==='cvChange')go(1);
 else if(b.id==='cvInfo')$('fxSheet').showModal();
 else if(b.id==='cvHere')here(b);
 else if(b.dataset.pin){F.pin=$('cvPin').value=b.dataset.pin;ticket=null;ward();$('cvPin').focus()}
 else if(b.dataset.ward){F.ward=F.ward===+b.dataset.ward?0:+b.dataset.ward;ward();ticket=null;const n=box.querySelector(`[data-ward="${b.dataset.ward}"]`);if(n)n.focus()}});
box.addEventListener('input',e=>{const t=e.target;if(t.type==='file')return;ticket=null;
 if(t.id==='cvWhat'){F.what=X.tidy(t.value);office();opt()}
 else if(t.id==='cvArea'){F.area=X.tidy(t.value);near=0;ward()}
 else if(t.id==='cvPin'){F.pin=X.tidy(t.value);const c=CITIES.find(x=>PIN[x].test(F.pin));if(c&&c!==city){city=c;near=0;if(!X.on(c)){F.pin='';return draw(1)}cityData().then(office)}ward()}
 else if(t.id==='cvName')F.name=X.tidy(t.value)});
box.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.shot)take(t);
 else if(t.id==='cvWhat'&&X.tidy(t.value)!==t.value.trim()){t.value=F.what;say('m_what',L('Phone numbers and emails are removed.','फ़ोन नंबर और ईमेल हटा दिए गए।'))}
 else if(t.id==='cvShow'){F.show=t.checked;ticket=null}
 else if(t.id==='cvMap')F.mapOn=t.checked;
 else if(t.id==='cvAnon'){F.named=!t.checked;$('cvNameP').hidden=!F.named;ticket=null;if(F.named)$('cvName').focus()}});
// A refresh returns to the same screen with the same answers and photos. Kept for this tab only, until it is sent or the tab is closed.
const DRAFT='livable-draft',put=o=>{try{sessionStorage.setItem(DRAFT,JSON.stringify(o));return true}catch(e){return false}};
addEventListener('pagehide',()=>{if(sent)return sessionStorage.removeItem(DRAFT);const d={city,at,y:scrollY,f:{...F,shots:{}}};if(!put({...d,held}))put(d)}); // no room for the photos: the words alone
async function back(){let d=null;try{const n=performance.getEntriesByType('navigation')[0];if(n&&n.type!=='navigate')d=JSON.parse(sessionStorage.getItem(DRAFT))}catch(e){}
 if(!d)return;if(CITIES.includes(d.city))city=d.city;Object.assign(F,d.f);at=d.at;
 for(const [k,u] of Object.entries(d.held||{}))try{const b=new Blob([Uint8Array.from(atob(u.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'});F.shots[k]={...await P.prepare(b),blob:b};held[k]=u}catch(e){}
 return d.y}
// The language switch redraws from the existing form state. Never submit or save a receipt twice.
box.insertAdjacentHTML('afterend',X.langBtn());
$('cvLang').addEventListener('click',()=>{
 if(busy&&!sent)return;
 X.flip();
 const u=new URL(location.href);
 if(X.hi)u.searchParams.set('hi','1');else u.searchParams.delete('hi');
 history.replaceState(history.state,'',u);
 document.documentElement.lang=L('en','hi');
 if(receipt)showReceipt(receipt);else draw();
 $('hdLang').focus({preventScroll:true})
});
back().then(y=>cityData().then(()=>{draw();if(y)scrollTo(0,y)}));
})();
