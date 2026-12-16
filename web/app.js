/* LIVABLE public site. Reads only from LIVABLE's public, read-only database functions.
   Nothing here is sample data: if the database has nothing, the page says so. */
'use strict';
(()=>{
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CITYN={bhopal:'Bhopal',dehradun:'Dehradun',delhi:'Delhi',mumbai:'Mumbai',bengaluru:'Bengaluru'};
const EARLY=new Set(['delhi','mumbai','bengaluru']); // fewer sources so far: no local-language papers yet
const MT_CREDIT={'mt:nllb-200-distilled-600M':'Machine-translated with Meta NLLB-200'};
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const LDESC={verified:'A person at LIVABLE checked it against a primary record plus an independent check. Never given automatically.',officially_reported:'Comes from a government body\'s own publication. Says what the government says, not that it is true.',independently_reported:'Reported separately by at least two outlets with different owners, not copies of one another.',citizen_submitted:'Sent by a resident. Shown only after LIVABLE checks place and date.',unconfirmed:'Reported by one outlet so far, or only by copies of one report. Read as “reported by”, not as fact.',disputed:'Credible sources disagree. Both are shown. Set by a person.',no_public_update_found:'We searched and found nothing said since. Set by a person, with the date of the search.'};
const SAFE24=60; // India's national standard for PM2.5, 24-hour average, µg/m³
const PAGE=10;
let city='bhopal';try{const s=localStorage.getItem('livable-city');if(CITYN[s])city=s}catch(e){}

/* ---------- dates, always shown in India time ---------- */
const TZ='Asia/Kolkata';
const yearOf=d=>new Intl.DateTimeFormat('en-IN',{timeZone:TZ,year:'numeric'}).format(d);
const fmtDate=v=>{if(!v)return'';const d=new Date(v.length===10?v+'T12:00:00+05:30':v);if(isNaN(d))return'';const o={timeZone:TZ,day:'numeric',month:'short'};if(yearOf(d)!==yearOf(new Date()))o.year='numeric';return new Intl.DateTimeFormat('en-IN',o).format(d)};
const fmtTime=v=>{const d=new Date(v);return isNaN(d)?'':new Intl.DateTimeFormat('en-IN',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:true}).format(d).replace(/\s?(am|pm)/i,(m,a)=>' '+a.toLowerCase())};
const fmtWhen=v=>`${fmtTime(v)}, ${fmtDate(v)}`;
const hoursAgo=v=>(Date.now()-new Date(v))/36e5;
const isoDaysAgo=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);

/* ---------- database calls ---------- */
const configured=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey);
class ApiError extends Error{constructor(m,status){super(m);this.status=status}}
async function rpc(fn,params){
 if(!configured)throw new ApiError('not configured',0);
 const u=new URL(`${CFG.supabaseUrl.replace(/\/$/,'')}/rest/v1/rpc/${fn}`);
 for(const [k,v] of Object.entries(params))if(v!==null&&v!==undefined&&v!=='')u.searchParams.set(k,v);
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);
 try{const r=await fetch(u,{headers:Object.assign({apikey:CFG.supabaseAnonKey,Accept:'application/json'},/^eyJ/.test(CFG.supabaseAnonKey)?{Authorization:'Bearer '+CFG.supabaseAnonKey}:{}),signal:ac.signal});
  if(!r.ok)throw new ApiError('HTTP '+r.status,r.status);return await r.json()}
 catch(e){if(e instanceof ApiError)throw e;throw new ApiError(e.name==='AbortError'?'timeout':'network',-1)}
 finally{clearTimeout(t)}}
const failText=(e,what)=>e.status===0?`LIVABLE is not connected to its database yet, so there is nothing to show here.`
 :e.status===404?`${what} are being collected but are not yet published to the website.`
 :`Could not load ${what.toLowerCase()} just now.`;
const retryBtn=id=>`<button type="button" class="btn" data-retry="${id}">Try again</button>`;

