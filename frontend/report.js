/* /report: the complaint form. Two photos, one line, one place. Everything is checked here first and again in the database (0032). */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,N=window.LIVABLE_NEEDS,P=window.LIVABLE_PHOTO,D=window.LIVABLE_NEARME,AREAS=window.LIVABLE_AREAS||{},box=document.getElementById('rp'),$=id=>document.getElementById(id),{L,esc}=X;
const ask=new URLSearchParams(location.search),CITIES=['bhopal','dehradun'];
let city=[ask.get('city'),X.keep.get('livable-city'),'bhopal'].find(c=>CITIES.includes(c));
// what the person gave so far; it survives a change of language
const F={shots:{},what:'',need:X.needs.includes(ask.get('need'))?ask.get('need'):'',picked:X.needs.includes(ask.get('need')),area:X.keep.get('livable-place-'+city).replace(/^\d{6}$/,''),pin:(X.keep.get('livable-place-'+city).match(/^\d{6}$/)||[''])[0],ward:0,name:'',named:false};
let ticket=null,busy=false;
const last=X.mine()[0];
const PIN={bhopal:/^46[23]\d{3}$/,dehradun:/^248\d{3}$/},TILES=['water','garbage','power','sewage','roads','streetlight'],MORE=['drainage','water_dirty','animals','other'];
const num=(n,t)=>`<h2><span class="cv-n" aria-hidden="true">${n}</span> ${t}</h2>`;
const shot=(id,t,tip)=>`<div class="cv-shot"><label class="cv-drop" for="f_${id}"><b>${t}</b><span>${tip}</span><span class="btn iv" aria-hidden="true">${L('Take or choose a photo','फ़ोटो लें या चुनें')}</span></label>
 <input class="sr" id="f_${id}" type="file" accept="image/jpeg,image/png,image/webp" data-shot="${id}" aria-describedby="m_${id}"><p class="cv-msg" id="m_${id}" role="status"></p></div>`;

// ---------- which office, read from the line typed
const read=t=>{const f=N.find(t),n=f.need;return n&&n.urgent?{urgent:n}:n&&X.needs.includes(n.id)&&!f.also.length&&n.id!=='municipal'?{need:n.id}:n&&!X.needs.includes(n.id)?{other:n}:{}};
function calls(n){const C=D.cities[city],s=D.national.find(x=>x.id==='erss-112'),em=C.services.find(x=>x.cat==='emergency'),ph=em.phones.filter(p=>/police|fire|ambulance/i.test(p.label));
 const hiL={Police:'पुलिस',Fire:'फायर ब्रिगेड',Ambulance:'एम्बुलेंस'},name=l=>{const k=Object.keys(hiL).find(x=>l.includes(x));return L(k,hiL[k])};
 return `<section class="pn alert ar-sos" id="cvSos" tabindex="-1"><h2>${L('This is an emergency. Call now.','यह इमरजेंसी है। अभी कॉल करें।')}</h2><a class="ar-big" href="tel:112" aria-label="${L('Call 1 1 2, emergency','1 1 2 पर कॉल करें, इमरजेंसी')}"><b>112</b><span>${L('Police, fire and ambulance','पुलिस, फायर ब्रिगेड, एम्बुलेंस')}</span></a>
 <p class="ar-more">${ph.map(p=>`<a class="btn" href="tel:${esc(p.n)}">${esc(name(p.label))} ${esc(p.n)}</a>`).join('')}</p><p>${L('This form is not for emergencies. Not one? Change what you wrote.','यह फ़ॉर्म इमरजेंसी के लिए नहीं है। इमरजेंसी नहीं है? अपनी बात बदलकर लिखें।')}</p>
 <p class="small">${X.link(s.src.url,s.src.name)}, ${X.link(em.src.url,em.src.name)}, ${L('checked','जांचा:')} ${X.day(em.checked)}</p></section>`}
