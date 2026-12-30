/* Shared by the complaint pages: report, track, the city's open problems, the monthly report and admin (docs/complaints.md).
   What stays on this phone: "livable-mine", the complaints sent from here with the secret that lets this phone say "fixed", and "livable-device",
   a random mark made here, sent only to hold the limits (one complaint in 3 days, one "me too"). LIVABLE's database keeps a scramble of it, not the mark. */
'use strict';
(()=>{
const CFG=window.LIVABLE_CONFIG||{},CH=window.LIVABLE_CHANNELS||{},SV=(window.LIVABLE_SERVICES||{needs:{}}).needs;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
// a page the server wrote in Hindi (?hi) stays in Hindi
const X={hi:/[?&]hi\b/.test(location.search)||keep.get('livable-lang')==='hi',esc,keep,CFG,CH};
const L=X.L=(en,h)=>X.hi?h:en,T=X.T=(o,k)=>X.hi&&o[k+'_hi']||o[k];
X.flip=()=>{X.hi=!X.hi;keep.set('livable-lang',X.hi?'hi':'');X.say()};
X.say=()=>window.LIVABLE_SAY&&LIVABLE_SAY(X.hi); // the menu, in the page's language
// not shown: the header's language link presses it (config.js)
X.langBtn=()=>`<button type="button" class="btn" id="cvLang" hidden lang="${L('hi','en')}">${L('हिंदी','English')}</button>`;
X.today=()=>new Date(Date.now()+198e5).toISOString().slice(0,10); // the date in India
X.day=v=>/^\d{4}-\d\d-\d\d/.test(v||'')?new Intl.DateTimeFormat(L('en-IN','hi-IN'),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.parse(v.slice(0,10))):esc(v);
X.days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
X.daysText=n=>n<1?L('today','आज'):n===1?L('1 day','1 दिन'):`${n} ${L('days','दिन')}`;
X.safe=u=>/^https:\/\//i.test(u||'')?u:'';
X.plain=h=>String(h).replace(/&amp;/g,'&').replace(/&#39;/g,"'");
X.tally=(w,s)=>window.LIVABLE_TALLY&&LIVABLE_TALLY(w,s); // config.js
X.link=(u,t)=>X.safe(u)?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t);
X.cityName=c=>c==='dehradun'?L('Dehradun','देहरादून'):L('Bhopal','भोपाल');
// what each kind of complaint is called on a public card
const SAY={water:['No water','पानी नहीं आ रहा'],water_dirty:['Dirty water in the tap','नल में गंदा पानी'],sewage:['Sewer overflowing','सीवर उफन रहा है'],garbage:['Garbage piled up','कचरा जमा है'],drainage:['Water standing on the road','सड़क पर पानी भरा है'],
 roads:['Broken road','सड़क टूटी है'],streetlight:['Street light not working','स्ट्रीट लाइट बंद है'],power:['Power supply problem','बिजली की समस्या'],animals:['Stray animals','आवारा जानवर'],other:['Public space problem','सार्वजनिक जगह की समस्या'],municipal:['Municipal problem','नगर निगम की समस्या']};
X.needs=Object.keys(SAY);X.need=n=>SAY[n]?L(...SAY[n]):esc(n);X.needIn=(n,l)=>SAY[n][l==='hi'?1:0];
X.dept=(city,need)=>{const c=CH[city],n=c&&c.needs[need];return n?{id:n.dept,...c.departments[n.dept],...{sure:n.status,limit:n.limit}}:null};
// does LIVABLE email this kind of complaint? Only what the city's channels.json lists under "sending", to an official address
X.sends=(city,need)=>{const c=CH[city],d=X.dept(city,need);return !!d&&c.sending.includes(need)&&d.email.status==='official'};
X.on=city=>(CFG.reportCities||[]).includes(city); // the form is offered in this city
X.OPEN='in.(registered,sent,escalated)';
X.src=(city,id)=>{const s=(CH[city]||{sources:{}}).sources[id];return s?`${X.link(s.url,s.name)}, ${L('checked','जांचा:')} ${X.day(s.checked)}`:''};
X.place=c=>[c.area&&esc(c.area).replace(/(^|\s)([a-z])/g,(m,a,b)=>a+b.toUpperCase()),esc(c.pin),c.ward&&`${L('Ward','वार्ड')} ${+c.ward}`].filter(Boolean).join(' · ');
X.rpc=async(f,b)=>{let r;
 try{r=await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${f}`,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),headers:{apikey:CFG.supabaseAnonKey,'Content-Type':'application/json',...X.auth},body:JSON.stringify(b)})}catch(e){throw new Error('network')}
 const t=await r.text(),j=t?JSON.parse(t):null;if(!r.ok)throw new Error(j&&j.message||'network');return j};
// a public view, read with ordinary filters: {city:'eq.bhopal', order:'days.desc'}
X.list=async(q,view='public_complaints')=>{const u=new URL(CFG.supabaseUrl+'/rest/v1/'+view);for(const [k,v] of Object.entries(q))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{apikey:CFG.supabaseAnonKey},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error('network');return r.json()};
// A photo goes to the private bucket under the random name the database gave. "Already there" means an earlier try got through.
X.send=async(name,blob)=>{let r;
 try{r=await fetch(`${CFG.supabaseUrl}/storage/v1/object/complaints/${name}`,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(90000),headers:{apikey:CFG.supabaseAnonKey,'Content-Type':'image/jpeg','x-upsert':'false'},body:blob})}catch(e){throw new Error('network')}
 if(!r.ok&&!/duplicate|already exists/i.test(await r.text()))throw new Error('upload')};
X.device=()=>{let d=keep.get('livable-device');if(!/^[0-9a-f]{64}$/.test(d)){d=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');keep.set('livable-device',d)}return d};
X.mine=()=>{try{return JSON.parse(keep.get('livable-mine')||'[]').filter(c=>c&&/^LIV-/.test(c.code))}catch(e){return []}};
X.save=c=>{keep.set('livable-mine',JSON.stringify([c,...X.mine().filter(x=>x.code!==c.code)]));return X.mine().some(x=>x.code===c.code)};
X.drop=code=>{const l=X.mine().filter(x=>x.code!==code);keep.set('livable-mine',l.length?JSON.stringify(l):'')};
X.owner=code=>(X.mine().find(x=>x.code===code)||{}).owner||null;
X.tidy=t=>String(t).replace(/[०-९]/g,d=>d.charCodeAt(0)-0x966).replace(/[^\s@]+@[^\s@]+/g,L('[removed]','[हटाया]')).replace(/\+?\d(?:[\s().-]*\d){7,}/g,L('[removed]','[हटाया]')).replace(/\s+/g,' ').trim(); // phone numbers and emails; the database does it again
// one complaint as everyone sees it: words only, never a photo or what the person typed

// whose job it is. LIVABLE only tracks, so an open complaint waits for the department, and says so when nobody official has it yet
X.waits=c=>{const d=X.dept(c.city,c.need);if(!d)return '';const n=esc(T(d,'short')),who=d.sure==='likely'?L(`${n}, the likely department`,`${n} (संभावित विभाग)`):n;
 return c.status==='fixed'?L(`Responsible department: ${who}`,`ज़िम्मेदार विभाग: ${who}`):c.status==='closed'?L(`Marked closed by ${n}, not confirmed`,`${n} ने बंद बताई, पुष्टि नहीं`):`${L(`Waiting for ${who}`,`${who} का इंतज़ार`)}${c.sent_on||c.official_on?'':L('. Not sent to them yet','। उन्हें अभी नहीं भेजी गई')}`};
// the same office in two words, for a receipt
X.fixer=c=>{const d=X.dept(c.city,c.need);if(!d)return '';const n=esc(T(d,'short'));return d.sure==='likely'?L(`${n} (likely)`,`${n} (संभावित)`):n};
X.roles=c=>{const d=X.dept(c.city,c.need);return d?L(`LIVABLE tracks this. ${esc(d.short)} has to fix it.`,`LIVABLE नज़र रखता है। ठीक करना ${esc(T(d,'short'))} का काम है।`):''};
// bars drawn from the code's own letters, for the look of a till receipt; not made to be scanned
X.bars=code=>{let x=0,s='';for(const c of code.replace(/-/g,''))for(let i=0;i<4;i++){const w=1+(c.charCodeAt(0)>>i&1)*2;s+=`<rect x="${x}" width="${w}" height="30"/>`;x+=w+2-(c.charCodeAt(0)>>i+2&1)}return `<svg class="sl-bars" viewBox="0 0 ${x} 30" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`};
// the receipt: after sending, on the tracking page and, smaller, on the board. One paper, so people know it again. rows: [[what, value HTML]]
X.slip=(c,o)=>`<div class="slip"><p class="sl-top"><b>LIVABLE<sup aria-hidden="true">*</sup></b><span>${L('Public case','सार्वजनिक शिकायत')} · ${X.cityName(c.city)}</span></p>${o.head}<dl>${o.rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="sl-sum">${o.sum}</p>${X.bars(c.code)}<p class="cv-code">${esc(c.code)}</p><p class="sl-fine">${L('Registered with LIVABLE, not the government','LIVABLE के पास दर्ज, सरकार के पास नहीं')}</p></div>`;
X.card=c=>`<li class="cv-card"><div class="slip"><h3><a href="/track/${esc(c.code)}${X.hi?'?hi':''}">${X.need(c.need)}</a></h3><p>${X.place(c)}</p><p class="sl-sum">${c.status==='fixed'?L(`Fixed in ${X.daysText(c.days)}`,`${X.daysText(c.days)} में ठीक`):c.days<1?L('Today','आज'):X.daysText(c.days)}</p><p class="cv-wait4">${X.waits(c)}</p>${c.metoo?`<p>${L(`${c.metoo} ${c.metoo===1?'neighbour':'neighbours'} joined`,`${c.metoo} पड़ोसी जुड़े`)}</p>`:''}${c.closed_on&&c.status!=='fixed'?`<p>${L(`Marked closed by ${esc(X.dept(c.city,c.need).short)}, later reported still open`,`${esc(T(X.dept(c.city,c.need),'short'))} ने बंद बताई, बाद में फिर खुली बताई गई`)}</p>`:''}${X.bars(c.code)}<p class="sl-fine">${esc(c.code)}</p><p class="sl-fine"><a class="sl-bad" href="/track/${esc(c.code)}#abuse">${L('Report abuse','गलत इस्तेमाल बताएं')}</a></p></div></li>`;
// the monthly counts (public_receipts), in words
X.month=m=>new Intl.DateTimeFormat(L('en-IN','hi-IN'),{month:'long',year:'numeric',timeZone:'UTC'}).format(Date.parse(m));
X.counts=(n,over)=>[[over?L('Open when the month ended','महीने के अंत में खुली'):L('Open now','अभी खुली'),n.open],[L('New','नई'),n.new],[L('Fixed (resident-confirmed)','ठीक (नागरिकों ने पुष्टि की)'),n.fixed],[L('Closed by department (not confirmed)','विभाग ने बंद बताई (पुष्टि नहीं)'),n.closed],[L('No update','कोई खबर नहीं'),n.no_update],[L('Median days to fix','ठीक होने में मध्यिका दिन'),n.median??'–'],
 ...(n.late_of?[[L('Fixed within the official limit','आधिकारिक सीमा में ठीक'),`${n.late_of-n.late} / ${n.late_of}, ${Math.round(100*(n.late_of-n.late)/n.late_of)}%`]]:[])];
X.marked=n=>L(`Marked closed by department: ${n.marked}. Residents later reported it still open: ${n.reopened}.`,`विभाग ने बंद बताई: ${n.marked}। बाद में नागरिकों ने फिर खुली बताई: ${n.reopened}।`);
X.tiles=(n,over)=>`<dl class="cv-counts">${X.counts(n,over).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${n.marked||n.reopened||over?`<p>${X.marked(n)}</p>`:''}`;
X.few=()=>L('Not enough reports yet','अभी पर्याप्त शिकायतें नहीं');
// the list of cases on /track: the server draws it (functions/track/index.js), so its order and place are plain links and a form
X.find=(at='')=>`<form class="cv-form" id="tkFind" method="get" action="/track"><label for="tkCode">${L('Have a case code?','शिकायत का कोड है?')}</label><div class="cv-find"><input class="cv-in" id="tkCode" name="code" autocomplete="off" autocapitalize="characters" placeholder="LIV-BPL-7K4M9Q" maxlength="20" required>${X.hi?'<input type="hidden" name="hi" value="1">':''}<button class="btn iv">${L('Open','खोलें')}</button></div></form>`;
X.board=(open,fixed,o)=>{const q=x=>'/track?'+[o.at&&`at=${o.at}`,x,X.hi&&'hi=1'].filter(Boolean).join('&amp;'),tab=(on,h,s)=>`<a class="btn${on?' iv':''}"${on?' aria-current="true"':''} href="${h}">${s}</a>`;
 return `<form class="cv-bar" method="get" action="/track"><p><label class="sr" for="wkAt">${L('PIN code or ward number','पिन कोड या वार्ड नंबर')}</label><input class="cv-in" id="wkAt" name="at" inputmode="numeric" pattern="[0-9]{1,2}|[0-9]{6}" maxlength="6" autocomplete="off" value="${esc(o.at)}" placeholder="${L('PIN or ward','पिन या वार्ड')}"></p>${X.hi?'<input type="hidden" name="hi" value="1">':''}<button class="btn">${L('Show','दिखाएं')}</button>${tab(!o.newest,q(''),L('Oldest first','सबसे पुरानी पहले'))}${tab(o.newest,q('sort=new'),L('Newest first','सबसे नई पहले'))}</form>
 ${open.length?`<ul class="cv-board">${open.map(X.card).join('')}</ul>`:`<p class="cv-none">${o.at?L('No open case here on LIVABLE. That does not mean there is no problem.','यहाँ LIVABLE पर कोई खुली शिकायत नहीं। इसका मतलब यह नहीं कि समस्या नहीं है।'):L('No open case right now.','अभी कोई खुली शिकायत नहीं है।')} <a class="btn iv" href="/report">${L('Report a problem','समस्या बताएं')}</a></p>`}
 <h2>${L('Verified fixed','ठीक, पुष्टि हुई')}</h2>${fixed.length?`<ul class="cv-board">${fixed.map(X.card).join('')}</ul>`:`<p>${L('None yet. A case is listed here only after LIVABLE has checked a photo of the repair, or two residents confirm it.','अभी कोई नहीं। शिकायत यहाँ तभी आती है जब LIVABLE मरम्मत की फ़ोटो जांच ले, या दो नागरिक पुष्टि करें।')}</p>`}`};
// under every set of counts: how they are made, and where a department can answer
X.note=()=>`<p class="small">${L('Only complaints made on LIVABLE, not all complaints in the city. “Fixed” needs an after-photo or two people. “No update” does not mean not fixed. Wards and departments show figures from 20 complaints a month.','सिर्फ LIVABLE पर दर्ज शिकायतें, शहर की सभी नहीं। “ठीक” के लिए बाद की फ़ोटो या दो लोग चाहिए। “कोई खबर नहीं” का मतलब “ठीक नहीं” नहीं है। वार्ड और विभाग के आंकड़े महीने की 20 शिकायतों से दिखते हैं।')} ${X.how()}.<br>${CFG.correctionsEmail?L(`Departments can send corrections to <a href="mailto:${esc(CFG.correctionsEmail)}">${esc(CFG.correctionsEmail)}</a>; we publish them.`,`विभाग सुधार <a href="mailto:${esc(CFG.correctionsEmail)}">${esc(CFG.correctionsEmail)}</a> पर भेज सकते हैं; हम उन्हें प्रकाशित करते हैं।`):L('Departments can send corrections through the <a href="/corrections">Corrections page</a>; we publish them.','विभाग <a href="/corrections">सुधार पेज</a> से सुधार भेज सकते हैं; हम उन्हें प्रकाशित करते हैं।')}</p>`;
X.how=()=>`<a href="/methodology#complaints">${L('How this is counted','यह कैसे गिना जाता है')}</a>`;
X.info=(id,t,h)=>window.LIVABLE_INFO(id,t,h,X.hi);
X.wrong=e=>({enough:L('This connection has already reported on this complaint 3 times today, so this one was not counted.','इस कनेक्शन से आज इस शिकायत पर 3 बार बताया जा चुका है, इसलिए यह नहीं गिना गया।'),too_soon:L('This phone sent a complaint in the last 3 days. One phone can send one every 3 days. You can still say “me too” on other complaints.','इस फ़ोन से पिछले 3 दिन में एक शिकायत जा चुकी है। एक फ़ोन से 3 दिन में एक ही शिकायत भेजी जा सकती है। दूसरी शिकायतों पर “मैं भी” बता सकते हैं।'),
 busy:L('Too many from this connection today. Try again tomorrow, or on another network.','इस कनेक्शन से आज बहुत ज़्यादा भेजा जा चुका है। कल या किसी दूसरे नेटवर्क से कोशिश करें।'),
 same_photo:L('This photo is already on a recent complaint. Take a new one.','यह फ़ोटो पहले से एक हाल की शिकायत में है। नई फ़ोटो लें।'),bad_form:L('Something in the form is not right. Check the area and PIN code.','फ़ॉर्म में कुछ ठीक नहीं है। इलाका और पिन कोड देखें।'),
 human:L('Could not confirm you are not a bot. Try again.','पक्का नहीं हो सका कि आप बॉट नहीं हैं। फिर कोशिश करें।'),human_down:L('The bot check is not working right now. Try again later.','बॉट की जांच अभी काम नहीं कर रही। थोड़ी देर बाद कोशिश करें।'),
 not_place:L('This does not look like the place. Take a photo of the same spot.','यह वह जगह नहीं लगती। उसी जगह की फ़ोटो लें।'),photo_missing:L('A photo did not arrive. Try again.','एक फ़ोटो नहीं पहुंची। फिर कोशिश करें।'),not_found:L('No complaint has this code.','इस कोड की कोई शिकायत नहीं है।'),not_yours:L('Only the phone that sent this complaint can do that.','यह सिर्फ वही फ़ोन कर सकता है जिससे शिकायत भेजी गई थी।'),
 closed:L('This complaint is closed.','यह शिकायत बंद हो चुकी है।'),upload:L('A photo could not be sent. Try again.','एक फ़ोटो नहीं भेजी जा सकी। फिर कोशिश करें।'),
 blurry:L('Photo is blurry, please retake.','फ़ोटो धुंधली है, फिर से लें।'),small:L('Photo is too small. Use the camera.','फ़ोटो बहुत छोटी है। कैमरे से लें।'),unreadable:L('This photo could not be read. Take a new one.','यह फ़ोटो नहीं खुल सकी। नई लें।')}
 [e.message]||L('Could not reach LIVABLE. Check your connection and try again.','LIVABLE तक नहीं पहुंच सके। इंटरनेट देखें और फिर कोशिश करें।'));
// the neighbours who said "me too", towards LIVABLE's own goal of 5. The goal is ours and has no official weight, and "me too" is one browser, not a checked neighbour.
X.GOAL=5;
X.ask=c=>[`${X.need(c.need)}, ${X.plain(X.place(c))}`,c.metoo?L(`${c.metoo} ${c.metoo===1?'neighbour has':'neighbours have'} joined.`,`${c.metoo} पड़ोसी जुड़े।`):'',L('Do you have this problem too? Open the link and tap “I face this too”. No login:','आपके यहाँ भी यही समस्या है? लिंक खोलकर “मुझे भी यही समस्या है” दबाएं। लॉगिन नहीं चाहिए:'),`${X.url(c.code)}?from=wa`].filter(Boolean).join('\n');
X.wa=t=>`https://wa.me/?text=${encodeURIComponent(t)}`;
X.url=code=>`https://livable.today/track/${code}`;
X.copy=(b,t)=>(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{b.textContent=L('Copied','कॉपी हो गया')},()=>{b.textContent=t});
X.open=!!CFG.reportOpen||/[?&]try\b/.test(location.search)||keep.get('livable-try')==='1'; // closed to the public until config.js opens it; ?try lets the owner test the real thing
if(/[?&]try\b/.test(location.search))keep.set('livable-try','1');
window.LIVABLE_CIVIC=X;
})();