/* ---------- labels and items ---------- */
const lab=v=>v&&LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:`<span class="lab none" title="This story has not been checked yet. Labels are set within the hour after collection.">Not yet labelled</span>`;
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const words=q=>(q||'').replace(/["“”]/g,' ').split(/\s+/).filter(w=>w.length>1&&!w.startsWith('-')).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const hl=(t,q)=>{const e=esc(t),w=words(q);return w.length?e.replace(new RegExp('('+w.map(esc).join('|')+')','gi'),'<mark>$1</mark>'):e};
const TOPICS={air_pollution:'Air',water_sanitation:'Water and drains',lakes_rivers:'Lakes and rivers',trees_forests_wildlife:'Trees and wildlife',waste_cleanliness:'Garbage',roads_transport:'Roads and transport',housing_land_construction:'Land and construction',disaster_weather:'Weather and disasters',health:'Health',power_electricity:'Electricity',civic_governance:'City government',crime_safety:'Crime and safety',education:'Education'};
const topicName=t=>TOPICS[t]||String(t).replace(/_/g,' ');
function item(d,q){
 const url=safeUrl(d.url),translated=d.title_en&&d.language&&d.language!=='en';
 const human=translated&&String(d.title_en_method||'').startsWith('human:');
 const head=translated?d.title_en:d.title;
 const when=d.published_at?`<time datetime="${esc(d.published_at)}">${esc(fmtDate(d.published_at))}</time>`
  :`<span title="The publisher gave no date. This is when LIVABLE first saw it.">Seen ${esc(fmtDate(d.source_seen_at||d.collected_at))}</span>`;
 const topic=(d.topics||[])[0];
 return `<li class="it" data-id="${esc(d.id)}"><h3 lang="${translated?'en':esc(d.language||'en')}">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${hl(head,q)}</a>`:hl(head,q)}</h3>
  ${d.extract?`<p class="ex">${hl(d.extract,q)}</p>`:''}
  <div class="meta">${when}<span>${esc(d.publisher||'Publisher not recorded')}</span>${topic?`<span>${esc(topicName(topic))}</span>`:''}${d.event_date?`<span>Happened ${esc(fmtDate(d.event_date))}</span>`:''}${d.verification?lab(d.verification):''}${translated?`<span class="mt" title="${esc(MT_CREDIT[d.title_en_method]||'Machine-translated')}">${human?'Translated by LIVABLE':'Machine-translated'}</span>`:''}${url?`<button type="button" class="linkb shr" data-surl="${esc(url)}" data-stitle="${esc(head)}">Share</button>`:''}</div>
  ${translated?`<details class="orig"><summary>Original headline</summary><p lang="${esc(d.language)}">${hl(d.title,q)}</p></details>`:''}
 </li>`}

/* ---------- why this label, and who else reported it (story_details) ---------- */
// Optional: if the database does not have story_details yet, items simply show no extra line.
async function enrich(root){
 const lis=[...root.querySelectorAll('li.it[data-id]:not([data-why])')];if(!lis.length)return;
 for(const li of lis)li.dataset.why='1';
 let rows;try{rows=await rpc('story_details',{ids:'{'+lis.map(l=>+l.dataset.id).filter(Number.isFinite).join(',')+'}'})}catch(e){return}
 const by=new Map((rows||[]).map(r=>[String(r.id),r]));
 for(const li of lis){const r=by.get(li.dataset.id);if(!r||!r.verification)continue;
  const others=(r.others||[]).filter(o=>safeUrl(o.url));
  const hist=(r.history||[]);
  const sum=others.length?`Why “${esc(LABELS[r.verification]||r.verification)}” · ${r.outlets} ${r.outlets==1?'outlet':'outlets'}`:`Why “${esc(LABELS[r.verification]||r.verification)}”`;
  li.insertAdjacentHTML('beforeend',`<details class="why"><summary>${sum}</summary>
   <p class="small">${esc(r.verification_reason||'')}${r.labelled_by==='person'?' Checked by a person at LIVABLE.':' Set automatically from how the story is sourced; it says nothing about whether it is true.'}</p>
   ${others.length?`<p class="small">Also reported by:</p><ul class="also">${others.map(o=>`<li><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.publisher||'Publisher not recorded')}</a>${o.date?` <span class="small">${esc(fmtDate(o.date))}</span>`:''}${o.is_copy?' <span class="small">(near-identical headline, counted with the first)</span>':''}</li>`).join('')}</ul>`:''}
   ${hist.length?`<p class="small">Label history: ${hist.map(h=>`${esc(fmtDate(h.at))}, ${esc(LABELS[h.from]||h.from||'none')} → ${esc(LABELS[h.to]||h.to)}${h.by==='person'?' (by a person)':''}`).join('; ')}. <a href="corrections.html">All corrections</a></p>`:''}
  </details>`)}}

/* ---------- air ---------- */
async function loadAir(){
 const box=$('#airp');box.innerHTML='<p class="state">Loading the latest readings…</p>';
 let rows;
 try{rows=await rpc('latest_air_quality',{city:CITYN[city]})}
 catch(e){T.air={city,fail:true};drawToday();box.innerHTML=`<p class="state">${esc(failText(e,'Air readings'))}</p>${e.status===-1||e.status>=500?retryBtn('air'):''}`;return}
 const pm=(rows||[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&r.value!=null);
 if(!pm.length){T.air={city,none:true};drawToday();box.innerHTML=`<p class="state">No fine dust reading has been published for ${esc(CITYN[city])} yet.</p>`;return}
 pm.sort((a,b)=>(b.monitoring==='continuous')-(a.monitoring==='continuous')||new Date(b.measured_at)-new Date(a.measured_at));
 const top=pm[0];
 let series=[];try{series=(await rpc('air_quality_series',{city:CITYN[city],pollutant:'pm25',hours:24}))||[]}catch(e){}
 series=series.filter(s=>s.station_name===top.station_name&&s.is_measured!==false&&s.value!=null).sort((a,b)=>new Date(a.measured_at)-new Date(b.measured_at));
 const day=series.filter(s=>hoursAgo(s.measured_at)<=24),avg=day.length>=16?day.reduce((a,s)=>a+s.value,0)/day.length:null;
 const stale=hoursAgo(top.measured_at)>3;T.air={city,top,avg,stale};drawToday();
 const verdict=avg!=null?`<span class="verdict${avg>SAFE24?' over':''}">24-hour average ${Math.round(avg)}: ${avg>SAFE24?'above':'within'} the safe limit of ${SAFE24}</span>`
  :`<p class="small limnote">The safe limit of ${SAFE24} µg/m³ applies to a 24-hour average. There are not enough readings from the last 24 hours to work one out, so this single reading is not judged against it.</p>`;
 box.innerHTML=`<div>
   <div class="big cnt" data-n="${Math.round(top.value)}">${Math.round(top.value)}</div>
   <p class="unit">${esc(top.unit||'µg/m³')} fine dust (PM2.5), ${top.averaging==='1h'?'hourly reading':top.averaging==='24h'?'24-hour average':'latest reading'}<br>${esc(top.station_name)}, ${esc(fmtWhen(top.measured_at))}${stale?' · no newer reading yet':''}</p>
   ${verdict}
  </div>
  <div>${series.length>1?chart(series):''}
   <table class="stations"><thead><tr><th>Station</th><th>PM2.5</th></tr></thead><tbody>
   ${pm.map((r,i)=>`<tr${i>=3?' class="hide xs"':''}><td>${esc(r.station_name)}<span class="small">${esc([r.operator,r.monitoring==='continuous'?'continuous monitor':r.monitoring==='manual'?'manual sampling':r.monitoring].filter(Boolean).join(' · '))}</span></td><td><b class="cnt" data-n="${Math.round(r.value)}">${Math.round(r.value)}</b> <span class="small">${esc(fmtTime(r.measured_at))}</span></td></tr>`).join('')}
   </tbody></table>${pm.length>3?`<button type="button" class="linkb allst">All ${pm.length} stations</button>`:''}
  </div>
  <p class="src">Source: ${esc([...new Set(pm.map(r=>r.source_name).filter(Boolean))].join(', ')||'official monitoring stations')} · ${pm.length} ${pm.length===1?'station':'stations'}. Areas without a station are not estimated.</p>`;
 play($('#air'))}
function chart(s){
 const W=600,H=150,t0=new Date(s[0].measured_at),t1=new Date(s[s.length-1].measured_at),span=Math.max(1,t1-t0);
 const max=Math.max(SAFE24*1.25,...s.map(x=>x.value))*1.08,x=d=>((new Date(d)-t0)/span*W).toFixed(1),y=v=>(H-v/max*H).toFixed(1);
 const pts=s.map(p=>x(p.measured_at)+','+y(p.value)).join(' ');
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="PM2.5 at ${esc(s[0].station_name)} over the last 24 hours, from ${Math.round(Math.min(...s.map(v=>v.value)))} to ${Math.round(Math.max(...s.map(v=>v.value)))}">
  <defs><clipPath id="airclip"><rect class="rv" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
  <line class="lim" x1="0" x2="${W}" y1="${y(SAFE24)}" y2="${y(SAFE24)}"/>
  <g clip-path="url(#airclip)"><polygon class="ar" points="0,${H} ${pts} ${W},${H}"/><polyline class="ln" points="${pts}"/></g></svg>
  <div class="axis"><span>${esc(fmtWhen(s[0].measured_at))}</span><span>Dashed: safe 24-hour limit, ${SAFE24}</span><span>${esc(fmtTime(s[s.length-1].measured_at))}</span></div>`}