function office(){const r=F.what.length>2?read(F.what):{};
 if(!F.picked)F.need=r.need||'';
 const e=$('cvOffice'),go=$('cvGo'),d=F.need&&X.dept(city,F.need);
 const html=r.urgent?calls(r.urgent):r.other&&!F.picked?`<p>${L(`LIVABLE’s form does not take “${esc(X.T(r.other,'name'))}”.`,`LIVABLE का फ़ॉर्म “${esc(X.T(r.other,'name'))}” नहीं लेता।`)} <a href="/nearme/${city}?need=${r.other.id}">${L('See who to call','किसे कॉल करें, देखें')}</a></p>${tiles()}`
  :F.need?`${N.risky(F.what)?`<p class="cv-warn">${L('Could someone get hurt? Call','किसी को चोट लग सकती है? कॉल करें')} <a class="btn" href="tel:112">112</a> ${L('first.','')}</p>`:''}<p class="ar-read"><span class="pill">${X.need(F.need)}</span> <span>${L('goes to','जाएगी:')} ${esc(X.T(d,'short'))}${d.sure==='official'?'':L(' (likely)',' (संभावित)')}</span> <button type="button" class="btn" data-need="">${L('Change','बदलें')}</button></p>`
  :F.what.length>2||F.picked===null?`<p id="cvAsk">${L('Which one is it?','इनमें से क्या है?')}</p>${tiles()}`:'';
 if(e.dataset.h!==html){e.innerHTML=html;e.dataset.h=html}
 go.disabled=!!r.urgent||busy;box.classList.toggle('cv-urgent',!!r.urgent)}
const tiles=()=>`<ul class="ar-tiles cv-tiles" aria-label="${L('Kinds of problem','समस्या के प्रकार')}">${TILES.map((n,i)=>`<li><button type="button" class="pn ${['lav','mint','','','lav','mint'][i]}" data-need="${n}"><b>${X.need(n)}</b></button></li>`).join('')}</ul><p class="ar-more">${MORE.map(n=>`<button type="button" class="btn" data-need="${n}">${X.need(n)}</button>`).join('')}</p>`;

// ---------- area and PIN to a ward, from LIVABLE's own lists. The person picks when it crosses wards; the page never does.
function spot(){const C=D.cities[city];if(!C.wards)return {wards:[]};
 const a=F.area&&N.place(F.area,C,AREAS[city]),p=/^\d{6}$/.test(F.pin)&&N.place(F.pin,C,AREAS[city]),both=a&&p?a.wards.filter(w=>p.wards.includes(w)):null;
 return {wards:both||(a||p||{wards:[]}).wards,odd:!!both&&!both.length}}
const zoneOf=w=>{const r=w&&D.cities[city].wards&&D.cities[city].wards.list.find(x=>x[0]===w);return r?r[1]:null};
function ward(){const s=spot(),e=$('cvWard');if(s.wards.length===1)F.ward=s.wards[0];else if(!s.wards.includes(F.ward))F.ward=0;
 const html=s.wards.length===1?`<p>${L('Likely','संभावित')} ${L('ward','वार्ड')} ${F.ward}, ${L('zone','ज़ोन')} ${zoneOf(F.ward)}</p>`
  :s.wards.length>1&&s.wards.length<9?`<p id="cvWl">${L('Know your ward? Pick it. You can skip this.','अपना वार्ड पता है? चुनें। छोड़ भी सकते हैं।')}</p><p class="ar-more" role="group" aria-labelledby="cvWl">${s.wards.map(w=>`<button type="button" class="btn${w===F.ward?' iv':''}" data-ward="${w}" aria-pressed="${w===F.ward}">${L('Ward','वार्ड')} ${w}</button>`).join('')}</p>`:'';
 if(e.innerHTML!==html)e.innerHTML=html}

