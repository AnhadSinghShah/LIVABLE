/* Liv: the voice mode on every page. It reads what the page shows and follows spoken commands.
   Reading aloud uses only voices installed on the device. Listening uses the browser's own speech-to-text: on the device where
   that is ready, otherwise the browser may send the sound to its maker, so Liv says so first and listens only after a tap on Talk.
   Commands are matched word by word, like nearme-needs.js. Nothing here writes or rewords a fact: text from the page is a piece
   marked "page", and everything Liv says of its own is in EN and HI below. backend/tests/test_voice.py checks both. */
'use strict';
(root=>{
// ---------- commands: English | Hinglish | Hindi, with English words as Hindi speech-to-text spells them
const CMD={
 home:'home|home page|main page|mukhya page|होम|होम पेज|मुख्य पेज',
 around:'around|fix a problem|problem|samasya|shikayat|अराउंड|समस्या|शिकायत|प्रॉब्लम',
 news:'news|khabar|khabre|khabren|khabrein|samachar|न्यूज़|खबर|खबरें|समाचार',
 air:'air|air quality|pollution|aqi|hawa|pradushan|how bhopal doing|हवा|एयर|एयर क्वालिटी|प्रदूषण',
 reps:'councillor|councilor|counsellor|counselor|representative|representatives|parshad|parsad|काउंसलर|पार्षद|प्रतिनिधि',
 mp:'mp|sansad|एमपी|सांसद',mla:'mla|vidhayak|एमएलए|विधायक',
 numbers:'numbers|number|figures|aankde|ankde|aankade|नंबर|नंबर्स|नम्बर|आंकड़े|आँकड़े',
 memory:'city memory|memory|shehar ki yaad|सिटी मेमोरी|मेमोरी|शहर की याद',
 lake:'upper lake|bada talab|अपर लेक|बड़ा तालाब',
 map:'map|ward map|naksha|मैप|वार्ड मैप|नक्शा',
 about:'about|about livable|livable ke bare me|अबाउट|लिवेबल के बारे में',
 corrections:'corrections|sudhar|करेक्शन|करेक्शंस|सुधार',
 back:'back|wapas|vapas|peeche|वापस|पीछे|बैक',
 next:'next|next one|agla|agli|aage|अगला|अगली|आगे|नेक्स्ट',
 prev:'previous|pichla|pichhla|pichli|pichhli|पिछला|पिछली|प्रीवियस',
 repeat:'repeat|again|say again|phir se|fir se|dobara|रिपीट|फिर से|दोबारा',
 page:'read page|read this page|page padho|रीड पेज|पेज पढ़ो|पेज पढ़ें',
 section:'next section|agla hissa|agla bhag|नेक्स्ट सेक्शन|अगला हिस्सा|अगला भाग',
 step:'next step|agla kadam|नेक्स्ट स्टेप|अगला कदम',
 stop:'stop|ruko|bas|chup|स्टॉप|रुको|रुकें|बस|चुप',
 slower:'slower|slow|dheere|dhire|स्लो|स्लोअर|धीरे',
 faster:'faster|fast|tez|फास्ट|फास्टर|तेज़',
 call:'call|call karo|phone karo|phone lagao|कॉल|कॉल करो|फोन करो|फ़ोन लगाओ',
 sos:'call 112|112|112 call karo|112 ko call karo|कॉल 112|112 पर कॉल करो|112 कॉल करो|एक सौ बारह',
 open:'open|open it|kholo|ओपन|खोलो|खोलें',
 hi:'hindi|hindi me|हिंदी|हिन्दी|हिंदी में',
 en:'english|angrezi|इंग्लिश|अंग्रेज़ी',
 ward:'change ward|ward badlo|चेंज वार्ड|वार्ड बदलो',
 help:'help|madad|sahayata|हेल्प|मदद|सहायता',
 off:'voice off|turn off|turn off voice|voice band|आवाज़ बंद|वॉइस बंद|लिव बंद'};
const NAV=['home','news','air','reps','mp','mla','numbers','memory','map','lake','corrections'];
// words that say nothing about the command; the second set only goes when what is left would still be one
const FILL='liv live hey please the a an me to of my for is it today todays zara ji mera meri mere mujhe aaj ki ka ke ko kya hai batao sunao dikhao लिव ज़रा जी मेरा मेरी मेरे मुझे आज की का के को क्या है बताओ सुनाओ दिखाओ प्लीज़',
 SOFT='open show tell read go take what whats who how kholo padho karo jao chalo kaun kaisi kaisa खोलो पढ़ो जाओ चलो करो कौन कैसी कैसा';
const norm=t=>String(t).normalize('NFC').toLowerCase().replace(/[०-९]/g,d=>d.charCodeAt(0)-0x966).replace(/['’]/g,'').replace(/[\u0901\u0902\u093c]|[ङञणनम]\u094d(?=[कखगघचछजझटठडढतथदधपफबभ])/g,'').normalize('NFD').replace(/[\u0300-\u036f\u093c]/g,'').normalize('NFC')
 .replace(/ee/g,'i').replace(/oo/g,'u').replace(/([a-z])\1+/g,'$1').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const TABLE=new Map(),fill=new Set(norm(FILL)),soft=new Set(norm(SOFT));
for(const [c,l] of Object.entries(CMD))for(const p of l.split('|')){const k=norm(p),a=k.join(' ');if(!TABLE.has(a))TABLE.set(a,c);const b=k.filter(w=>!fill.has(w)).join(' ');if(b&&!TABLE.has(b))TABLE.set(b,c)}
/* what was said -> a command, or ''. Whole sentence only ("mera parshad kaun hai"), so "dog next to my home" stays a problem for Around.
   loose: any page name inside the sentence, tried last. */
function match(text,loose){
 const w=norm(text),a=w.filter(x=>!fill.has(x)),b=a.filter(x=>!soft.has(x));
 for(const t of [w,a,b])if(t.length&&TABLE.has(t.join(' ')))return TABLE.get(t.join(' '));
 if(loose){const s=' '+a.join(' ')+' ';for(const [p,c] of TABLE)if(NAV.includes(c)&&s.includes(' '+p+' '))return c}
 return ''}
// ---------- how written text is spoken: phone numbers digit by digit, units and symbols as words. No word of the page is dropped.
const D={en:'zero one two three four five six seven eight nine'.split(' '),hi:'शून्य एक दो तीन चार पांच छह सात आठ नौ'.split(' ')};
const digits=(n,l)=>[...String(n)].map(c=>c==='+'?(l==='hi'?'प्लस':'plus'):/\d/.test(c)?D[l][c]:'').filter(Boolean).join(' ');
const MON={Jan:'January',Feb:'February',Mar:'March',Apr:'April',Jun:'June',Jul:'July',Aug:'August',Sep:'September',Sept:'September',Oct:'October',Nov:'November',Dec:'December'};
function natural(t,l='en',tel){
 const hi=l==='hi';
 if(tel)t=t.replace(/\+?\d[\d -]*/g,n=>digits(n,l)+' ');
 return t.replace(/((?:call|dial|कॉल करें:?)\s*)(\+?\d[\d-]*)/gi,(m,a,n)=>a+digits(n,l)).replace(/(\+?\d[\d-]*)(?= पर कॉल)/g,n=>digits(n,l))
  .replace(/(?<![\d,.₹])\+?\d[\d-]{3,}\d(?![\d,]*\d|\s*(?:crore|lakh))/g,n=>/^\d{4}-\d\d(-\d\d)?$/.test(n)||n.replace(/\D/g,'').length<5?n:digits(n,l))
  .replace(/₹\s?([\d,.]*\d)( crore| lakh)?/g,(m,n,u='')=>`${n}${u} ${hi?'रुपये':'rupees'}`).replace(/(\d),(?=\d)/g,'$1')
  .replace(/µg\/m³/g,hi?'माइक्रोग्राम प्रति घन मीटर':'micrograms per cubic metre').replace(/PM2\.5/g,'P M 2.5')
  .replace(/(\d )(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/g,(m,a,b)=>a+MON[b])
  .replace(/LIVABLE/g,'Livable').replace(/→/g,hi?' से ':' to ').replace(/[·|]/g,', ').replace(/[“”*]/g,'').replace(/\s+([,.])/g,'$1').replace(/\s+/g,' ').trim()}
root.LIVABLE_LIV={match,natural,CMD};
if(typeof document==='undefined')return; // the tests read the part above

// ---------- what Liv says of its own
const EN={
 on:'Voice',onLabel:'Voice: turn on Liv, who reads this page aloud',offLabel:'Voice is on. Turn off Liv',dock:'Liv, voice mode',
 talk:'Talk',hear:'Listening',prev:'Previous',next:'Next',repeat:'Repeat',call:'Call',open:'Open',stop:'Stop',
 idle:'Tap Talk, then speak.',tap:'Tap anywhere to start Liv.',listening:'Listening…',
 mic:'To speak to me, tap Talk at the bottom of the screen. Your browser may send the sound of your voice to its maker, such as Google or Apple, to turn it into words. Livable never receives it. Or use the buttons: next, repeat, call, open and stop.',
 noMic:'This browser cannot listen. Use the buttons at the bottom of the screen: next, repeat, call, open and stop.',
 blocked:'The microphone is blocked. Use the buttons at the bottom of the screen, or allow the microphone in your browser settings.',
 noVoice:'This browser has no voice installed on this device, so Liv cannot speak.',noHi:'This phone has no Hindi voice, so I will speak English.',hiOnly:'This headline is in Hindi, and this phone has no Hindi voice.',
 say:'You can say:',or:'or',nope:'I didn’t get that. Say help to hear what you can say.',wait:'Still loading.',late:'This has not loaded. Say repeat to try again.',
 story:'Say next, repeat, open, or stop.',item:'Say next, previous, repeat, or stop.',more:'Say next, repeat, open for the source, or stop.',answer:'Say call, repeat, next step, or stop.',steps:'Say next step, repeat, or stop.',pick:'Say next to hear the others, or open to choose this one.',sect:'Say next section, repeat, or stop.',
 end:'That was the last one.',first:'This is the first one.',nothing:'There is nothing to read here yet.',noCall:'There is no number to call here.',noOpen:'There is nothing to open here.',
 calling:'Opening your phone app for',callHelp:'If it does not open, the call link is selected. Double tap it.',opening:'Opening the publisher’s page. Liv does not work there. Use your phone’s back button to return.',
 askWard:'Say your ward number or colony.',yourMp:'Your MP is',yourCo:'Your councillor for ward',is:'is',maybe:'Likely councillor, for ward',
 mla:'Your MLA depends on your assembly seat. LIVABLE has no official list that matches wards to seats, so I will not guess. Say next to hear every MLA in the city.',
 cross:'That place is in more than one ward:',crossAsk:'Say your ward number.',noPlace:'LIVABLE has no source for that place. Say your ward number.',otherCity:'Ward councillors are here for Bhopal only.',
 slower:'Slower.',faster:'Faster.',danger:'In danger, say call 112.',lang:'I will speak English now.'};
const HI={
 on:'आवाज़',onLabel:'आवाज़: Liv चालू करें, जो यह पेज पढ़कर सुनाती है',offLabel:'आवाज़ चालू है। Liv बंद करें',dock:'Liv, आवाज़ मोड',
 talk:'बोलें',hear:'सुन रही हूं',prev:'पिछला',next:'अगला',repeat:'फिर से',call:'कॉल',open:'खोलें',stop:'रुकें',
 idle:'बोलें दबाएं, फिर बोलें।',tap:'Liv शुरू करने के लिए कहीं भी दबाएं।',listening:'सुन रही हूं…',
 mic:'मुझसे बात करने के लिए स्क्रीन के नीचे बोलें बटन दबाएं। आपका ब्राउज़र आवाज़ को शब्दों में बदलने के लिए उसे अपनी कंपनी, जैसे गूगल या एप्पल, को भेज सकता है। लिवेबल को आवाज़ कभी नहीं मिलती। या नीचे के बटन इस्तेमाल करें: अगला, फिर से, कॉल, खोलें और रुकें।',
 noMic:'यह ब्राउज़र सुन नहीं सकता। स्क्रीन के नीचे के बटन इस्तेमाल करें: अगला, फिर से, कॉल, खोलें और रुकें।',
 blocked:'माइक बंद है। स्क्रीन के नीचे के बटन इस्तेमाल करें, या ब्राउज़र की सेटिंग में माइक की अनुमति दें।',
 noVoice:'इस ब्राउज़र में इस डिवाइस की कोई आवाज़ नहीं है, इसलिए Liv बोल नहीं सकती।',noHi:'',hiOnly:'',
 say:'आप कह सकते हैं:',or:'या',nope:'मैं समझ नहीं पाई। मदद कहें, तो मैं बताऊंगी कि आप क्या कह सकते हैं।',wait:'अभी खुल रहा है।',late:'यह नहीं खुला। फिर से कोशिश के लिए फिर से कहें।',
 story:'अगला, फिर से, खोलो, या रुको कहें।',item:'अगला, पिछला, फिर से, या रुको कहें।',more:'अगला, फिर से, स्रोत के लिए खोलो, या रुको कहें।',answer:'कॉल, फिर से, अगला कदम, या रुको कहें।',steps:'अगला कदम, फिर से, या रुको कहें।',pick:'बाकी सुनने के लिए अगला, या इसे चुनने के लिए खोलो कहें।',sect:'अगला हिस्सा, फिर से, या रुको कहें।',
 end:'यह आखिरी था।',first:'यह पहला है।',nothing:'यहां अभी पढ़ने के लिए कुछ नहीं है।',noCall:'यहां कॉल करने के लिए कोई नंबर नहीं है।',noOpen:'यहां खोलने के लिए कुछ नहीं है।',
 calling:'फ़ोन ऐप खुल रहा है, नंबर',callHelp:'अगर न खुले, तो कॉल का लिंक चुना हुआ है। उस पर दो बार टैप करें।',opening:'अखबार का पेज खुल रहा है। वहां Liv काम नहीं करती। लौटने के लिए फ़ोन का बैक बटन दबाएं।',
 askWard:'अपना वार्ड नंबर या कॉलोनी बोलें।',yourMp:'आपके सांसद हैं',yourCo:'आपके पार्षद, वार्ड',is:'के, हैं',maybe:'संभावित पार्षद, वार्ड',
 mla:'आपके विधायक आपकी विधानसभा सीट पर निर्भर हैं। LIVABLE के पास वार्ड को सीट से जोड़ने वाली आधिकारिक सूची नहीं है, इसलिए मैं अंदाज़ा नहीं लगाऊंगी। शहर के सभी विधायक सुनने के लिए अगला कहें।',
 cross:'यह जगह एक से ज़्यादा वार्ड में है:',crossAsk:'अपना वार्ड नंबर बोलें।',noPlace:'LIVABLE के पास इस जगह का स्रोत नहीं है। अपना वार्ड नंबर बोलें।',otherCity:'वार्ड पार्षद अभी सिर्फ भोपाल के हैं।',
 slower:'धीरे।',faster:'तेज़।',danger:'खतरा हो तो कॉल 112 कहें।',lang:'अब मैं हिंदी में बोलूंगी। Around के बाहर पेज अंग्रेज़ी में लिखे हैं, इसलिए वे अंग्रेज़ी में पढ़े जाएंगे।'};
const LAB={verified:'सत्यापित',officially_reported:'आधिकारिक स्रोत से',independently_reported:'स्वतंत्र रिपोर्ट',citizen_submitted:'नागरिक की दी जानकारी',unconfirmed:'अपुष्ट',disputed:'विवादित',no_public_update_found:'कोई सार्वजनिक जानकारी नहीं मिली',none:'अभी लेबल नहीं लगा'}; // the same Hindi as LABELS_HI in nearme.js
// what each page is called, and what to say there
const NAMES={home:['LIVABLE Bhopal','लिवेबल भोपाल'],around:['Around','अराउंड'],city:['City memory','सिटी मेमोरी'],memory:['Upper Lake timeline','अपर लेक, बड़ा तालाब'],reel:['Swipe through today','आज की खबरें, एक-एक कार्ड'],about:['About LIVABLE','लिवेबल के बारे में'],corrections:['Corrections','सुधार'],methodology:['Methodology','तरीका'],privacy:['Privacy','निजता'],page:['LIVABLE','लिवेबल']};
const SAY={home:['air|today’s news|around|my councillor|numbers|city memory','हवा|आज की खबर|अराउंड|मेरे पार्षद|आंकड़े|सिटी मेमोरी'],
 around:['your problem, such as no water or garbage|call|next step|home','अपनी समस्या, जैसे पानी नहीं आया या कचरा नहीं उठा|कॉल|अगला कदम|होम'],
 city:['news|my councillor|air|numbers|map|home','खबर|मेरे पार्षद|हवा|आंकड़े|नक्शा|होम'],
 list:['next|previous|read page|home','अगला|पिछला|पेज पढ़ो|होम'],page:['read page|next section|home|around|news','पेज पढ़ो|अगला हिस्सा|होम|अराउंड|खबर'],
 all:['repeat|stop|slower|faster|back|Hindi|voice off','फिर से|रुको|धीरे|तेज़|वापस|इंग्लिश|आवाज़ बंद']};

// ---------- state. On or off, the speed and the ward stay in this browser.
const $=s=>document.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const keep={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
const once={get:()=>{try{const v=sessionStorage.getItem('liv-next');sessionStorage.removeItem('liv-next');return JSON.parse(v)}catch(e){return null}},set:v=>{try{sessionStorage.setItem('liv-next',JSON.stringify(v))}catch(e){}}};
const BASE=new URL('.',document.currentScript.src).href;
const path=location.pathname.replace(/\.html$/,'').replace(/\/$/,'/index').split('/'),last=path.pop();
const PAGE=last==='index'?'home':last==='nearme'||/^(nearme|fix)$/.test(path[path.length-1])?'around':NAMES[last]?last:'page';
const synth=root.speechSynthesis,Rec=root.SpeechRecognition||root.webkitSpeechRecognition;
const hiPage=()=>keep.get('livable-lang')==='hi';
let on=false,seq=0,rec=null,quiet=0,list=null,at=-1,now=null,telA=null,openA=null,ask='',done=null,secs=null,secAt=-1;

// ---------- speaking
let voices=[];
const load=()=>new Promise(ok=>{const get=()=>{voices=synth?synth.getVoices():[];return voices.length};if(get()||!synth)return ok();const t=setTimeout(ok,1200);synth.addEventListener('voiceschanged',()=>{if(get()){clearTimeout(t);ok()}})});
// only voices on the device: a browser's online voice would send the text away. en-IN first: it knows the names.
const voice=l=>{const v=voices.filter(x=>x.localService&&x.lang.toLowerCase().startsWith(l));return v.find(x=>/in$/i.test(x.lang))||v[0]};
const hasHi=()=>!!voice('hi')||!voices.length;
const lang=()=>hiPage()&&hasHi()?'hi':'en',T=k=>(lang()==='hi'?HI:EN)[k]||EN[k];
const liv=k=>T(k)&&{t:T(k),lang:lang()},own=t=>({t,lang:lang()});
const mark=el=>{for(const x of $$('.liv-now'))x.classList.remove('liv-now');if(!el)return;for(let d=el.closest('details');d;d=d.parentElement.closest('details'))d.open=true;el.classList.add('liv-now');el.scrollIntoView({block:el.offsetHeight>innerHeight/2?'start':'center',behavior:'instant'})};
// a long text is spoken sentence by sentence: some browsers cut one long utterance off
const chunks=t=>(t.match(/[^.!?।]+(?:[.!?।]+(?=\s|$)|[.!?।](?=\S)|$)/g)||[t]).reduce((a,s)=>{const l=a.length-1;if(a.length&&(/[.!?।]\S*$/.test(a[l])&&!/[.!?।]$/.test(a[l].trim())||(a[l]+s).length<160||/[\d.](?:[.])$/.test(a[l])))a[l]+=s;else a.push(s);return a},[]).map(s=>s.trim()).filter(Boolean);
const status=t=>{const c=$('#livCap');if(c)c.textContent=t};
function hush(){seq++;if(synth)synth.cancel();if(rec){const r=rec;rec=null;r.abort()}face()}
/* parts: [{t,lang,page?,tel?}]. then: what happens after the last word; by default Liv listens. */
function say(parts,then=listen){
 if(told){parts=[told,...parts];told=null}
 hush();const my=seq,hi=lang()==='hi',q=[];
 for(const p of parts.filter(Boolean)){
  const l=p.lang==='hi'?'hi':'en';if(l==='hi'&&!hasHi())continue;
  const t=p.lab&&hi?LAB[p.lab]||p.t:p.t,s=p.lab&&hi?'hi':l;
  API.log.push({...p,spoken:natural(t,s,p.tel)});
  for(const c of chunks(natural(t,s,p.tel)))q.push([c,s])}
 if(!synth||voices.length&&!voice('en')&&!voice('hi')){status(T('noVoice'));return}
 let i=0;
 const next=()=>{if(my!==seq)return;if(i>=q.length){face();then&&then();return}
  const [t,l]=q[i++],u=new SpeechSynthesisUtterance(t),v=voice(l);let over=false,began=false,wait=0;
  const end=()=>{if(over)return;over=true;clearInterval(wait);next()};
  u.lang=l==='hi'?'hi-IN':'en-IN';if(v)u.voice=v;u.rate=+keep.get('livable-liv-rate')||1;
  u.onstart=()=>{began=true};u.onend=end;
  u.onerror=e=>{if(my!==seq)return;if(e.error==='not-allowed'){over=true;clearInterval(wait);needTap(parts,then)}else end()};
  // some phones never report the end of a sentence, and some stay silent until the first tap
  let idle=0;wait=setInterval(()=>{if(my!==seq)return clearInterval(wait);if(synth.speaking||synth.pending){idle=0;return}if(++idle>2)began?end():(over=true,clearInterval(wait),needTap(parts,then))},1000);
  say.u=u;status(t);synth.speak(u)};
 face('speak');setTimeout(next,60)} // a pause: Android drops words spoken straight after cancel()
let tapped=null;
function needTap(parts,then){status(T('tap'));face();tapped=()=>say(parts,then)}
const firstTap=e=>{if(!tapped)return;const f=tapped;tapped=null;if(on&&!e.target.closest('a,button,input,select,summary'))f()};
document.addEventListener('click',firstTap);document.addEventListener('keydown',firstTap);

// ---------- reading the page: its own words, in its own order, cut where a block ends
const BLOCK=/^(P|LI|H\d|DT|DD|DIV|TD|TH|TR|UL|OL|DL|SECTION|ARTICLE|BR|SUMMARY)$/;
function read(el,skip=''){
 const out=[];let cur=null;if(!el)return out;
 const no='[aria-hidden=true],.hide,script,style,svg,button,select,textarea,input,label'+(skip?','+skip:'');
 const walk=(n,l)=>{
  if(n.nodeType===3){const s=n.data,L=/[ऀ-ॿ]/.test(s)&&!/[a-z]{3}/i.test(s)?'hi':l;if(!s.trim()){if(cur)cur.t+=' ';return}if(!cur||cur.lang!==L)out.push(cur={t:'',lang:L,page:1});cur.t+=s;return}
  if(n.nodeType!==1||n!==el&&n.matches(no))return;
  const L=n.lang||l,cls=n.classList,own=BLOCK.test(n.tagName)||cls.contains('hfk')||cls.contains('en')||cls.contains('lab')||cls.contains('pill')||n.parentElement.matches('.meta,.ar-src,.ar-big');
  if(own)cur=null;
  if(cls.contains('lab')){out.push({t:n.textContent,lang:'en',page:1,lab:[...cls].find(c=>LAB[c])});cur=null;return}
  if(n.dataset.n&&/^\d+$/.test(n.dataset.n)&&!n.children.length&&/^[\d,\s]*$/.test(n.textContent)){if(!cur)out.push(cur={t:'',lang:L,page:1});cur.t+=new Intl.NumberFormat('en-IN').format(n.dataset.n);if(own)cur=null;return} // a number still counting up on screen
  if(n.matches('a[href^="tel:"]')){out.push({t:n.textContent,lang:L,page:1,tel:1});telA=n;cur=null;return}
  for(const c of n.childNodes)walk(c,L);
  if(own)cur=null};
 walk(el,(el.parentElement&&el.parentElement.closest('[lang]')||document.documentElement).lang||'en');
 return out.map(p=>({...p,t:p.t.replace(/\s+/g,' ').trim()})).filter(p=>/[\p{L}\p{N}]/u.test(p.t))}
const all=(root,...qs)=>qs.flatMap(q=>read(typeof q==='string'?root.querySelector(q):q));
// a page part and what must have loaded before it is read
async function ready(f,ms=16000){const my=seq,t=Date.now();let v;while(!(v=f())){if(!on||my!==seq)return undefined;if(Date.now()-t>ms)return null;if(Date.now()-t>1500&&!ready.told){ready.told=1;status(T('wait'))}await new Promise(r=>setTimeout(r,150))}ready.told=0;return v}

/* A list Liv walks through: items [{el,parts(),open?,run?}], the words after each one, and an opening line. */
function start(items,tail,lead=[]){if(!items.length)return say([...lead,liv('nothing')]);list={items,tail};at=0;secs=null;item(lead)}
function item(lead=[]){
 const x=list.items[at];telA=null;openA=x.open||null;mark(x.el);
 now=()=>{telA=null;return x.parts()};tell([...lead,...now(),liv(x.tail??list.tail)])}
function tell(parts){face();say(parts)}
function move(d){
 if(!list)return page.next?page.next():section(d);
 if(at+d>=list.items.length)return say([liv('end')]);
 if(at+d<0)return say([liv('first')]);
 at+=d;item()}

// ---------- a news story: headline, outlet, label, when
function story(li){
 const H=li.querySelector('h3[lang],span[lang]:not(.en)'),E=li.querySelector('.en'),a=li.querySelector('a[href^="http"]'),meta=li.querySelector('.meta');
 const parts=()=>{const hindi=H&&H.lang==='hi',own=hindi&&E&&!(lang()==='hi')?E:H;
  const m=meta?[...meta.children].filter(x=>x.tagName!=='BUTTON'):[];
  return [...(hindi&&!E&&!hasHi()?[liv('hiOnly')]:read(own)),...(meta?[...m.slice(1),m[0]].flatMap(x=>read(x)):all(li,'div>.small','.when'))]};
 return {el:li,parts,open:a}}
const settled=(sel,it)=>()=>{const b=$(sel);return b&&!b.querySelector('.ld,.jsl')&&(b.querySelector(it)||b.children.length)?b:null};
async function stories(sel,it){const b=await ready(settled(sel,it));if(b===undefined)return;if(!b){done=()=>stories(sel,it);return say([liv('late')])}
 const l=$$(it,b);if(!l.length)return say(read(b));start(l.map(story),'story')}
// ---------- what each word opens, on the page that has it
const DO={
 today:()=>stories('#swList','li:not(.state)'),
 async news(){$('#news').scrollIntoView({behavior:'instant'});await stories('#newsList','li.it')},
 async air(){
  const b=await ready(settled('#airp','.src,.state'));if(b===undefined)return;
  const card=id=>{const e=$(id),art=e.closest('article');return {el:art,parts:()=>e.querySelector('.cs')?all(art,'.pn-h .pill','h3','.facts>div','.cs'):e.querySelector('.big')?all(art,'.pn-h','.big','.small:not(.pn-h .small)'):all(art,'.pn-h .pill',e),open:e.querySelector('.cs a')}};
  start([{el:b||$('#airp'),parts:()=>$('#hfact')&&!$('#hfact').matches('.hide')&&$('#airp .src')?[...read($('#hfact')),...all(b,'.verdict','.src')]:read(b||$('#airp'))},...['#cMoney','#cTopics','#cOpen'].map(card)],'item')},
 async numbers(){
  const b=await ready(settled('#nbody','.ntile'));if(b===undefined)return;b&&b.scrollIntoView({behavior:'instant'});
  start($$('.ntile').map(t=>({el:t,parts:()=>all(t,'.nname','.nbig','.nsub','.lab'),run:async()=>{
   if(t.getAttribute('aria-expanded')!=='true')t.click();const box=await ready(()=>$('.ndetail:not(.hide) .nrows')&&$('.ndetail:not(.hide)'));if(!box)return;
   now=()=>[...all(box,'.nrow'),...$$('.nsrc li',box).slice(0,2).flatMap(x=>read(x))];mark(box);tell([...now(),liv('item')])}})),'more')},
 async map(){
  $('#map').scrollIntoView({behavior:'instant'});const b=await ready(()=>$('#mapBody .mapl')||$('#mapBody .state:not(.ld)'));if(b===undefined)return;
  if(!b||!b.matches('.mapl'))return say(b?read(b):[liv('late')]);
  start($$('[data-place]',b).map(p=>({el:p,parts:()=>[{t:p.textContent.trim(),lang:'en',page:1}],run:()=>{p.click();start($$('#mapStories li.it').map(story),'story')}})),'pick',[...all(b,'p'),...read($('.mapn')).slice(0,1)])},
 async reps({to}={}){
  const b=await ready(()=>$('#rbody .rcard')||$('#rbody .rmla')),C=root.LIVABLE_APP;if(!b)return;
  const mine=await myWard(),bhopal=!C||C.city()==='bhopal';if(!on)return;
  const items=$$('.rcard').map(c=>({el:c,parts:()=>[liv('yourMp'),...all(c,'h3','.rhead .small'),...all(c,'.rpanel>.small')],key:'mp'}));
  if(bhopal&&mine){const li=$$('.rwards ol li')[mine.n-1],box=li.closest('.rlocal');
   items.unshift({el:li,parts:()=>[own(`${T(mine.likely?'maybe':'yourCo')} ${mine.n} ${T('is')}`),...read(li,lang()==='hi'?'':'[lang=hi]').filter(p=>lang()!=='hi'||p.lang==='hi'),...all(box,'.pn-h .lab'),...read([...box.children].pop())],tail:'item'})}
  if($('.rseats li'))items.push({el:$('.rmla'),parts:()=>[liv('mla')],tail:'',key:'mla'},...$$('.rseats li').map(li=>({el:li,parts:()=>[...all(li,'.rseat','.rwho>b','.rwho>.small'),...all($('.rmla'),'.pn-h .lab'),...read($$('.rmla>.small').find(p=>/Checked/.test(p.textContent)))]})));
  list={items,tail:'item'};at=Math.max(0,items.findIndex(x=>x.key===to));secs=null;
  if(bhopal&&!mine&&!to){const x=items[0];mark(x.el);now=()=>x.parts();ask='ward';return tell([...now(),liv('askWard')])}
  if(!bhopal)return item([liv('otherCity')]);
  item()},
 entries(sel,parts,tail='item'){start($$(sel).map(e=>({el:e,parts:()=>parts(e),open:e.querySelector('a[href^="http"]')})),tail)},
 lake(){DO.entries('.mem-e',e=>all(e,'h3','.mem-when','.mem-e>p:not(.mem-when)'),'more')},
 async corr(){const b=await ready(settled('#corr','li'));if(b===undefined)return;const l=$$('li.it',b);l.length?DO.entries('#corr li.it',e=>read(e),'story'):say(b?read(b):[liv('late')])},
 async cards(){await ready(()=>$('#reel')&&!$('.c-wait')&&$('.card:not(.c-intro):not(.c-end)'));DO.entries('.card:not(.c-intro):not(.c-end)',e=>read(e.querySelector('.ci'),'.acts'),'story')},
 around(){const b=$('#nmBack');if(b&&$('#main').classList.contains('ar-on'))b.click();mark($('#nmTitle'));list=null;now=()=>[...read($('#nmTitle')),...read($('#nmSub'))];tell(now())},
 search(o){const i=$('#nmQ');if(!i)return;i.value=o.say;i.dispatchEvent(new Event('input',{bubbles:true}));answer()}};
// Around's answer, in the order the card shows it: danger, the need, who fixes it, the area, the number
function answer(){
 const r=$('#nmRes');telA=null;openA=null;list=null;
 if(!r||!r.children.length||r.querySelector('[data-none]')){now=null;return say([liv('nope')])}
 const sos=r.querySelector('.ar-sos'),grid=r.querySelector('.ar-grid'),opts=$$('.ar-opt',r),cards=$$('.ar-list>li',r),tiles=$$('.ar-tiles>li>*',r);
 if(sos)return start($$('.ar-big',sos).map((a,i)=>({el:a,parts:()=>{const p=[...(i?[]:read(sos.querySelector('h2'))),{t:a.querySelector('b').textContent,lang:'en',page:1,tel:1},...read(a.querySelector('span')),...read(sos.querySelector('.ar-src'))];telA=a;return p}})),'answer');
 if(grid){
  const head=()=>[...all(r,'.ar-risk','.ar-read','.ar-who','.ar-cover>.pill','.ar-cover>h3')];
  if(opts.length)return start(opts.map(o=>({el:o,parts:()=>[...o.childNodes].map(n=>({t:n.textContent.trim(),lang:'en',page:1})),run:()=>{o.click();answer()}})),'pick',[...head(),...read(r.querySelector('.ar-do>h3'))]);
  const main=()=>[...head(),...all(r,'.ar-do>.pill','.ar-for','.ar-do>.ar-call','.ar-do>.ar-note'),...read(r.querySelector('.ar-know summary'),'u'),...read(r.querySelector('.ar-know>p'))];
  const steps=$$('.ar-after li',r).map(li=>({el:li,parts:()=>read(li,'.ar-rtis'),tail:'steps'}));
  const x={el:grid,parts:()=>{const p=main();telA=r.querySelector('.ar-do>.ar-call[href^="tel:"]');return p}};x.tail=x.parts()&&telA?'answer':'steps';
  return start([x,...steps],'answer')}
 if(cards.length)return start(cards.map(c=>({el:c,parts:()=>{const p=read(c);telA=c.querySelector('a[href^="tel:"]');return p}})),'answer');
 if(tiles.length)return start(tiles.map(b=>({el:b,parts:()=>read(b.closest('li')).length?read(b.closest('li')):[...b.children].map(c=>({t:c.textContent,lang:b.closest('[lang]').lang,page:1})),run:()=>{b.click();answer()}})),'pick',all(r,'#arRead'));
 say([liv('nope')])}

// ---------- any page: the main heading, then each section's heading and first paragraph
function sections(){
 const out=[];for(const e of $$('main h1,main h2,main p,main li,body>.wrap h1,body>.wrap p')){
  if(e.closest('.hide,[aria-hidden=true],details:not([open]),.ar-res:empty')||!e.offsetParent&&getComputedStyle(e).position!=='fixed')continue;
  if(/^H/.test(e.tagName))out.push({h:e});else if(out.length&&!out[out.length-1].p&&read(e).length)out[out.length-1].p=e}
 return out}
function section(d,from){
 if(!secs){secs=sections();secAt=from??-1}if(!secs.length)return say([liv('nothing')]);
 list=null;const i=secAt+d;if(i>=secs.length)return say([liv('end')]);if(i<0)return say([liv('first')]);
 secAt=i;const x=secs[i];mark(x.h);openA=null;now=()=>{telA=null;return [...read(x.h),...read(x.p)]};tell([...now(),liv('sect')])}

// ---------- my ward: kept by Around on this phone under the same names
let kit;
const needs=()=>kit||(kit=['nearme-data','nearme-services','nearme-areas','nearme-needs'].reduce((p,f,i)=>p.then(()=>root[['LIVABLE_NEARME','LIVABLE_SERVICES','LIVABLE_AREAS','LIVABLE_NEEDS'][i]]||new Promise((ok,no)=>{const s=document.createElement('script');s.src=BASE+f+'.js';s.onload=ok;s.onerror=no;document.head.append(s)})),Promise.resolve()).then(()=>root.LIVABLE_NEEDS).catch(()=>{kit=null;return null}));
const wardText=t=>String(t).replace(/[०-९]/g,d=>d.charCodeAt(0)-0x966).replace(/(ward|वार्ड)\s*(?:number|no\.?|नंबर|नम्बर|क्रमांक)/i,'$1');
const where=async t=>{const N=await needs();return N?N.place(wardText(t),root.LIVABLE_NEARME.cities.bhopal,root.LIVABLE_AREAS.bhopal):null};
async function myWard(){
 const p=keep.get('livable-place-bhopal'),w=keep.get('livable-ward-bhopal');if(!p)return w?{n:+w}:null;
 const x=await where(p);return x&&x.wards.length===1?{n:x.wards[0],likely:true}:null}
async function setWard(ts){
 for(const t of ts){const x=await where(/^\D*\d{1,2}\D*$/.test(wardText(t))?wardText(t).replace(/\D/g,''):t);if(!x)continue;
  if(x.wards.length>1){ask='ward';say([liv('cross'),own(x.wards.join(', ')+'.'),liv('crossAsk')]);return true}
  keep.set('livable-place-bhopal',x.label.replace(/^PIN /,''));keep.set('livable-zone-bhopal',x.zone);keep.set('livable-ward-bhopal',x.label?'':String(x.wards[0]));
  ask='';await DO.reps();return true}
 return false}

// ---------- pages
const page={home:{},around:{},city:{},memory:{next:()=>DO.lake()},corrections:{next:()=>DO.corr()},reel:{next:()=>DO.cards()}}[PAGE]||{};
if(PAGE==='home')page.next=()=>DO.today();if(PAGE==='city')page.next=()=>DO.news();
function go(to,what){once.set(what||{});hush();mark();location.href=BASE+to}
const hello=()=>{const k={home:'home',around:'around',city:'city',memory:'list',corrections:'list',reel:'list'}[PAGE]||'page',h=lang()==='hi'?1:0,w=[...SAY[k][h].split('|'),h?'मदद':'help'];
 return [own(NAMES[PAGE][h]+(h?'।':'.')),own(`${T('say')} ${w.slice(0,-1).join(', ')}, ${T('or')} ${w[w.length-1]}${h?'।':'.'}`)]};
const mic=()=>keep.get('livable-liv-mic')?[]:[liv(Rec?'mic':'noMic')];
// with no Hindi voice the site goes to English while Liv is on, so what she reads is what is on the screen; turning her off puts Hindi back
const site=l=>{const b=$('#arLang');if((l==='hi')!==hiPage())b?b.click():keep.set('livable-lang',l==='hi'?'hi':'')};
let told=null;
function noHindi(){if(!hiPage()||hasHi())return;keep.set('livable-liv-nohi','1');told={t:EN.noHi,lang:'en'};site('en')}
function greet(){list=null;secs=null;now=hello;say([...hello(),...mic()])}
const section0=(k,to)=>PAGE==='city'?DO[k]({to}):go('city',{do:k,to});
async function clear(){const b=$('#nmBack'),m=$('#main');if(PAGE==='home'&&m.classList.contains('ar-on')){b.click();await ready(()=>!m.classList.contains('ar-on'),2000)}} // an open answer hides the rest of the home page
const RUN={
 home:()=>PAGE==='home'?clear().then(greet):go('./'),
 around:()=>$('#nmQ')?DO.around():go('./',{do:'around'}),
 news:()=>PAGE==='home'?clear().then(DO.today):section0('news'),
 air:()=>PAGE==='home'?clear().then(DO.air):PAGE==='city'?DO.air():go('./',{do:'air'}),
 reps:()=>section0('reps'),mp:()=>section0('reps','mp'),mla:()=>section0('reps','mla'),numbers:()=>section0('numbers'),map:()=>section0('map'),
 memory:()=>PAGE==='city'?greet():go('city'),lake:()=>PAGE==='memory'?DO.lake():go('memory',{do:'lake'}),
 about:()=>PAGE==='about'?greet():go('about'),corrections:()=>PAGE==='corrections'?DO.corr():go('corrections'),
 back(){hush();history.back()},
 next:()=>move(1),prev:()=>move(-1),step:()=>move(1),section:()=>section(1),page:()=>{secs=null;section(1)},
 repeat(){if(done){const f=done;done=null;return f()}say(now?[...now(),...(list?[liv(list.items[at].tail??list.tail)]:[])]:hello())},
 stop(){hush();status(T('idle'))},
 slower:()=>rate(-.2,'slower'),faster:()=>rate(.2,'faster'),
 call(){if(!telA)return say([liv('noCall')]);const a=telA;say([liv('calling'),{t:a.getAttribute('href').slice(4),lang:lang(),tel:1},liv('callHelp')],()=>dial(a))},
 sos(){dial(Object.assign(document.createElement('a'),{href:'tel:112'}))},
 open(){const x=list&&list.items[at];if(x&&x.run)return x.run();if(!openA)return say([liv('noOpen')]);const u=openA.href;say([liv('opening')],()=>{API.opened=u;location.href=u})},
 hi:()=>speak('hi'),en:()=>speak('en'),ward(){if(PAGE!=='city')return go('city',{do:'reps',ask:1});ask='ward';say([liv('askWard')])},
 help(){const h=lang()==='hi'?1:0;say([...hello(),own(SAY.all[h].split('|').join(', ')+(h?'।':'.')),liv('danger')])},
 off:()=>turn(false)};
function dial(a){hush();for(let d=a.closest('details');d;d=d.parentElement.closest('details'))d.open=true;if(!a.isConnected){a.className='sr';document.body.append(a)}a.focus();a.click();status(T('idle'))}
function rate(d,k){keep.set('livable-liv-rate',String(Math.min(2,Math.max(.6,(+keep.get('livable-liv-rate')||1)+d)).toFixed(1)));say([liv(k),...(now?now():[])])}
function speak(l){if(l==='hi'&&!hasHi())return say([{t:EN.noHi,lang:'en'}]);
 site(l);words();say([liv('lang')])}

// ---------- listening
async function heard(ts){
 status('“'+ts[0]+'”');quiet=0;
 for(const t of ts){const c=match(t);if(c){if(c!=='repeat')ask='';return RUN[c]()}}
 if(ask==='ward'&&await setWard(ts))return;
 const N=await needs();if(!on)return;
 const hit=N&&ts.find(t=>N.find(t).need);
 if(hit)return $('#nmQ')?DO.search({say:hit}):go('./',{do:'search',say:hit});
 if(ask==='ward')return say([liv('noPlace')]);
 for(const t of ts){const c=match(t,true);if(c)return RUN[c]()}
 if($('#nmQ'))return DO.search({say:ts[0]}); // an office by name, a number or a zone
 say([liv('nope')])}
async function listen(){
 if(!on)return;
 if(!Rec||!keep.get('livable-liv-mic')){face();status(T('idle'));return}
 const my=seq,r=new Rec(),l=lang()==='hi'||hiPage()?'hi-IN':'en-IN';let got=null,err='';
 r.lang=l;r.maxAlternatives=3;
 // on the device where the browser already has the language; no download is started
 try{if(Rec.available&&await Rec.available({langs:[l],processLocally:true})==='available')r.processLocally=true}catch(e){}
 if(!on||my!==seq)return;
 rec=r;r.onresult=e=>{got=[...e.results[e.results.length-1]].map(x=>x.transcript)};
 r.onerror=e=>{err=e.error};
 r.onend=()=>{if(rec!==r)return;rec=null;face();
  if(got&&got[0].trim()){heard(got)}
  else if(err==='not-allowed'||err==='service-not-allowed'){keep.set('livable-liv-mic','');say([liv('blocked')])}
  else if(!err||err==='no-speech'){++quiet<2?listen():status(T('idle'))} // silent twice: the microphone goes off until the next tap
  else status(T('idle'))};
 try{r.start();face('hear');status(T('listening'))}catch(e){rec=null;face();status(T('idle'))}}
function talk(){if(rec){hush();status(T('idle'));return}if(!Rec)return say([liv('noMic')]);keep.set('livable-liv-mic','1');quiet=0;tapped=null;hush();listen()}

// ---------- the button in the header and the bar at the foot
const BTN=['prev','talk','next','repeat','call','open','stop'];
function face(f=''){const d=$('#livDock');if(!d)return;d.dataset.state=f;$('#liv-talk').textContent=T(f==='hear'?'hear':'talk');$('#liv-call').disabled=!telA;$('#liv-open').disabled=!openA&&!(list&&list.items[at]&&list.items[at].run)}
function words(){for(const b of $$('[data-liv]')){b.setAttribute('aria-pressed',on);b.lang=lang();const l=T(on?'offLabel':'onLabel');if(b.classList.contains('skip'))b.textContent=l;else{b.lastElementChild.textContent=T('on');b.setAttribute('aria-label',l)}}
 const d=$('#livDock');if(!d)return;d.lang=lang();d.setAttribute('aria-label',T('dock'));for(const k of BTN)$('#liv-'+k).textContent=T(k)}
function dock(){const d=document.createElement('section');d.id='livDock';d.className='liv';
 // the caption is not announced: Liv is already saying it, and a screen reader would talk over it
 d.innerHTML=`<p id="livCap"></p><div>${BTN.map(k=>`<button type="button" id="liv-${k}" data-do="${k}"></button>`).join('')}</div>`;
 d.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b)return;tapped=null;b.dataset.do==='talk'?talk():RUN[b.dataset.do]()});document.body.append(d)}
async function turn(v,first){
 on=v;keep.set('livable-liv',v?'on':'');document.documentElement.classList.toggle('liv-on',v);
 if(!v){hush();mark();ask='';list=null;tapped=null;$('#livDock')&&$('#livDock').remove();if(keep.get('livable-liv-nohi')){keep.set('livable-liv-nohi','');site('hi')}words();return}
 if(synth&&!first)synth.speak(new SpeechSynthesisUtterance('')); // iPhones speak later only if the first word comes with the tap
 if(!$('#livDock'))dock();words();face();await load();if(!on)return;
 if(PAGE==='around')await ready(()=>$('#arLang'),3000);noHindi();words();
 const n=first?once.get():null;
 if(n&&n.ask)ask='ward';
 if(n&&n.do&&DO[n.do]){if(n.do==='around'||n.do==='search')await ready(()=>$('#nmQ'));return n.ask?say([liv('askWard')]):DO[n.do](n)}
 if(PAGE==='around'&&$('.ar-own .ar-grid'))return answer();
 greet()}
const API=root.LIVABLE_LIV;API.log=[];API.heard=heard;
document.addEventListener('click',e=>{if(e.target.closest('[data-liv]'))turn(!on);else if(on&&e.target.closest('#arMic'))hush();else if(e.target.closest('#arLang'))setTimeout(()=>{if(on)noHindi();words()})});
document.addEventListener('keydown',e=>{if(on&&e.key==='Escape')RUN.stop()});
document.addEventListener('visibilitychange',()=>{if(on&&document.hidden)hush()});
addEventListener('pagehide',()=>{if(on)hush()});
addEventListener('DOMContentLoaded',()=>{
 const u=new URL(location.href);let v=keep.get('livable-liv')==='on';
 if(u.searchParams.get('voice')==='1'){v=true;u.searchParams.delete('voice');history.replaceState(history.state,'',u)} // the home screen shortcuts
 words();if(v)turn(true,true)});
})(typeof window==='undefined'?globalThis:window);