/* ---------- motion: things count up and draw in when they come into view ---------- */
const RMQ=matchMedia('(prefers-reduced-motion: reduce)');
function countUp(el){const n=+el.dataset.n;if(!isFinite(n))return;if(RMQ.matches){el.textContent=nfmt(n);return}
 const t0=performance.now(),d=900;const step=t=>{const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=nfmt(Math.round(n*e));if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
const nfmt=v=>new Intl.NumberFormat('en-IN').format(v);
function play(sec){if(!sec)return;
 if(!sec.classList.contains('seen')){return} // runs when the section scrolls into view
 sec.classList.remove('play');void sec.offsetWidth;sec.classList.add('play');
 for(const el of sec.querySelectorAll('.cnt'))countUp(el);
 for(const el of sec.querySelectorAll('.nbig')){const v=+el.textContent.replace(/[^\d]/g,'');if(el.textContent.trim()&&/^\s*[\d,]+\s*$/.test(el.textContent)){el.dataset.n=v;countUp(el)}}}
const seenIO=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){en.target.classList.add('seen');play(en.target);seenIO.unobserve(en.target)}},{threshold:.18});
for(const el of $$('.sec'))seenIO.observe(el);

/* ---------- today: a 30-second brief for busy people ---------- */
// Everything here is counted from the same public records shown below. No summaries are written by a machine.
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const REEL=new Set(['bhopal','dehradun']); // cities the swipe view covers so far
let follows=new Set(store.get('livable-follows',[])); // shared with the swipe view
const T={air:null,news:null,last:null};
const ago=v=>{const h=hoursAgo(v);return h<1?'less than an hour ago':h<24?`${Math.round(h)} hour${Math.round(h)===1?'':'s'} ago`:h<48?'yesterday':`${Math.round(h/24)} days ago`};
const headOf=d=>d.title_en&&d.language!=='en'?d.title_en:d.title;
const readable=d=>(d.language||'en')==='en'||!!d.title_en;
// The "last visit" stays fixed for this browsing session, so a reload does not wipe out what is new.
function lastVisit(c){const k='livable-sincebase-'+c;let v=null;try{v=sessionStorage.getItem(k)}catch(e){}
 if(v===null){v=store.get('livable-lastseen-'+c,null)||'';try{sessionStorage.setItem(k,v)}catch(e){}}return v||null}