const cities=()=>`<label class="sr" for="cvCity">${L('City','शहर')}</label><select id="cvCity">${CITIES.map(c=>`<option value="${c}"${c===city?' selected':''}>${X.cityName(c)}</option>`).join('')}</select>`;
function draw(){
 document.documentElement.lang=L('en','hi');document.title=L('Fix It: report a problem · LIVABLE','Fix It: समस्या की शिकायत · LIVABLE');
 $('rpT').innerHTML=X.NAME;
 $('rpL').textContent=X.sub()+' '+L('Two photos and one line. LIVABLE counts the days in public until the department fixes it, and helps you get an official number.','दो फ़ोटो और एक लाइन। LIVABLE विभाग के ठीक करने तक सबके सामने दिन गिनता है और सरकारी नंबर लेने में मदद करता है।');
if(X.open&&!X.on(city)){box.innerHTML=`<div class="ar-row">${X.langBtn()}${cities()}</div><section class="pn dkp"><h2>${L(`Coming soon in ${X.cityName(city)}`,`${X.cityName(city)} में जल्द`)}</h2><p>${L('The complaint form is open in Bhopal first. Until then, Around has the official number for your problem.','शिकायत फ़ॉर्म पहले भोपाल में खुल रहा है। तब तक Around पर आपकी समस्या का आधिकारिक नंबर है।')}</p><p><a class="btn iv" href="/nearme/${city}">${L('Open Around','Around खोलें')}</a></p></section>`;return}
 if(!X.open){box.innerHTML=`<p class="ar-row">${X.langBtn()}</p><section class="pn dkp"><h2>${L('Not open yet','अभी शुरू नहीं हुआ')}</h2><p>${L('This form is built and being tested. Until it opens, Around has the official number for your problem.','यह फ़ॉर्म बन चुका है और जांचा जा रहा है। शुरू होने तक Around पर आपकी समस्या का आधिकारिक नंबर है।')}</p><p><a class="btn iv" href="./">${L('Open Around','Around खोलें')}</a></p></section>`;return}
 box.innerHTML=`<div class="ar-row">${X.langBtn()}${cities()}<a class="btn ar-112s cv-112" href="tel:112">${L('Emergency 112','इमरजेंसी 112')}</a></div>
 ${last&&X.days(last.on,X.today())<3?`<section class="pn dkp"><p>${X.wrong({message:'too_soon'})}</p><p><a class="btn" href="/track">${L('My complaints','मेरी शिकायतें')}</a></p></section>`:''}
 <form id="cvForm" novalidate>
  <section class="pn dkp">${num(1,L('Two photos','दो फ़ोटो'))}<div class="cv-shots">${shot('photo',L('The problem','समस्या'),L('Show it clearly.','साफ दिखाएं।'))}${shot('place',L('The place','जगह'),L('A shop, gate or landmark nearby, so they can find it.','पास की दुकान, गेट या कोई पहचान, ताकि वे पहुंच सकें।'))}</div>
   <p class="small">${L('Only LIVABLE’s owner and, if it is sent, the department see your photos. They are never public. Location and phone details are removed on this phone, before sending. Try to keep people’s faces out.','फ़ोटो सिर्फ LIVABLE के मालिक और, भेजी जाए तो, विभाग देखता है। ये कभी सार्वजनिक नहीं होतीं। लोकेशन और फ़ोन की जानकारी भेजने से पहले इसी फ़ोन पर हटा दी जाती है। लोगों के चेहरे न आएं तो अच्छा।')}</p></section>
  <section class="pn dkp">${num(2,`<label for="cvWhat">${L('What’s wrong?','क्या समस्या है?')}</label>`)}<input class="cv-in" id="cvWhat" maxlength="140" autocomplete="off" value="${esc(F.what)}" placeholder="${L('Garbage not picked up for 5 days','5 दिन से कचरा नहीं उठा')}" aria-describedby="m_what"><div id="cvOffice" aria-live="polite"></div><p class="cv-msg" id="m_what" role="status"></p></section>
  <section class="pn dkp">${num(3,L('Where?','कहां?'))}<div class="cv-two"><p><label for="cvArea">${L('Area or colony','इलाका या कॉलोनी')}</label><input class="cv-in" id="cvArea" maxlength="60" autocomplete="off" value="${esc(F.area)}" placeholder="${city==='bhopal'?L('Kolar','कोलार'):L('Rajpur Road','राजपुर रोड')}"></p>
   <p><label for="cvPin">${L('PIN code','पिन कोड')}</label><input class="cv-in" id="cvPin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${esc(F.pin)}" placeholder="${city==='bhopal'?'462042':'248001'}"></p></div><div id="cvWard" aria-live="polite"></div><p class="cv-msg" id="m_where" role="status"></p></section>
  <fieldset class="pn dkp cv-who"><legend class="sr">${L('Your name','आपका नाम')}</legend>${num(4,L('Your name','आपका नाम'))}
   <label class="cv-r"><input type="radio" name="who" value=""${F.named?'':' checked'}> <span>${L('Stay anonymous','पहचान न बताएं')}</span></label><label class="cv-r"><input type="radio" name="who" value="1"${F.named?' checked':''}> <span>${L('Add my name for the department','विभाग के लिए अपना नाम जोड़ें')}</span></label>
   <p id="cvNameP"${F.named?'':' hidden'}><label for="cvName">${L('Name. Never shown publicly.','नाम। कभी सार्वजनिक नहीं होगा।')}</label><input class="cv-in" id="cvName" maxlength="60" autocomplete="name" value="${esc(F.name)}"></p></fieldset>
  <p class="cv-msg cv-end" id="m_all" role="alert"></p>
  <button class="btn iv cv-go" id="cvGo">${L('Send the complaint','शिकायत भेजें')}</button>
  <p class="small">${L('LIVABLE is not the government. One phone can send one complaint every 3 days.','LIVABLE सरकार नहीं है। एक फ़ोन से 3 दिन में एक शिकायत भेजी जा सकती है।')} <a href="/privacy#complaints">${L('What is stored','क्या रखा जाता है')}</a></p></form>`;
 for(const k in F.shots)thumb(k);office();ward()}
