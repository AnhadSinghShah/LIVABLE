/* Drives the Ask Liv sheet in a real browser with a pretend voice, microphone and /api/ask. Prints JSON for test_ask.py.
   Needs Playwright and Chrome. Nothing leaves the machine. SHOTS=folder also saves pictures. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const SITE=path.resolve(__dirname,'../../frontend');
const TYPE={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',webmanifest:'application/manifest+json',json:'application/json'};
const srv=http.createServer((q,r)=>{let f=path.join(SITE,decodeURIComponent(q.url.split(/[?#]/)[0]));if(f.endsWith('/')||f===SITE)f=path.join(f,'index.html');if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f+='.html';
 if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':(TYPE[f.split('.').pop()]||'text/plain')+';charset=utf-8'});fs.createReadStream(f).pipe(r)});
const FAKE=o=>{
 window.tts=[];const L=[{lang:'en-IN',localService:true,name:'en'},{lang:'en-GB',localService:false,name:'online'},{lang:'hi-IN',localService:!!o.hindi,name:'hi'}];
 window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
 Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>L,cancel(){},addEventListener(){},speak(u){if(!u.text)return;window.tts.push({t:u.text,lang:u.lang,local:!u.voice||u.voice.localService});setTimeout(()=>u.onend&&u.onend(),o.slow||5)}}});
 window.starts=0;class R{start(){window.starts++;window.rec=this}abort(){window.rec=null;this.onend&&this.onend()}}window.SpeechRecognition=window.webkitSpeechRecognition=o.deaf?undefined:R;
 window.mic=t=>{const r=window.rec;window.rec=null;r.onresult({results:[[{transcript:t}]]});r.onend()};
 document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a)e.preventDefault()},true);
};
const COUNCILLOR={answer_text:'SYNTHETIC: the councillor of ward 48 is Test Person.',language:'en',records:[{id:'ward-48',kind:'councillor',title:'Councillor, ward 48',name:'Test Person',phones:[],label:'unconfirmed',src:{name:'Test source',url:'https://src.test/'},date:'2026-12-22',page:'bhopal/councillors'}]};
const HINDI={answer_text:'SYNTHETIC हवा ठीक है।',language:'hi',records:[{...COUNCILLOR.records[0],title_hi:'हवा',phones:[{n:'0755 2700000',label:'Office'}]}]};
(async()=>{
 await new Promise(r=>srv.listen(0,r));const base=`http://localhost:${srv.address().port}`;
 const b=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});const out={errors:[]};
 const open=async(url,o={})=>{
  const c=await b.newContext({viewport:o.size||{width:390,height:844},reducedMotion:'reduce',hasTouch:true}),asked=[];
  await c.addInitScript(FAKE,o);if(o.store)await c.addInitScript(k=>{for(const [a,v] of Object.entries(k))localStorage.setItem(a,v)},o.store);
  await c.route(u=>u.hostname!=='localhost'||u.pathname==='/api/ask',r=>{const u=new URL(r.request().url());if(u.pathname!=='/api/ask')return r.abort();
   asked.push(JSON.parse(r.request().postData()));const a=o.api||{status:200,json:COUNCILLOR};setTimeout(()=>r.fulfill(a).catch(()=>{}),o.wait||0)});
  const p=await c.newPage();p.asked=asked;p.on('pageerror',e=>out.errors.push(url+': '+e.message));p.on('console',m=>{if(/Content Security Policy/.test(m.text()))out.errors.push(url+': '+m.text())});await p.goto(base+url);await p.waitForSelector('.liv-orb');return p};
 const start=async(url,o)=>{const p=await open(url,o);await p.click('.liv-orb');return p};
 const ask=async(p,q)=>{const n=await p.locator('.liv-a').count();await p.fill('.liv-foot input',q);await p.press('.liv-foot input','Enter');await p.waitForFunction(n=>document.querySelectorAll('.liv-a').length>n,n);await p.waitForFunction(()=>document.querySelector('.liv').dataset.state==='idle')};
 const cards=p=>p.evaluate(()=>[...document.querySelectorAll('.liv-a')].map(c=>({text:c.innerText,urgent:c.classList.contains('urgent'),tel:[...c.querySelectorAll('a[href^=tel]')].map(a=>a.getAttribute('href')),links:[...c.querySelectorAll('a:not([href^=tel])')].map(a=>a.getAttribute('href').replace(location.origin,'')),focus:c===document.activeElement})));
 const state=p=>p.evaluate(()=>({said:tts.map(x=>x.t).join(' '),langs:[...new Set(tts.map(x=>x.lang))],online:tts.some(x=>!x.local),starts,store:{...localStorage},session:{...sessionStorage},cookies:document.cookie,state:document.querySelector('.liv')?.dataset.state,note:document.querySelector('.liv-say')?.textContent}));
 const shot=(p,n)=>process.env.SHOTS&&p.screenshot({path:path.join(process.env.SHOTS,n+'.png')});
 const run={
  async sheet(){const p=await open('/');const orb=await p.evaluate(()=>{const o=document.querySelector('.liv-orb'),r=o.getBoundingClientRect();return {label:o.getAttribute('aria-label'),right:innerWidth-r.right,bottom:innerHeight-r.bottom,height:r.height}});await shot(p,'orb');
   await p.click('.liv-orb');await shot(p,'sheet');const r=await p.evaluate(()=>{const d=document.querySelector('.liv');return {modal:d.matches(':modal'),full:d.offsetWidth===innerWidth&&d.offsetHeight===innerHeight,focus:document.activeElement.textContent,label:d.getAttribute('aria-label'),chips:d.querySelectorAll('.liv-chips button').length,small:[...d.querySelectorAll('button,a,input')].filter(e=>e.offsetHeight<48).map(e=>e.className)}});
   await p.keyboard.press('Escape');await p.waitForSelector('.liv',{state:'detached'});return {orb,...r,back:await p.evaluate(()=>document.activeElement.className),starts:(await state(p)).starts}},
  async local(){const p=await start('/city');await ask(p,'paani nahi aaya');await shot(p,'water');const s=await state(p);await ask(p,'aag lagi hai');await shot(p,'fire');const c=await cards(p),asked=[...p.asked];await ask(p,'sar dard ki dawa');await ask(p,'aur unka daftar kahan hai?');return {cards:c,asked,later:p.asked,...s}},
  async ai(){const p=await start('/about');await ask(p,'ward 48 ka parshad kaun hai');await shot(p,'answer');await ask(p,'aur unka number?');const r={cards:await cards(p),asked:p.asked,...await state(p)};
   await p.click('.liv-x');await p.waitForSelector('.liv',{state:'detached'});await p.click('.liv-orb');r.after=await p.locator('.liv-a,.liv-q').count();await ask(p,'who is the mayor');r.fresh=p.asked.at(-1);return r},
  async instant(){const p=await start('/',{wait:1500});await p.fill('.liv-foot input','kitni chori hui bhopal mein');await p.press('.liv-foot input','Enter');await p.waitForSelector('.liv-a.urgent',{timeout:1200});const first=p.asked.length<2&&await p.locator('.liv-a').count();await p.waitForFunction(()=>document.querySelectorAll('.liv-a').length===2);return {first,cards:await cards(p)}},
  async mic(){const p=await start('/',{slow:300});await p.click('.liv-mic');const one=await state(p);await p.waitForFunction(()=>document.querySelector('.liv').dataset.state==='idle');await p.click('.liv-mic');await p.waitForFunction(()=>window.rec);await shot(p,'listening');const two=await state(p);await p.evaluate(()=>mic('no water'));await p.waitForSelector('.liv-a');await p.waitForFunction(()=>document.querySelector('.liv').dataset.state==='speaking');
   const three=await state(p);await p.click('.liv-mic');const stopped=await state(p);await p.click('.liv-mic');await p.waitForFunction(()=>window.rec);await p.click('.liv-x');await p.waitForSelector('.liv',{state:'detached'});return {one,two,three,stopped,released:await p.evaluate(()=>window.rec===null),cards:three.said}},
  async hindi(){const p=await start('/',{hindi:true,store:{'livable-lang':'hi'},api:{status:200,json:HINDI}});const greet=await p.innerText('.liv h2');await ask(p,'आज हवा कैसी है');await shot(p,'hindi');return {greet,cards:await cards(p),...await state(p)}},
  async novoice(){const p=await start('/',{api:{status:200,json:HINDI}});await ask(p,'आज हवा कैसी है');return {cards:await cards(p),...await state(p)}},
  async muted(){const p=await start('/');await p.click('.liv-snd');await ask(p,'no water');return {cards:await cards(p),...await state(p)}},
  async limit(){const p=await start('/',{api:{status:429,json:{error:'limit'}}});await ask(p,'ward 48 ka parshad');return {cards:await cards(p)}},
  async down(){const p=await start('/',{api:{status:503,json:{error:'busy'}}});await ask(p,'ward 48 ka parshad');await ask(p,'who collects garbage');return {cards:await cards(p)}},
  async deaf(){const p=await start('/',{deaf:true});await p.click('.liv-mic');return state(p)},
  async shortcut(){const p=await open('/?liv=1');return {open:await p.locator('.liv[open]').count()}},
  async pages(){const r={};await Promise.all(['/','/nearme/bhopal','/fix/water','/city','/memory','/about','/corrections','/methodology','/privacy','/reel','/404','/bhopal/services','/bhopal/councillors','/bhopal/zones'].map(async u=>{const p=await start(u);await ask(p,'no water');r[u]=(await cards(p))[0].tel;await p.context().close()}));return r},
 };
 for(const k of process.argv[2]?process.argv[2].split(','):Object.keys(run))out[k]=await run[k]().catch(e=>({failed:String(e.stack||e).slice(0,600)}));
 await b.close();srv.close();console.log(JSON.stringify(out,null,process.env.PRETTY?1:0))})();