async function loadToday(){
 const c=city;T.news=null;T.last=lastVisit(c);drawToday();
 const since=T.last&&hoursAgo(T.last)>24?Math.min(hoursAgo(T.last)/24,14):1;
 try{const rows=await rpc('search_documents',{city:CITYN[c],date_from:isoDaysAgo(Math.ceil(since)),lim:100});if(c!==city)return;
  T.news={rows:rows||[],full:(rows||[]).length>=100}}catch(e){if(c!==city)return;T.news={fail:e}}
 drawToday()}
function drawToday(){
 const L=[],row=(k,html,href,cls='')=>L.push(`<li${cls?` class="${cls}"`:''}><span class="k">${k}</span><p>${html}</p>${href?`<a class="go" href="${href}" aria-label="More: ${esc(k)}">→</a>`:''}</li>`);
 const a=T.air&&T.air.city===city?T.air:null;
 if(!a)row('Air','<span class="small">Loading…</span>');
 else if(a.fail||a.none)row('Air',`<span class="small">${a.none?'No official fine dust reading for '+esc(CITYN[city])+' yet.':'Air readings could not load just now.'}</span>`);
 else row('Air',`<b>${Math.round(a.top.value)}</b> µg/m³ fine dust at ${esc(a.top.station_name)}, ${esc(fmtWhen(a.top.measured_at))}.${a.avg!=null?` ${a.avg>SAFE24?'<b class="over">Above</b>':'Within'} the safe 24-hour limit.`:''}${a.stale?' <span class="small">No newer reading yet.</span>':''}`,'#air');
 const n=T.news;
 if(!n)row('News','<span class="small">Loading…</span>');
 else if(n.fail)row('News',`<span class="small">${esc(failText(n.fail,'News stories'))}</span>`);
 else{
  const day=n.rows.filter(d=>hoursAgo(d.sort_date)<=24),plus=n.full&&day.length===n.rows.length?'+':'';
  const tc={};for(const d of day)for(const t of d.topics||[])tc[t]=(tc[t]||0)+1;
  const top=Object.entries(tc).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([t])=>topicName(t));
  const list=top.length>1?top.slice(0,-1).join(', ')+' and '+top[top.length-1]:top[0];
  row('News',day.length?`<b>${day.length}${plus}</b> local ${day.length===1?'story':'stories'} in the last 24 hours${list?`, most about ${esc(list)}`:''}.`:`No new stories tagged ${esc(CITYN[city])} in the last 24 hours.`,'#news');
  if(T.last){const nw=n.rows.filter(d=>new Date(d.collected_at)>new Date(T.last)).length;
   row('Since you',nw?`<b>${nw}${n.full?'+':''}</b> new since your last visit, ${esc(ago(T.last))}.`:`Nothing new since your last visit, ${esc(ago(T.last))}.`,nw?'#news':'')}
  else row('Since you','<span class="small">First visit on this device. Next time, this line shows what is new since you last looked.</span>');
  if(follows.size){const mine=n.rows.filter(d=>readable(d)&&(d.topics||[]).some(t=>follows.has(t))).slice(0,3);
   row('For you',mine.length?`<span class="fy">${mine.map(d=>{const u=safeUrl(d.url);return `<span>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(headOf(d))}</a>`:esc(headOf(d))} <span class="small">${esc(topicName((d.topics||[]).find(t=>follows.has(t))))} · ${esc(fmtDate(d.sort_date))}</span></span>`}).join('')}</span>`
    :`<span class="small">Nothing new lately about ${esc([...follows].map(topicName).join(', '))}.</span>`)}
 }
 // still open: a hand-checked follow-up with its source
 const open=(window.LIVABLE_REEL_CARDS||[]).find(c=>c.kind==='record'&&c.type==='followup'&&c.city===city);
 if(open){const src=(open.sources||[])[0],u=src&&safeUrl(src.url);
  row('Still open',`${esc(open.title)} <span class="small">${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(src.name)}</a>, `:''}checked by LIVABLE ${esc(fmtDate(open.checked))}.</span>`,REEL.has(city)?`reel.html?city=${city}`:'')}
 $('#tdList').innerHTML=L.join('');
 $('#tdWhen').textContent=`What changed, in 30 seconds. Updated ${fmtTime(new Date())}.`;
 $('#tdReel').classList.toggle('hide',!REEL.has(city));$('#tdReel').href=`reel.html?city=${city}`}