function thumb(k){const s=F.shots[k],d=box.querySelector(`[for=f_${k}]`);d.querySelectorAll('canvas').forEach(c=>c.remove());if(!s)return;
 s.canvas.setAttribute('role','img');s.canvas.setAttribute('aria-label',L('Your photo','आपकी फ़ोटो'));d.prepend(s.canvas);d.querySelector('.btn').textContent=L('Change photo','फ़ोटो बदलें')}
const say=(id,t,ok)=>{$(id).textContent=t||'';$(id).classList.toggle('ok',!!ok)};

async function take(t){const k=t.dataset.shot,f=t.files[0],o=F.shots[k==='photo'?'place':'photo'];if(!f)return;
 say('m_'+k,L('Checking the photo…','फ़ोटो जांच रहे हैं…'),1);delete F.shots[k];thumb(k);ticket=null;
 try{const s=await P.prepare(f);if(o&&P.same(o.look,s.look))throw new Error('twice');F.shots[k]=s;thumb(k);say('m_'+k,L('Photo is clear.','फ़ोटो साफ है।'),1)}
 catch(e){t.value='';say('m_'+k,e.message==='twice'?L('Both photos are the same. This one should show the place.','दोनों फ़ोटो एक जैसी हैं। एक में जगह दिखनी चाहिए।'):X.wrong(e))}}

// the first thing missing, said beside it, with the cursor put there
function check(){for(const m of ['m_what','m_where','m_all'])say(m);
 const no=(m,t,f)=>{say(m,t);$(f).focus();return false},C=X.cityName(city);
 for(const k of ['photo','place'])if(!F.shots[k])return no('m_'+k,L('This photo is needed.','यह फ़ोटो ज़रूरी है।'),'f_'+k);
 if(F.what.length<3)return no('m_what',L('Write it in one line.','एक लाइन में लिखें।'),'cvWhat');
 if(!F.need){F.picked=null;office();F.picked=false;return no('m_what',L('Pick the kind of problem.','समस्या का प्रकार चुनें।'),'cvWhat')}
 if(F.area.length<2)return no('m_where',L('Write your area or colony.','अपना इलाका या कॉलोनी लिखें।'),'cvArea');
 if(!PIN[city].test(F.pin))return no('m_where',L(`Write a ${C} PIN code, 6 digits.`,`${C} का 6 अंकों का पिन कोड लिखें।`),'cvPin');
 return true}
async function go(){if(busy||!check())return;busy=true;const b=$('cvGo'),step=t=>{b.disabled=true;b.textContent=t};
 try{
  if(!ticket){step(L('Sending…','भेज रहे हैं…'));ticket=await X.rpc('complaint_new',{p_city:city,p_need:F.need,p_what:F.what,p_area:F.area,p_pin:F.pin,p_device:X.device(),p_look:F.shots.photo.look,p_ward:F.ward||null,p_zone:zoneOf(F.ward),p_name:F.named&&F.name||null})}
  step(L('Sending photo 1 of 2…','फ़ोटो 1 भेज रहे हैं, कुल 2…'));await X.send(ticket.photo,F.shots.photo.blob);
  step(L('Sending photo 2 of 2…','फ़ोटो 2 भेज रहे हैं, कुल 2…'));await X.send(ticket.place,F.shots.place.blob);
  await X.rpc('complaint_done',{p_code:ticket.code,p_owner:ticket.owner,p_device:X.device()});
  done({code:ticket.code,owner:ticket.owner,city,need:F.need,area:F.area,pin:F.pin,what:F.what,on:X.today()})
 }catch(e){if(['not_found','bad_form','same_photo','upload'].includes(e.message))ticket=null;busy=false;b.disabled=false;b.textContent=L('Try again','फिर कोशिश करें');say('m_all',X.wrong(e))}}
