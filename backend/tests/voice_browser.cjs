/* Drives Liv (frontend/voice.js) in a real browser with a pretend voice and microphone and synthetic records. Prints one JSON object that
   test_voice.py checks. Needs Playwright and Chrome; the database is answered here, so nothing leaves the machine. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const SITE=path.resolve(__dirname,'../../frontend');
const TYPE={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',webmanifest:'application/manifest+json',json:'application/json'};
const srv=http.createServer((q,r)=>{let f=path.join(SITE,decodeURIComponent(q.url.split(/[?#]/)[0]));if(f.endsWith('/')||f===SITE)f=path.join(f,'index.html');if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f+='.html';
 if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':(TYPE[f.split('.').pop()]||'text/plain')+';charset=utf-8'});fs.createReadStream(f).pipe(r)});
const ago=h=>new Date(Date.now()-h*36e5).toISOString();
const doc=(id,title,h,verification,x={})=>({id,url:`https://news.test/${id}`,title,language:'en',title_en:null,published_at:ago(h),sort_date:ago(h),collected_at:ago(h),publisher:'Test Paper',topics:['roads_transport'],verification,total_count:3,...x});
const DOCS=[doc(1,'SYNTHETIC Bhopal bridge at Kolar opens',3,'unconfirmed'),doc(2,'भोपाल में नकली सड़क की खबर',5,'independently_reported',{language:'hi',title_en:'SYNTHETIC road report from the city',title_en_method:'mt:nllb-200-3.3B',publisher:'Second Paper'}),doc(3,'SYNTHETIC council budget notice in Bhopal',7,'officially_reported')];
const air=(name,v)=>({pollutant:'pm25',value:v,unit:'µg/m³',is_measured:true,measured_at:ago(1),station_name:name,source_name:'OpenAQ',operator:'MPPCB',monitoring:'continuous',latitude:23.2,longitude:77.4});
const RPC={search_documents:DOCS,latest_air_quality:[air('T T Nagar, Bhopal - MPPCB',35),air('Idgah Hills, Bhopal - MPPCB',35)],air_quality_series:[...Array(20)].map((_,i)=>({...air('T T Nagar, Bhopal - MPPCB',30+i),measured_at:ago(20-i)})),story_details:[],
 public_corrections:[{title:'SYNTHETIC story',url:'https://news.test/9',what:'Verification label',old_value:'unconfirmed',new_value:'independently_reported',changed_at:ago(30),publisher:'Test Paper',changed_by:'automatic',reason:'SYNTHETIC reason',total_count:1}]};
// speech that finishes at once; window.tts holds what was said, window.mic says a sentence
const FAKE=o=>{
 window.tts=[];const L=[{lang:'en-IN',localService:true,name:'en'},{lang:'en-GB',localService:false,name:'online en'},{lang:'hi-IN',localService:!!o.hindi,name:'hi'}];
 class U{constructor(t){this.text=t}}window.SpeechSynthesisUtterance=U;
 Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>L,cancel(){this.n=(this.n||0)+1},addEventListener(){},speak(u){if(!u.text)return;const n=this.n;window.tts.push({t:u.text,lang:u.lang,rate:u.rate,local:!u.voice||u.voice.localService});setTimeout(()=>{if(n===this.n){u.onstart&&u.onstart();u.onend&&u.onend()}},1)}}});
 window.starts=0;class R{start(){window.starts++;window.rec=this}abort(){window.rec=null;this.onend&&this.onend()}stop(){this.abort()}}window.SpeechRecognition=window.webkitSpeechRecognition=o.deaf?undefined:R;
 window.mic=(...a)=>{const r=window.rec;window.rec=null;r.onresult({results:[a.map(t=>({transcript:t}))]});r.onend()};
 window.calls=[];document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a){e.preventDefault();window.calls.push(a.getAttribute('href'))}},true);
};
(async()=>{
 await new Promise(r=>srv.listen(0,r));const base=`http://localhost:${srv.address().port}`;
 const b=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});const out={errors:[],hosts:[]};
 const open=async(url,o={})=>{
  const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true});
  await c.addInitScript(FAKE,o);
  await c.addInitScript(k=>{for(const [a,v] of Object.entries(k))if(localStorage.getItem('t-'+a)===null){localStorage.setItem('t-'+a,1);localStorage.setItem(a,v)}},o.store||{});
  await c.route(u=>u.hostname!=='localhost',r=>{const u=new URL(r.request().url()),f=u.pathname.split('/').pop();out.hosts.push(u.host+' '+f+' '+u.search+(r.request().postData()||''));RPC[f]?r.fulfill({json:RPC[f],headers:{'access-control-allow-origin':'*'}}):r.fulfill({body:'',contentType:'text/html'})});
  const p=await c.newPage();p.on('pageerror',e=>out.errors.push(url+': '+e.message));await p.goto(base+url);return p};
 // waits until the page a command led to has loaded, and Liv has stopped talking and is listening (or waiting for a tap)
 const calm=async p=>{let last=-1,same=0;for(let i=0;i<300&&same<4;i++){await p.waitForTimeout(90);const n=await p.evaluate(()=>window.tts&&window.LIVABLE_LIV&&!sessionStorage.getItem('liv-next')?tts.length+(document.querySelector('#livDock')?.dataset.state==='speak'?.5:0):-1).catch(()=>-1);same=n===last&&n>=0&&n%1===0?same+1:0;last=n}};
 const hearing=async(p,t,wait=true)=>{// after a call or "stop" the microphone is off until Talk is tapped
  if(!await p.waitForFunction(()=>window.rec,null,{timeout:1200}).catch(()=>0))await p.click('#liv-talk');await p.waitForFunction(()=>window.rec,null,{timeout:5000}).catch(()=>{throw new Error('Liv was not listening before: '+t+' on '+p.url())});await p.evaluate(()=>{tts.length=0;LIVABLE_LIV.log.length=0});const u=p.url();await p.evaluate(x=>mic(...x),[].concat(t));if(wait){await p.waitForTimeout(120);await calm(p)}
  return {url:p.url().replace(base,''),moved:p.url()!==u,...await heard(p)}};
 // page: every piece marked as the page's own words, and whether the page really shows them
 const heard=p=>p.evaluate(()=>{const sq=s=>s.replace(/\s+/g,' ').trim(),all=sq(document.body.textContent);return {said:tts.map(x=>x.t).join(' '),langs:[...new Set(tts.map(x=>x.lang))],online:tts.some(x=>!x.local),pieces:LIVABLE_LIV.log.filter(x=>x.page).map(x=>x.t),strays:LIVABLE_LIV.log.filter(x=>x.page&&!all.includes(x.t)).map(x=>x.t),calls:window.calls.slice()}});
 const ON={'livable-liv':'on','livable-liv-mic':'1'};
 const run={
  async off(){const p=await open('/');await p.waitForTimeout(500);const quiet=await p.evaluate(()=>({said:tts.length,starts,dock:!!document.querySelector('#livDock')}));
   await p.click('.vb');await calm(p);const first=await heard(p),starts=await p.evaluate(()=>window.starts);
   await p.click('#liv-talk');await p.waitForTimeout(150);const after=await p.evaluate(()=>window.starts),stored=await p.evaluate(()=>localStorage.getItem('livable-liv'));
   await p.goto(base+'/about');await calm(p);const about=await heard(p);await p.click('.vb');return {quiet,first,starts,after,stored,about,gone:await p.evaluate(()=>localStorage.getItem('livable-liv')===null&&!document.querySelector('#livDock'))}},
  async home(){const p=await open('/',{store:ON});await calm(p);const r={};r.air=await hearing(p,'hawa kaisi hai');r.money=await hearing(p,'next');r.papers=await hearing(p,'next');r.open=await hearing(p,'next');
   r.news=await hearing(p,'khabar');r.second=await hearing(p,'next');r.repeat=await hearing(p,'repeat');r.prev=await hearing(p,'previous');r.slower=await hearing(p,'slower');r.rate=await p.evaluate(()=>tts[0].rate);
   r.water=await hearing(p,'paani nahi aaya');r.step=await hearing(p,'next step');r.callStep=await hearing(p,'call');r.airAgain=await hearing(p,'air');r.help=await hearing(p,'help');r.nope=await hearing(p,'xylophone quartet');r.back=await hearing(p,'stop');return r},
  async around(){const p=await open('/nearme/bhopal?voice=1',{store:{'livable-liv-mic':'1'}});await calm(p);const r={hello:await heard(p),url:p.url().replace(base,'')};
   r.water=await hearing(p,'no water');r.call=await hearing(p,'call');r.dirty=await hearing(p,'ganda paani');r.fire=await hearing(p,'aag lagi hai');r.sos=await hearing(p,'call 112');r.hospital=await hearing(p,'hospital chahiye');r.pick=await hearing(p,'open');r.hi=await hearing(p,'Hindi');r.stop=await hearing(p,'stop');return r},
  async hindi(){const p=await open('/nearme/bhopal',{hindi:true,store:{...ON,'livable-lang':'hi'}});await calm(p);const r={hello:await heard(p)};r.water=await hearing(p,'पानी नहीं आया');r.step=await hearing(p,'अगला कदम');r.home=await hearing(p,'होम');r.news=await hearing(p,'आज की खबर');r.second=await hearing(p,'अगला');return r},
  async nohindi(){const p=await open('/nearme/bhopal',{store:{...ON,'livable-lang':'hi'}});await calm(p);const a=await heard(p);await p.reload();await calm(p);const r={first:a,second:await heard(p)};r.water=await hearing(p,'पानी नहीं आया');await p.click('.vb');r.after=await p.evaluate(()=>localStorage.getItem('livable-lang'));return r},
  async reps(){const p=await open('/about',{store:ON});await calm(p);const r={};r.ask=await hearing(p,'my councillor');r.wrong=await hearing(p,'atlantis');r.ward=await hearing(p,'ward number 48');r.mp=await hearing(p,'next');r.mla=await hearing(p,'mla');r.seat=await hearing(p,'next');r.again=await hearing(p,'mera parshad');r.colony=(await hearing(p,'change ward'),await hearing(p,'arera colony'));r.stored=await p.evaluate(()=>localStorage.getItem('livable-ward-bhopal'));return r},
  async city(){const p=await open('/city',{store:ON});await calm(p);const r={};r.news=await hearing(p,'news');r.numbers=await hearing(p,'numbers');r.source=await hearing(p,'open');r.map=await hearing(p,'map');r.place=await hearing(p,'open');r.lake=await hearing(p,'upper lake');r.entry=await hearing(p,'next');r.page=await hearing(p,'read page');r.section=await hearing(p,'next section');r.corrections=await hearing(p,'corrections');r.corr=await hearing(p,'next');r.problem=await hearing(p,'kachra nahi utha');return r},
  async open(){const p=await open('/city',{store:ON});await calm(p);await hearing(p,'news');const r=await hearing(p,'open',false);await p.waitForURL(/news\.test/,{timeout:9000});return {url:p.url()}},
  async deaf(){const p=await open('/',{deaf:true,store:{'livable-liv':'on'}});await calm(p);const a=await heard(p);await p.click('#liv-next');await calm(p);return {a,next:await heard(p)}},
  async pages(){const r={};await Promise.all(['/','/nearme/bhopal','/fix/water','/city','/memory','/about','/corrections','/methodology','/privacy','/reel','/404','/bhopal/services','/bhopal/councillors','/bhopal/zones'].map(async u=>{const p=await open(u,{store:ON});await calm(p);const hello=await heard(p),n=await hearing(p,'read page');await p.context().close();r[u]={hello,read:n}}));return r}};
 await Promise.all((process.argv[2]?process.argv[2].split(','):Object.keys(run)).map(async k=>{out[k]=await run[k]().catch(e=>({failed:String(e.stack||e).slice(0,600)}))}));
 await b.close();srv.close();console.log(JSON.stringify(out,null,process.env.PRETTY?1:0))})();