function drawChips(){$('#tdChips').innerHTML=Object.entries(TOPICS).filter(([t])=>t!=='crime_safety').map(([t,nm])=>`<button type="button" class="chip" data-follow="${t}" aria-pressed="${follows.has(t)}">${esc(nm)}</button>`).join('')}
drawChips();
// remember this visit when the person leaves, so the next visit can say what is new
const saveSeen=()=>store.set('livable-lastseen-'+city,new Date().toISOString());
addEventListener('pagehide',saveSeen);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveSeen()});

let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}
document.addEventListener('click',async e=>{
 const f=e.target.closest('[data-follow]');
 if(f){const t=f.dataset.follow;follows.has(t)?follows.delete(t):follows.add(t);store.set('livable-follows',[...follows]);f.setAttribute('aria-pressed',follows.has(t));drawToday();
  toast(follows.has(t)?`Following ${topicName(t)}. New stories about it show up in Today.`:`Stopped following ${topicName(t)}.`);return}
 const s=e.target.closest('[data-surl]');
 if(s){const title=s.dataset.stitle,url=s.dataset.surl;
  try{if(navigator.share){await navigator.share({title,text:`${title} (found on LIVABLE)`,url});return}
   await navigator.clipboard.writeText(`${title}\n${url}\nFound on LIVABLE: ${location.origin}/`);toast('Link copied.')}catch(err){if(err&&err.name!=='AbortError')toast('Could not share from this browser.')}}});

