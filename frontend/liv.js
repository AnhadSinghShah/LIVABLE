/* Ask Liv: the orb button on every page and the full-screen sheet it opens. Type or speak a question, hear and see the answer.
   Emergencies, health and plain civic problems are answered here from LIVABLE's records (liv-records.js); nothing is sent.
   Any other question goes to LIVABLE's own /api/ask (functions/api/ask.js), with the last turns of this open sheet.
   The conversation lives in this file's memory only and is gone when the sheet closes. localStorage keeps two choices: that the
   microphone notice was given, and sound off. Liv speaks only with voices stored on the device, so answers are not sent out to be spoken. */
'use strict';
(root=>{
const BASE=new URL('.',document.currentScript.src).href;
const EN={orb:'Ask Liv',orbLabel:'Ask Liv, voice assistant',hi:'Hi, I’m Liv. Ask me anything about Bhopal.',close:'Close',sos:'Call 112',sound:'Sound on',mute:'Sound off',
 box:'Your question',ask:'Ask',mic:'Tap to speak',stop:'Stop',listening:'Listening…',thinking:'Looking in LIVABLE’s records…',
 notice:'When you tap the mic, your voice goes to Google or Apple to understand it.',again:'Tap the mic again to speak.',noMic:'This browser can’t listen. Please type your question.',blocked:'The microphone is blocked for this site. Please type your question.',unheard:'I didn’t hear anything. Tap the mic to try again.',
 limit:'You have used today’s 30 questions. Emergency numbers and city problems still work here.',busy:'I can’t reach the answer right now. Please try again in a while. City problems and emergency numbers still work here.',
 call:'Call',source:'Source',checked:'checked',open:'Open the page',number:'Number',noVoice:'This device has no voice for this language, so the answer is only on the screen.',mt:'machine translation',
 chips:['Who is the councillor of ward 48?','No water in my home','How is the air today?']};
const HI={orb:'लिव से पूछें',orbLabel:'लिव से पूछें, वॉइस असिस्टेंट',hi:'नमस्ते, मैं लिव हूं। भोपाल के बारे में कुछ भी पूछिए।',close:'बंद करें',sos:'112 पर कॉल',sound:'आवाज़ चालू',mute:'आवाज़ बंद',
 box:'आपका सवाल',ask:'पूछें',mic:'बोलने के लिए दबाएं',stop:'रोकें',listening:'सुन रही हूं…',thinking:'LIVABLE के रिकॉर्ड में देख रही हूं…',
 notice:'माइक दबाने पर आपकी आवाज़ समझने के लिए Google या Apple को जाती है।',again:'बोलने के लिए माइक फिर दबाएं।',noMic:'यह ब्राउज़र सुन नहीं सकता। अपना सवाल लिखें।',blocked:'इस साइट के लिए माइक बंद है। अपना सवाल लिखें।',unheard:'कुछ सुनाई नहीं दिया। फिर कोशिश के लिए माइक दबाएं।',
 limit:'आज के 30 सवाल पूरे हो गए। इमरजेंसी नंबर और शहर की समस्याएं यहां अब भी चलती हैं।',busy:'अभी जवाब नहीं मिल पा रहा। थोड़ी देर में फिर पूछें। शहर की समस्याएं और इमरजेंसी नंबर यहां अब भी चलते हैं।',
 call:'कॉल करें',source:'स्रोत',checked:'जांचा गया',open:'पेज खोलें',number:'नंबर',noVoice:'इस फ़ोन में इस भाषा की आवाज़ नहीं है, इसलिए जवाब सिर्फ़ स्क्रीन पर है।',mt:'मशीनी अनुवाद',
 chips:['वार्ड 48 के पार्षद कौन हैं?','घर में पानी नहीं आ रहा','आज हवा कैसी है?']};
const keep={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
const synth=root.speechSynthesis,Rec=root.SpeechRecognition||root.webkitSpeechRecognition;
let ui=keep.get('livable-lang')==='hi'?'hi':'en',box=null,history=[],turn=0,rec=null,net=null,muted=keep.get('livable-liv-mute')==='1';
const T=k=>(ui==='hi'?HI:EN)[k],$=s=>box.querySelector(s);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const link=(href,cls,text)=>{const a=el('a',cls,text);a.href=href;return a};
const face=(state='idle',text='')=>{if(!box)return;box.dataset.state=state;$('.liv-say').textContent=text;$('.liv-mic span').textContent=T(state==='idle'?'mic':'stop')};

// ---------- the records and the need reader, loaded the first time the sheet opens
let kit=null;
const load=()=>kit||(kit=[['nearme-data','LIVABLE_NEARME'],['nearme-services','LIVABLE_SERVICES'],['nearme-areas','LIVABLE_AREAS'],['nearme-needs','LIVABLE_NEEDS'],['liv-records','LIVABLE_ASK']].reduce((p,[f,g])=>p.then(()=>root[g]||new Promise((ok,no)=>{const s=el('script');s.src=BASE+f+'.js';s.onload=ok;s.onerror=no;document.head.append(s)})),Promise.resolve()).then(()=>root.LIVABLE_ASK).catch(e=>{kit=null;throw e}));

// ---------- speaking
const DIGIT={en:'zero one two three four five six seven eight nine'.split(' '),hi:'शून्य एक दो तीन चार पांच छह सात आठ नौ'.split(' ')};
const digits=(n,l)=>[...String(n)].map(c=>c==='+'?(l==='hi'?'प्लस':'plus'):/\d/.test(c)?DIGIT[l][c]:'').filter(Boolean).join(' ');
/* How written text is spoken: numbers to dial go digit by digit, units and symbols become words. */
function natural(t,l){const hi=l==='hi';
 return t.replace(/((?:call|dial|or|पर कॉल|या)\s+)(1\d\d|10\d\d)(?!\d)/gi,(m,a,n)=>a+digits(n,l)).replace(/\b(1\d\d|10\d\d)(?= (?:पर|par|ya|या|or)\b| पर| या)/g,n=>digits(n,l))
  .replace(/(?<![\d,.₹])\+?\d[\d-]{4,}\d(?![\d,]*\d|\s*(?:crore|lakh))/g,n=>/^\d{4}-\d\d(-\d\d)?$/.test(n)?n:digits(n,l))
  .replace(/₹\s?([\d,.]*\d)( crore| lakh)?/g,(m,n,u='')=>`${n}${u} ${hi?'रुपये':'rupees'}`).replace(/(\d),(?=\d)/g,'$1')
  .replace(/µg\/m³/g,hi?'माइक्रोग्राम प्रति घन मीटर':'micrograms per cubic metre').replace(/PM2\.5/g,'P M 2.5').replace(/LIVABLE/g,'Livable').replace(/\s+/g,' ').trim()}
let voices=[];const getVoices=()=>{if(synth)voices=synth.getVoices()};
if(synth){getVoices();synth.addEventListener&&synth.addEventListener('voiceschanged',getVoices)}
const voice=l=>{const v=voices.filter(x=>x.localService&&x.lang.toLowerCase().startsWith(l));return v.find(x=>/in$/i.test(x.lang))||v[0]};
const canSay=l=>!!synth&&(!voices.length||!!voice(l));
const sentences=t=>(t.match(/.+?(?:[.!?।](?=\s|$)|$)/g)||[t]).map(s=>s.trim()).filter(Boolean);
/* Speaks sentence by sentence (some browsers cut one long text off), then goes back to idle. */
function say(text,l,my=turn){
 getVoices();if(muted||!canSay(l))return false;
 const q=sentences(natural(text,l));synth.cancel();face('speaking');
 const next=()=>{if(my!==turn||!box)return;if(!q.length)return face();
  const u=new SpeechSynthesisUtterance(q.shift()),v=voice(l);let over=false,quiet=0;
  const end=()=>{if(over)return;over=true;clearInterval(wait);next()};
  u.lang=l==='hi'?'hi-IN':'en-IN';if(v)u.voice=v;u.onend=u.onerror=end;
  // some phones never report the end of a sentence
  const wait=setInterval(()=>{if(my!==turn)return clearInterval(wait);synth.speaking||synth.pending?quiet=0:++quiet>2&&end()},700);
  say.u=u;synth.speak(u)};
 setTimeout(next,60);return true} // Android drops words spoken straight after cancel()
function hush(){turn++;if(synth)synth.cancel();if(net){net.abort();net=null}if(rec){const r=rec;rec=null;r.abort()}face()}

// ---------- the answer card
const day=v=>root.LIVABLE_ASK.day(v),tel=p=>'tel:'+String(p.tel||p.n).replace(/[^\d+]/g,'');
function card(a){
 const hi=a.language==='hi',W=hi?HI:EN,L=root.LIVABLE_ASK.LABELS,c=el('article','liv-a'+(a.urgent?' urgent':''));c.tabIndex=-1;c.lang=a.language==='hinglish'?'hi-Latn':a.language||ui;
 c.append(el('h3','',a.answer_text));
 for(const r of a.records||[]){
  const d=el('div','liv-r');d.append(el('p','liv-t',(hi&&r.title_hi||r.title)+(r.name&&r.name!==r.title?': '+(hi&&r.name_hi||r.name):'')));
  r.phones.forEach(p=>{const x=link(tel(p),'liv-call',`${W.call} ${p.n}`),l=hi&&p.label_hi||p.label;if(l)x.append(el('span','liv-off',', '+l));d.append(x);if(l&&r.phones.length>1)x.firstChild.textContent=`${W.call} ${p.n} · ${l}`,x.lastChild.remove()});
  const s=el('p'),b=L[r.label]||L.none;s.append(`${b[hi?1:0]}. ${W.source}: `);
  if(/^https?:/.test(r.src.url||'')){const o=link(r.src.url,'',r.src.name);o.target='_blank';o.rel='noopener';s.append(o)}else s.append(r.src.name);
  s.append(`, ${/^(news|air)$/.test(r.kind)?'':W.checked+' '}${day(r.date)}${r.machine?', '+W.mt:''}.`);d.append(s);
  if(r.page)d.append(link(BASE+r.page,'liv-go',W.open));
  c.append(d)}
 if(a.page){const d=el('div','liv-r');d.append(link(BASE+a.page,'liv-go',W.open+(a.page_name?': '+a.page_name:'')));c.append(d)}
 return c}
/* what Liv says for a card: the answer, then the first number, digit by digit, then how sure it is and where it is from */
function spoken(a){const l=a.language==='hi'?'hi':'en',W=l==='hi'?HI:EN,r=(a.records||[])[0],out=[a.answer_text];
 if(r&&!a.urgent){const p=r.phones[0],bad=a.records.find(x=>/unconfirmed|disputed/.test(x.label));
  if(p)out.push(`${W.number}: ${digits(p.tel||p.n,l)}.`);
  if(bad)out.push(root.LIVABLE_ASK.LABELS[bad.label][l==='hi'?1:0]+'.');
  out.push(`${W.source}: ${r.src.name}, ${day(r.date)}.`)}
 return [out.join(' '),l]}
// only the middle part scrolls, never the sheet with its mic button
const add=c=>{const m=$('.liv-mid');m.append(c);m.scrollTop=c.offsetTop-8};
function show(a,my,more){
 const c=card(a);add(c);
 const [t,l]=spoken(a),heard=say(more?(more+' '+t):t,l,my);
 // not spoken: the card is handed to the screen reader instead. Spoken: focus stays put, so two voices do not talk at once.
 if(!heard){face('idle',!muted&&a.records?(l==='hi'?HI:EN).noVoice:'');c.focus({preventScroll:true})}}

// ---------- a question
async function ask(q){
 q=q.replace(/\s+/g,' ').trim().slice(0,300);if(!q)return;
 hush();const my=turn;box.classList.add('talked');$('.liv-mid').append(el('p','liv-q',q));$('.liv-foot input').value='';
 if(matchMedia('(pointer:coarse)').matches)$('.liv-foot input').blur(); // the phone's keyboard would cover the answer
 face('thinking',T('thinking'));
 // what was answered here stays here: a later question carries only which record it was about, and nothing at all about health or an emergency
 const done=(a,own)=>{if(own&&(a.urgent||a.records.some(r=>r.kind==='hospital')))return;history.push({question:own?'':q,answer:own?'':a.answer_text,ids:(a.records||[]).slice(0,3).map(r=>r.id)});history=history.slice(-3)};
 let A,here;try{A=await load();here=A.local(q)}catch(e){here=null}
 if(my!==turn||!box)return;
 if(here&&!here.ask){done(here,true);return show(here,my)}
 if(here&&here.urgent)show(here,my); // help first; the rest of the answer follows below it
 let a=null,why='busy';
 try{
  const stop=net=new AbortController(),timer=setTimeout(()=>stop.abort(),30000);
  const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:q,history}),signal:stop.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  const j=await r.json();clearTimeout(timer);if(r.ok)a=j;else if(r.status===429)why='limit'}catch(e){}
 if(my!==turn||!box)return;net=null;
 if(here&&here.urgent){if(a&&!a.none&&!a.urgent){done(a);show(a,my,here.answer_text)}return}
 if(!a||a.none)a=here||a;
 if(!a){const c=el('article','liv-a',T(why));c.tabIndex=-1;add(c);if(!say(T(why),ui,my)){face();c.focus({preventScroll:true})}return}
 done(a);show(a,my)}

// ---------- the microphone: only after a tap
function mic(){
 if(box.dataset.state!=='idle')return hush();
 if(!Rec)return tell(T('noMic'));
 if(!keep.get('livable-liv-mic')){keep.set('livable-liv-mic','1');return tell(T('notice')+' '+T('again'))}
 hush();const r=rec=new Rec();let got='',err='';
 r.lang=ui==='hi'?'hi-IN':'en-IN';r.onresult=e=>{got=e.results[e.results.length-1][0].transcript};r.onerror=e=>{err=e.error};
 r.onend=()=>{if(rec!==r)return;rec=null;face();
  if(got.trim())return ask(got);
  tell(T(/not-allowed|service/.test(err)?'blocked':'unheard'))};
 try{r.start();face('listening',T('listening'))}catch(e){rec=null;tell(T('blocked'))}}
const tell=t=>{hush();say(t,ui);$('.liv-say').textContent=t};

// ---------- the sheet
function words(){
 box.lang=ui;$('h2').textContent=T('hi');box.setAttribute('aria-label',T('orbLabel'));
 $('.liv-x').textContent=T('close');$('.liv-112').textContent=T('sos');$('.liv-snd').textContent=T(muted?'mute':'sound');$('.liv-snd').setAttribute('aria-pressed',!muted);
 const g=$('.liv-lang');g.textContent=ui==='hi'?'English':'हिंदी';g.lang=ui==='hi'?'en':'hi';
 $('.liv-foot input').placeholder=T('box');$('.liv-foot input').setAttribute('aria-label',T('box'));$('.liv-foot form button').textContent=T('ask');
 $('.liv-chips').replaceChildren(...T('chips').map(c=>{const b=el('button','',c);b.type='button';b.addEventListener('click',()=>ask(c));return b}));face()}
function open(){
 if(box)return;load().catch(()=>{});
 if(synth)synth.speak(new SpeechSynthesisUtterance('')); // iPhones speak later only if the first word comes with a tap
 box=el('dialog','liv');
 box.innerHTML='<div class="liv-top"><a class="liv-112" href="tel:112"></a><button type="button" class="liv-lang"></button><button type="button" class="liv-snd"></button><button type="button" class="liv-x"></button></div>'
  +'<div class="liv-mid"><div class="liv-ball liv-big" aria-hidden="true"></div><h2 tabindex="-1"></h2><div class="liv-chips"></div></div>'
  +'<div class="liv-foot"><p class="liv-say" role="status"></p><form><input type="text" maxlength="300" autocomplete="off" enterkeyhint="send"><button type="submit"></button></form>'
  +'<button type="button" class="liv-mic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span></span></button></div>';
 document.body.append(box);words();
 $('.liv-x').addEventListener('click',()=>box.close());
 $('.liv-snd').addEventListener('click',()=>{muted=!muted;keep.set('livable-liv-mute',muted?'1':'');if(muted&&box.dataset.state==='speaking')hush();const s=box.dataset.state,t=$('.liv-say').textContent;words();face(s,t)});
 $('.liv-lang').addEventListener('click',()=>{hush();ui=ui==='hi'?'en':'hi';words()});
 $('.liv-mic').addEventListener('click',mic);
 $('.liv-foot form').addEventListener('submit',e=>{e.preventDefault();ask($('.liv-foot input').value)});
 box.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&!a.target&&!a.href.startsWith('tel:'))box.close()});
 // the swipe page and the city page listen for keys and swipes on the whole document
 for(const k of ['keydown','keyup','wheel','touchstart','touchmove','touchend','pointerdown'])box.addEventListener(k,e=>e.stopPropagation(),{passive:true});
 box.addEventListener('close',()=>{hush();history=[];box.remove();box=null;document.documentElement.classList.remove('liv-open');orb.focus()});
 document.documentElement.classList.add('liv-open');box.showModal();$('h2').focus()}

const orb=el('button','liv-orb');orb.type='button';orb.lang=ui;orb.setAttribute('aria-label',T('orbLabel'));orb.setAttribute('aria-haspopup','dialog');
orb.append(el('span','liv-ball'),el('span','',T('orb')));orb.addEventListener('click',open);document.body.prepend(orb);
addEventListener('pagehide',()=>{if(box)hush()});
document.addEventListener('visibilitychange',()=>{if(box&&document.hidden)hush()});
if(/[?&](?:liv|voice)=1\b/.test(location.search))open();
root.LIVABLE_LIV={natural};
})(window);
