/* /track: the complaints this phone sent. /track/<code>: one complaint, step by step, for anyone with the link (docs/complaints.md).
   Only the phone that sent it can say "fixed", "not fixed" or add an official number: it holds the secret the database asks for. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,P=window.LIVABLE_PHOTO,box=document.getElementById('tk'),$=id=>document.getElementById(id),{L,esc,day}=X,N=window.LIVABLE_NEEDS;
let code=((/\/track\/([^/]+)/.exec(location.pathname)||[])[1]||new URLSearchParams(location.search).get('code')||'').toUpperCase(),t=null,said='';
const C=window.LIVABLE_CASE,G=window.LIVABLE_LADDER,plain=h=>h.replace(/&amp;/g,'&');
const mineOf=()=>X.mine().find(c=>c.code===code);
const tapKey='livable-fixed',metooKey='livable-metoo',has=k=>X.keep.get(k).split(' ').includes(code),put=k=>X.keep.set(k,`${X.keep.get(k)} ${code}`.trim());
// a picture of the public record for a Story: public words only, made on the phone
const card=()=>LIVABLE_CARD({kick:`${L('Public case','सार्वजनिक शिकायत')} · ${X.cityName(t.city)}`,title:`${X.need(t.need)}, ${plain(X.place(t))}`,big:t.days<1?L('Reported today','आज दर्ज हुई'):L(`Open ${X.daysText(t.days)}`,`${X.daysText(t.days)} से बाकी`),
 rows:[[L('Status','स्थिति'),plain(C.status(t))],[L('Neighbours joined','पड़ोसी जुड़े'),`${+t.metoo||0}`]],label:L(`Citizen submitted. Registered with LIVABLE, not the government. As of ${day(X.today())}.`,`नागरिक ने बताया। LIVABLE के पास दर्ज, सरकार के पास नहीं। ${day(X.today())} तक।`),
 note:L('Same problem? Join here:','आपके यहाँ भी? यहाँ जुड़ें:'),url:X.url(t.code),file:t.code,text:X.ask(t)});
function one(){
 $('tkT').textContent=t.status==='removed'?t.code:X.need(t.need);$('tkL').textContent='';document.title=t.status==='removed'?t.code:C.head(t).title;
 box.innerHTML=`${X.langBtn()}<p class="ar-row"><a class="btn" href="/track">${L('My slips','मेरी पर्चियां')}</a></p>${C.html(t,{today:X.today(),me:has(metooKey),tapped:has(tapKey),mine:t.mine?mineOf():null,push:X.CFG.pushKey,said})}${t.status==='removed'?lists():''}`}
// a slip: what this phone keeps, on paper. One mark for every day it has waited, 60 at most.
const paper=h=>`<li><i class="slot"></i><div class="out"><div class="paper">${h}</div></div></li>`,ticks=n=>n>0?`<p class="ticks" aria-hidden="true">${'<i></i>'.repeat(Math.min(n,60))}</p>`:'';
const row=c=>{const s=c.live,n=s?s.days:X.days(c.on,X.today());return paper(`<h3><a href="/track/${esc(c.code)}${X.hi?'?hi':''}">${X.need(c.need)}</a></h3><p>${s?X.place(s):`${esc(c.area)} · ${esc(c.pin)}`}</p>${s&&s.status!=='fixed'&&s.status!=='removed'?ticks(n):''}<p class="cv-wait4">${s&&s.status!=='removed'?X.waits(s):''}</p><p>${s?`<b>${C.status(s)}</b>, ${X.daysText(s.days)}`:c.gone?L('Removed','हटाई गई'):L('Could not check it just now.','अभी जांच नहीं हो सकी।')}</p><p class="small">${esc(c.code)}, ${day(c.on)}</p>`)};
// the official complaint numbers saved on Get help (nearme.js, livable-complaints). That page also asks whether it is fixed, so the slip leads there.
const saved=()=>{try{return JSON.parse(X.keep.get('livable-complaints')||'[]').filter(c=>c&&N.byId(c.need)&&/^\d{4}-\d\d-\d\d$/.test(c.on)&&typeof c.no==='string')}catch(e){return []}};
const kept=c=>{const n=X.days(c.on,X.today());return paper(`<h3>${esc(X.T(N.byId(c.need),'name'))}</h3>${ticks(n)}<p>${n<1?L('Complained today','आज शिकायत की'):L(`Waiting ${X.daysText(n)}`,`${X.daysText(n)} से इंतज़ार`)}</p><p>${L('Complaint number','शिकायत नंबर')} <b>${esc(c.no)}</b><br><span class="small">${day(c.on)}${c.to==='cm'?`, ${L('CM Helpline','सीएम हेल्पलाइन')}`:''}</span></p><p><a class="btn iv" href="${c.city==='bhopal'?L('/','/hi/'):'/nearme/'+esc(c.city)}?need=${esc(c.need)}">${L('Is it fixed?','ठीक हुआ?')}</a></p>`)};
const none=()=>`<ul class="slips">${paper(`<h2>${L('No slips yet','अभी कोई पर्ची नहीं')}</h2><p>${L('When an office gives you a complaint number, save it from the answer page. It is kept here, with the days counted.','जब दफ्तर शिकायत नंबर दे, उसे जवाब वाले पेज से यहाँ रखें। दिन अपने आप गिने जाएंगे।')}</p><p class="ar-more"><a class="btn iv" href="${L('/','/hi/')}">${L('Get help','मदद')}</a><a class="btn" href="/report">${L('Report a problem','समस्या बताएं')}</a></p>`)}</ul>`;
const lists=()=>X.find(),drawn=/^\/track\/[^/]/.test(location.pathname)&&!!$('tkNext'); // the server has already written this case: it stays until the fresh answer replaces it
const lang=()=>{document.documentElement.lang=L('en','hi');X.say()};
// /track: the server's list stays; this phone's own cases go above it
async function mine(){const l=X.mine(),e=$('tkMine');if(X.hi&&!/[?&]hi\b/.test(location.search))return location.replace(`/track${location.search}${location.search?'&':'?'}hi`);
 const show=()=>{const k=saved();e.innerHTML=`${X.langBtn()}${k.length+l.length?`<ul class="slips">${k.map(kept).join('')}${l.map(row).join('')}</ul><p class="ar-more"><a class="btn iv" href="/report">${L('Report a problem','समस्या बताएं')}</a></p>`:none()}`};
 show();if(!l.length)return;
 try{const rows=await X.list({code:`in.(${l.map(c=>c.code).join(',')})`});for(const c of l){c.live=rows.find(r=>r.code===c.code);c.gone=!c.live}show()}catch(e){}}
async function load(first){
 lang();if(!code)return mine();
 if(first&&!drawn){$('tkT').textContent=code;box.innerHTML=`<p class="state ld" aria-label="${L('Loading','खुल रहा है')}"></p>`}
 try{t=await X.rpc('complaint_track',{p_code:code,p_owner:X.owner(code)});code=t.code;one();if(location.hash==='#abuse'&&$('tkBad'))$('tkBad').click();return true}
 catch(e){if(first&&drawn&&e.message==='network')return;box.innerHTML=`${X.langBtn()}<p role="alert">${X.wrong(e)}</p>${e.message==='not_found'?lists():`<p><button type="button" class="btn iv" id="tkRe">${L('Try again','फिर कोशिश करें')}</button></p>`}`}}
const act=async(f,b,ok,then)=>{const m=$('tkMsg');try{const r=await X.rpc(f,b);if(then)then();said=typeof ok==='function'?ok(r):ok;await load();said='';const n=$('tkMsg');if(n)n.scrollIntoView({block:'center'});return r}catch(e){m.textContent=X.wrong(e);m.scrollIntoView({block:'center'})}};
const mine1=o=>({p_code:code,p_owner:X.owner(code),...o});

// a photo from the reporter: of the repair ("after"), or that nothing has changed ("still")
async function shot(f,kind){const m=$('tkMsg');m.scrollIntoView({block:'center'});m.textContent=L('Sending the photo…','फ़ोटो भेज रहे हैं…');
 try{const s=await P.prepare(f);if(await P.belongs(s,t.need,'place')==='no')throw new Error('not_place');const r=await X.rpc('complaint_say',mine1({p_act:kind}));await X.send(r.photo,s.blob);
  await act('complaint_say',mine1({p_act:kind+'_done'}),kind==='after'?L('Photo sent. LIVABLE checks it, then marks it fixed.','फ़ोटो भेज दी गई। LIVABLE जांचकर इसे “ठीक” करेगा।'):L('Noted, with your photo: still not fixed.','आपकी फ़ोटो के साथ दर्ज हुआ: अब भी ठीक नहीं।'))}
 catch(e){m.textContent=X.wrong(e)}}
const save=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
const SAID={still_open:['Noted: still not fixed.','दर्ज हुआ: अब भी ठीक नहीं।'],dept_closed:['Noted: the department says it is done, and you say it is not.','दर्ज हुआ: विभाग ने पूरा बताया, और आपने बताया कि नहीं हुआ।'],show:['Thank you. Your photo appears here after LIVABLE has looked at it.','धन्यवाद। LIVABLE के देखने के बाद आपकी फ़ोटो यहाँ दिखेगी।'],hide:['Taken off this page. The public copy is deleted within an hour.','इस पेज से हटा दी गई। सार्वजनिक कॉपी एक घंटे में मिट जाती है।']};
async function push(b){const m=$('tkMsg'),no=x=>{m.textContent=x;m.scrollIntoView({block:'center'})};
 if(!('serviceWorker' in navigator)||!('PushManager' in window))return no(L('This browser cannot show messages. On an iPhone, open LIVABLE from the home screen.','यह ब्राउज़र संदेश नहीं दिखा सकता। iPhone पर LIVABLE को होम स्क्रीन से खोलें।'));
 try{if(await Notification.requestPermission()!=='granted')return no(L('Messages are blocked in this browser’s settings.','इस ब्राउज़र की सेटिंग में संदेश बंद हैं।'));
  await navigator.serviceWorker.register('/sw.js');const r=await navigator.serviceWorker.ready,k=Uint8Array.from(atob(X.CFG.pushKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const s=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});await X.rpc('complaint_push',{p_code:code,p_endpoint:s.endpoint,p_on:true});
  b.disabled=true;b.textContent=L('This phone will be told','इस फ़ोन को बताया जाएगा')}catch(e){no(X.wrong(e))}}

document.addEventListener('click',e=>{const a=e.target.closest('a[data-wa],a[data-mail],a#tkWa');if(a)X.tally(a.id?'share':'message',a.dataset.mail?'other':'whatsapp')});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!b.closest('#tk,#tkMine'))return;
 if(b.id==='cvLang'){X.flip();if(!code){const q=new URLSearchParams(location.search);q.delete('hi');if(X.hi)q.set('hi','1');location.href='/track'+(q.size?'?'+q:'');return}if(t){lang();one()}else load(1);const l=$('cvLang');if(l)l.focus()}
 else if(b.id==='tkMe')act('complaint_metoo',{p_code:code,p_device:X.device()},L('You have joined this case. Share it so more neighbours can.','आप इस शिकायत से जुड़ गए। इसे भेजें ताकि और पड़ोसी जुड़ें।'),()=>{put(metooKey);X.tally('joined')});
 else if(b.id==='tkFix')act('complaint_fixed',{p_code:code,p_device:X.device()},L('Counted. Thank you.','गिन लिया गया। धन्यवाद।'),()=>put(tapKey));
 else if(b.id==='tkReopen')act('complaint_reopen',{p_code:code,p_device:X.device(),p_owner:X.owner(code)},r=>r?L('The case is open again.','शिकायत फिर खुल गई।'):L('Noted. One more person is needed to reopen it.','दर्ज हुआ। इसे फिर खोलने के लिए एक और व्यक्ति चाहिए।'));
 else if(b.dataset.step)act('complaint_step',{p_code:code,p_device:X.device(),p_step:+b.dataset.step},L('Noted: you sent it. If they gave you a complaint number, keep it.','दर्ज हुआ: आपने भेज दिया। शिकायत नंबर मिला हो तो संभालकर रखें।'));
 else if(b.id==='tkIcs')save(`${code}.ics`,G.ics(t,X.today(),`${X.need(t.need)}, ${t.pin}`,X.url(code)),'text/calendar');
 else if(b.id==='tkCard'){b.disabled=true;X.tally('share','other');card().then(r=>{if(r==='saved')b.textContent=L('Saved to your downloads','डाउनलोड में सेव हो गई')},e=>{$('tkMsg').textContent=L('Could not make the picture. Take a screenshot instead.','तस्वीर नहीं बन सकी। स्क्रीनशॉट ले लें।')}).finally(()=>{b.disabled=false})}
 else if(b.id==='tkCopy')X.copy(b,X.url(code));
 else if('copy' in b.dataset)X.copy(b,(b.dataset.copy?$(b.dataset.copy):b.previousElementSibling).value);
 else if(b.dataset.act)act('complaint_say',mine1({p_act:b.dataset.act}),L(...SAID[b.dataset.act]));
 else if(b.id==='tkBad'){$('tkWhy').hidden=false;$('tkWhyT').focus()}
 else if(b.id==='tkPush')push(b);
 else if(b.id==='tkRe')load(1)});
// the person may change a message before sending it: the links carry what is written now
box.addEventListener('input',e=>{const m=e.target;if(!/^m\d/.test(m.id))return;const w=m.closest('.tk-msg'),v=encodeURIComponent(m.value),a=w.querySelector('[data-wa]'),l=w.querySelector('[data-mail]');a.href=`https://wa.me/${a.dataset.wa}?text=${v}`;if(l)l.href=l.href.replace(/body=.*$/,'body='+v)});
box.addEventListener('submit',e=>{const f=e.target;if(f.id==='tkFind')return;e.preventDefault();
 if(f.id==='tkNo')act('complaint_say',mine1({p_act:'number',p_no:$('tkN').value.trim(),p_to:$('tkW').value,p_on:$('tkD').value||null}),L('Number added.','नंबर जोड़ दिया गया।'));
 else if(f.id==='tkWhy'){const v=$('tkWhyT').value.trim();if(v.length>1)act('complaint_abuse',{p_code:code,p_why:v},L('Sent to LIVABLE’s owner. Thank you.','LIVABLE के मालिक को भेज दिया गया। धन्यवाद।'))}});
box.addEventListener('change',e=>{const k={tkAfter:'after',tkStill:'still'}[e.target.id];if(k&&e.target.files[0])shot(e.target.files[0],k)});
load(1);
})();