/* ---------- install as an app ---------- */
let deferred=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const showInstall=()=>$('#tdInstall').classList.toggle('hide',!!standalone||!(deferred||isIOS));
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;showInstall()});
addEventListener('appinstalled',()=>{deferred=null;showInstall();toast('Installed. LIVABLE is on your home screen.')});
$('#tdInstall').addEventListener('click',async()=>{if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;showInstall()}else if(isIOS)toast('Tap the Share button, then “Add to Home Screen”.')});
showInstall();
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

/* ---------- language ---------- */
// English by default. Hindi stories are one tap away. Translated Hindi headlines count as English
// only once a translation exists (title_en), and are marked as such.
let LANG='en',LANG_RPC=null; // LANG_RPC: does search_documents accept `lang`? null = not known yet
const wantLang=d=>LANG==='all'||(LANG==='en'?(d.language||'en')==='en'||!!d.title_en:(d.language||'en')===LANG);
async function docs(params,st){
 if(LANG!=='all'&&LANG_RPC!==false){
  try{const rows=await rpc('search_documents',{...params,lang:LANG,lim:PAGE,off:st.raw});LANG_RPC=true;
   st.raw+=rows.length;st.total=rows[0]?.total_count??st.raw;st.done=st.raw>=st.total;return rows}
  catch(e){if(e.status===400||e.status===404)LANG_RPC=false;else throw e}}
 if(LANG==='all'){const rows=await rpc('search_documents',{...params,lim:PAGE,off:st.raw});
  st.raw+=rows.length;st.total=rows[0]?.total_count??st.raw;st.done=st.raw>=st.total;return rows}
 // Stopgap until the database can filter by language: fetch larger pages and filter here.
 const out=[];let n=0;st.total=null;
 while(out.length<PAGE&&!st.done&&n<4){const r=await rpc('search_documents',{...params,lim:100,off:st.raw});n++;
  st.raw+=r.length;st.done=!r.length||st.raw>=(r[0]?.total_count??0);out.push(...r.filter(wantLang))}
 return out}
function setLang(l){LANG=l;for(const b of $$('[data-lang]'))b.setAttribute('aria-pressed',b.dataset.lang===l)}
const langWord=()=>LANG==='en'?'English':LANG==='hi'?'Hindi':'';