function done(c){const kept=X.save(c),d=X.dept(c.city,c.need),mail=X.sends(c.city,c.need),cm=X.CH[c.city].escalation;
 const text=[`${X.need(c.need)}, ${c.area}, ${c.pin}`,`LIVABLE Fix It: ${c.code}`,L('Same problem? Say “me too”:','आपके यहाँ भी यही समस्या? “मैं भी” बताएं:'),X.url(c.code)].join('\n');
 $('rpT').textContent=L('Complaint registered','शिकायत दर्ज हो गई');$('rpL').textContent='';
 box.innerHTML=`<section class="pn mint cv-done" id="cvDone" tabindex="-1"><p>${L('Your code','आपका कोड')}</p><p class="cv-code">${c.code}</p><p>${kept?L('Saved on this phone.','इस फ़ोन पर रख लिया गया।'):L('This browser could not save it. Write the code down.','यह ब्राउज़र इसे नहीं रख सका। कोड लिख लें।')}</p>
  <p class="ar-more"><a class="btn ink" href="${X.wa(text)}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a><button type="button" class="btn" id="cvCopy">${L('Copy the code','कोड कॉपी करें')}</button></p></section>
  <section class="pn dkp"><h2>${L('What happens next','आगे क्या होगा')}</h2><p><b>${X.waits(c)}.</b> ${X.roles(c)}</p><p>${mail?L(`LIVABLE looks at it, then emails it to ${esc(d.short)} in the 6:30 pm list. The tracking page shows the date it went.`,`LIVABLE इसे देखने के बाद शाम 6:30 बजे की सूची में ${esc(X.T(d,'short'))} को ईमेल करेगा। भेजने की तारीख ट्रैकिंग पेज पर दिखेगी।`)
   :L(`LIVABLE does not email this kind of complaint yet. File on ${esc(cm.name)} ${esc(cm.phone)} to get an official number. The tracking page has the text ready.`,`LIVABLE इस तरह की शिकायत अभी ईमेल नहीं करता। सरकारी नंबर के लिए ${esc(X.T(cm,'name'))} ${esc(cm.phone)} पर दर्ज करें। लिखा हुआ संदेश ट्रैकिंग पेज पर है।`)}</p>
  <p>${L('This is registered with LIVABLE, not with the government. An official number makes it stronger, and you can add one on the tracking page.','यह LIVABLE के पास दर्ज है, सरकार के पास नहीं। सरकारी शिकायत नंबर से बात मज़बूत होती है, उसे ट्रैकिंग पेज पर जोड़ सकते हैं।')}</p><p><a class="btn iv" href="/track/${c.code}">${L('Track it','ट्रैक करें')}</a></p></section>`;
 $('cvCopy').onclick=e=>X.copy(e.target,c.code);scrollTo(0,0);$('cvDone').focus({preventScroll:true})}

box.addEventListener('submit',e=>{e.preventDefault();go()});
box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='cvLang'){X.flip();draw();$('cvLang').focus()}
 else if('need' in b.dataset){F.need=b.dataset.need;F.picked=!!F.need||null;office();if(!F.need)F.picked=false;ticket=null;const n=$('cvOffice').querySelector('button');if(n)n.focus()}
 else if(b.dataset.ward){F.ward=F.ward===+b.dataset.ward?0:+b.dataset.ward;ward();ticket=null;const n=box.querySelector(`[data-ward="${b.dataset.ward}"]`);if(n)n.focus()}});
box.addEventListener('input',e=>{const t=e.target;ticket=null;
 if(t.id==='cvWhat'){F.what=X.tidy(t.value);if(!F.what)F.picked=false;office()}
 else if(t.id==='cvArea'){F.area=X.tidy(t.value);ward()}
 else if(t.id==='cvPin'){F.pin=X.tidy(t.value);const c=CITIES.find(x=>PIN[x].test(F.pin));if(c&&c!==city){city=c;if(!X.on(c)){F.pin='';return draw()}$('cvCity').value=c;office()}ward()}
 else if(t.id==='cvName')F.name=X.tidy(t.value)});
box.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.shot)take(t);
 else if(t.id==='cvWhat'&&X.tidy(t.value)!==t.value.trim()){t.value=F.what;say('m_what',L('Phone numbers and emails are removed.','फ़ोन नंबर और ईमेल हटा दिए गए।'))}
 else if(t.id==='cvCity'){city=t.value;F.ward=0;ticket=null;draw()}
 else if(t.name==='who'){F.named=!!t.value;$('cvNameP').hidden=!F.named;ticket=null}});
draw();
})();