/* ---------- latest news ---------- */
let NS={raw:0,done:false,shown:0},newsCity=true;
function setScope(c){newsCity=c;for(const b of $$('[data-scope]'))b.setAttribute('aria-pressed',(b.dataset.scope==='city')===c)}
async function loadNews(more,auto=true){
 const list=$('#newsList');if(!more){NS={raw:0,done:false,shown:0};list.innerHTML='<li class="state">Loading…</li>';$('#newsNote').classList.add('hide')}
 $('#newsMore').disabled=true;
 try{
  let rows=await docs({city:newsCity?CITYN[city]:null},NS);
  if(!more&&!rows.length&&newsCity&&auto){const st={raw:0,done:false},all=await docs({},st);
   if(all.length){setScope(false);NS=st;rows=all;$('#newsNote').textContent=`No ${langWord()} story is tagged ${CITYN[city]} yet, so this shows all ${langWord()} stories collected.`.replace(/\s+/g,' ');$('#newsNote').classList.remove('hide')}}
  if(!more)list.innerHTML='';
  if(!rows.length&&!more){list.innerHTML=`<li class="state">No ${esc(langWord())} stories ${newsCity?`tagged ${esc(CITYN[city])} `:''}collected yet.${LANG==='en'?' Try Hindi.':''}</li>`.replace(/\s+/g,' ');$('#newsMore').classList.add('hide');return}
  list.insertAdjacentHTML('beforeend',rows.map(d=>item(d,'')).join(''));NS.shown+=rows.length;enrich(list);
  $('#newsMore').classList.toggle('hide',NS.done);
 }catch(e){if(!more)list.innerHTML=`<li class="state">${esc(failText(e,'News stories'))} ${e.status===-1||e.status>=500?retryBtn('news'):''}</li>`}
 finally{$('#newsMore').disabled=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-scope]');if(b){setScope(b.dataset.scope==='city');loadNews(false,false);if(S.q||S.topic)runSearch(false);return}
 const l=e.target.closest('[data-lang]');if(l&&l.dataset.lang!==LANG){setLang(l.dataset.lang);loadNews(false);if(S.q||S.topic)runSearch(false)}});
$('#newsMore').addEventListener('click',()=>loadNews(true));

/* ---------- search ---------- */
let S={q:'',when:'',topic:'',st:{raw:0,done:false},shown:0},seq=0;
async function runSearch(more){
 const my=++seq,res=$('#results');
 if(!more){S.st={raw:0,done:false};S.shown=0;const on=!!(S.q||S.topic);$('#latest').classList.toggle('hide',on);$('#found').classList.toggle('hide',!on);$('#qclear').classList.toggle('hide',!on);if(!on){res.innerHTML='';$('#count').textContent='';$('#resMore').classList.add('hide');return}res.innerHTML='<li class="state">Searching…</li>'}
 $('#resMore').disabled=true;
 try{
  const rows=await docs({q:S.q,topic:S.topic,date_from:S.when?isoDaysAgo(+S.when):null,city:newsCity?CITYN[city]:null},S.st);
  if(my!==seq)return;
  if(!more)res.innerHTML='';
  if(!rows.length&&!more){$('#count').textContent='';res.innerHTML=`<li class="state">Nothing found${S.q?` for “${esc(S.q)}”`:''}${S.topic?` in ${esc(topicName(S.topic))}`:''}${LANG!=='all'?` in ${langWord()}`:''}. Try fewer words, another subject, ${LANG==='en'?'Hindi, ':''}or any time.</li>`;$('#resMore').classList.add('hide');return}
  res.insertAdjacentHTML('beforeend',rows.map(d=>item(d,S.q)).join(''));S.shown+=rows.length;enrich(res);
  const n=S.st.total??S.shown,pre=S.st.total==null&&!S.st.done?'Showing ':'';
  $('#count').textContent=`${pre}${n} ${LANG!=='all'?langWord()+' ':''}${n==1?'result':'results'}${S.q?` for “${S.q}”`:''}${S.topic?` in ${topicName(S.topic)}`:''}${newsCity?', tagged '+CITYN[city]:''}, newest first`;
  $('#resMore').classList.toggle('hide',S.st.done);
 }catch(e){if(my!==seq)return;if(!more){$('#count').textContent='';res.innerHTML=`<li class="state">${esc(failText(e,'Search results'))} ${e.status===-1||e.status>=500?retryBtn('search'):''}</li>`}}
 finally{$('#resMore').disabled=false}}
const startSearch=q=>{S.q=q.trim();$('#q').value=S.q;runSearch(false)};
$('#sform').addEventListener('submit',e=>{e.preventDefault();S.when=$('#when').value;S.topic=$('#topic').value;startSearch($('#q').value)});
$('#topic').innerHTML='<option value="">Any subject</option>'+Object.entries(TOPICS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');
$('#topic').addEventListener('change',e=>{S.topic=e.target.value;S.q=$('#q').value.trim();runSearch(false)});
$('#when').addEventListener('change',e=>{S.when=e.target.value;if(S.q)runSearch(false)});
$('#qclear').addEventListener('click',()=>{S.topic='';$('#topic').value='';S.when='';$('#when').value='';startSearch('');$('#q').focus()});
$('#ftoggle').addEventListener('click',e=>{const b=e.currentTarget,o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!o);$('#filters').classList.toggle('hide',o)});
$('#resMore').addEventListener('click',()=>runSearch(true));

/* ---------- city, hero, page ---------- */
function fitWord(){const h=$('.hword'),box=h.parentElement;h.style.fontSize='100px';const cs=getComputedStyle(box),inner=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),w=h.scrollWidth,avail=innerWidth>960?inner-378:inner;h.style.fontSize=Math.max(60,Math.min(260,100*avail*.98/w))+'px'}
function heroPic(){const ph=PHOTO[city],img=$('#heroPhoto'),cv=$('#heroCv');if(ph){img.src=ph;img.classList.remove('hide');cv.classList.add('hide');return}img.classList.add('hide');cv.classList.remove('hide');requestAnimationFrame(()=>drawSky(cv,city,innerWidth<=720?520:960))}
const ORDER=Object.keys(CITYN);
function markCity(){const btns=$$('[data-city]');let on=null;for(const b of btns){const a=b.dataset.city===city;b.setAttribute('aria-current',a?'true':'false');if(a)on=b}
 const pill=$('.cpill');if(on&&pill){pill.style.width=on.offsetWidth+'px';pill.style.transform=`translateX(${on.offsetLeft}px)`;
  const tr=$('#cities');const l=on.offsetLeft-tr.clientWidth/2+on.offsetWidth/2;tr.scrollTo({left:l,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}}
function setCity(c,dir=0){city=c;try{localStorage.setItem('livable-city',c)}catch(e){}
 for(const el of $$('[data-cityname]'))el.textContent=CITYN[city];
 markCity();$('#early').classList.toggle('hide',!EARLY.has(city));
 document.dispatchEvent(new CustomEvent('livable:city',{detail:{city,dir}}));play($('#numbers'));
 $('#hcity').textContent=CITYN[city];document.title=`LIVABLE · ${CITYN[city]}`;fitWord();heroPic();
 setScope(true);loadToday();loadAir();loadNews(false).then(()=>{if(S.q)runSearch(false)})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-city]');if(b&&b.dataset.city!==city)setCity(b.dataset.city,ORDER.indexOf(b.dataset.city)>ORDER.indexOf(city)?1:-1)});
document.addEventListener('livable:step',e=>{const i=ORDER.indexOf(city)+e.detail.dir;if(i>=0&&i<ORDER.length)setCity(ORDER[i],e.detail.dir)});
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('[data-city]');if(!b||!['ArrowLeft','ArrowRight'].includes(e.key))return;const i=ORDER.indexOf(city)+(e.key==='ArrowRight'?1:-1);if(i>=0&&i<ORDER.length){setCity(ORDER[i],e.key==='ArrowRight'?1:-1);$(`[data-city="${ORDER[i]}"]`).focus()}});
document.addEventListener('click',e=>{
 const as=e.target.closest('.allst');if(as){for(const t of $$('#airp tr.xs'))t.classList.remove('hide');as.remove();return}
 const r=e.target.closest('[data-retry]');if(r){const k=r.dataset.retry;k==='air'?loadAir():k==='news'?loadNews(false):runSearch(false)}});
$('#legend').innerHTML=Object.keys(LABELS).map(k=>`<li>${lab(k)} <span class="small">${esc(LDESC[k])}</span></li>`).join('');
const io=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting)for(const a of $$('.nav a'))a.classList.toggle('on',a.getAttribute('href')==='#'+en.target.id)},{rootMargin:'-45% 0px -50% 0px'});
for(const id of ['today','numbers','air','news','about'])io.observe(document.getElementById(id));
let rz,lastW=innerWidth;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{fitWord();markCity();if(Math.abs(innerWidth-lastW)>120){lastW=innerWidth;heroPic()}},200)});
if(document.fonts)document.fonts.ready.then(()=>{fitWord();markCity()});
setCity(city);
})();
