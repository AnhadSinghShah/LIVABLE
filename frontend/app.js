/* LIVABLE public site. Reads only from LIVABLE's public, read-only database functions.
   Nothing here is sample data: if the database has nothing, the page says so. */
'use strict';
document.documentElement.classList.add('js'); // CSS hides content for the reveal motion only when scripts run
(()=>{
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CITYN={bhopal:'Bhopal',dehradun:'Dehradun',delhi:'Delhi',mumbai:'Mumbai',bengaluru:'Bengaluru',lucknow:'Lucknow'};
const beta=()=>city!=='bhopal'; // the other cities show only what they have, under one banner
const MT_CREDIT={'mt:nllb-200-3.3B':'Machine-translated with Meta NLLB-200','mt:nllb-200-distilled-600M':'Machine-translated with Meta NLLB-200'};
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const LDESC={verified:'A person at LIVABLE checked it against a primary record plus an independent check. Never given automatically.',officially_reported:'Comes from a government body\'s own publication. Says what the government says, not that it is true.',independently_reported:'Reported separately by at least two outlets with different owners, not copies of one another.',citizen_submitted:'Sent by a resident. Shown only after LIVABLE checks place and date.',unconfirmed:'Reported by one outlet so far, or only by copies of one report. Read as “reported by”, not as fact.',disputed:'Credible sources disagree. Both are shown. Set by a person.',no_public_update_found:'We searched and found nothing said since. Set by a person, with the date of the search.'};
const stn=s=>String(s||'').replace(/,\s*[^,]+?\s+-\s+[A-Z]{2,}$/,''); // "T T Nagar, Bhopal - MPPCB" -> "T T Nagar"
const SAFE24=60; // India's national standard for PM2.5, 24-hour average, µg/m³
// India's AQI bands for PM2.5 (CPCB), meant for 24-hour averages; used on the latest readings only as a rough guide
const BANDS=[[30,'Good','b1'],[60,'Satisfactory','b2'],[90,'Moderate','b3'],[120,'Poor','b4'],[250,'Very poor','b5'],[Infinity,'Severe','b6']];
const band=v=>BANDS.find(b=>Math.round(v)<=b[0]);
const BANDS_HI={Good:'अच्छी',Satisfactory:'संतोषजनक',Moderate:'मध्यम',Poor:'खराब','Very poor':'बहुत खराब',Severe:'गंभीर'};
const bandTag=v=>{const b=band(v);return `<span class="band ${b[2]}">${b[1]}</span>`};
const PAGE=10;
// every visit opens on Bhopal unless the link names a city (?city=dehradun, for reels and bio links); a city picked here is still remembered for the swipe view
const qcity=new URLSearchParams(location.search).get('city');
let city=CITYN[qcity]?qcity:'bhopal';

/* ---------- dates, always shown in India time ---------- */
const TZ='Asia/Kolkata';
// formatters are made once: building one is slow and these run for every story on the page
const YF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,year:'numeric'}),DM=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,day:'numeric',month:'short'}),DMY=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,day:'numeric',month:'short',year:'numeric'}),TF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:true}),DAY=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,weekday:'long',day:'numeric',month:'long'}),ATHI=new Intl.DateTimeFormat('hi-IN',{timeZone:TZ,day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}),DAYHI=new Intl.DateTimeFormat('hi-IN',{timeZone:TZ,weekday:'long',day:'numeric',month:'long'});
const yearOf=d=>YF.format(d);
const fmtDate=v=>{if(!v)return'';const d=new Date(v.length===10?v+'T12:00:00+05:30':v);if(isNaN(d))return'';return (yearOf(d)!==yearOf(new Date())?DMY:DM).format(d)};
const fmtTime=v=>{const d=new Date(v);return isNaN(d)?'':TF.format(d).replace(/\s?(am|pm)/i,(m,a)=>' '+a.toLowerCase())};
const fmtWhen=v=>`${fmtTime(v)}, ${fmtDate(v)}`;
const hoursAgo=v=>(Date.now()-new Date(v))/36e5;
const isoDaysAgo=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);

/* ---------- database calls ---------- */
const configured=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey);
class ApiError extends Error{constructor(m,status){super(m);this.status=status}}
// A read that fails for a passing reason (no answer, too many at once) is asked twice more, the last time from the database itself, before anyone is told
async function rpc(fn,params){
 if(!configured)throw new ApiError('not configured',0);
 for(const [i,base] of [CFG.readUrl,CFG.readUrl,CFG.supabaseUrl].entries())
  try{return await read(base,fn,params)}catch(e){if(i===2||e.status!==-1&&e.status!==429&&e.status<500)throw e;await new Promise(r=>setTimeout(r,700*(i+1)))}}
async function read(base,fn,params){
 const u=new URL(`${base}/rest/v1/rpc/${fn}`);
 for(const [k,v] of Object.entries(params))if(v!==null&&v!==undefined&&v!=='')u.searchParams.set(k,v);
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);
 try{const r=await fetch(u,{headers:Object.assign({apikey:CFG.supabaseAnonKey,Accept:'application/json'},/^eyJ/.test(CFG.supabaseAnonKey)?{Authorization:'Bearer '+CFG.supabaseAnonKey}:{}),signal:ac.signal});
  if(!r.ok)throw new ApiError('HTTP '+r.status,r.status);return await r.json()}
 catch(e){if(e instanceof ApiError)throw e;throw new ApiError(e.name==='AbortError'?'timeout':'network',-1)}
 finally{clearTimeout(t)}}
const failText=(e,what)=>e.status===0?`LIVABLE is not connected to its database yet, so there is nothing to show here.`
 :e.status===404?`${what} are being collected but are not yet published to the website.`
 :`${what} did not load. Check your connection.`;
const retryBtn=id=>`<button type="button" class="btn" data-retry="${id}">Try again</button>`;

/* ---------- labels and items ---------- */
const lab=v=>v&&LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:`<span class="lab none" title="This story has not been checked yet. Labels are set within the hour after collection.">Not yet labelled</span>`;
const info=window.LIVABLE_INFO;
// build_site_pages.py writes Bhopal's latest numbers into the page, marked data-made. They stay until live ones arrive, and stay for good if those cannot be read.
const kept=el=>city==='bhopal'&&!!el.querySelector('[data-made]');
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const words=q=>(q||'').replace(/["“”]/g,' ').split(/\s+/).filter(w=>w.length>1&&!w.startsWith('-')).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
// match on the raw text, then escape each piece, so a search word never lands inside an &entity;
const hl=(t,q)=>{const w=words(q);return w.length?String(t??'').split(new RegExp('('+w.join('|')+')','gi')).map((p,i)=>i%2?`<mark>${esc(p)}</mark>`:esc(p)).join(''):esc(t)};
const TOPICS={air_pollution:'Air',water_sanitation:'Water and drains',lakes_rivers:'Lakes and rivers',trees_forests_wildlife:'Trees and wildlife',waste_cleanliness:'Garbage',roads_transport:'Roads and transport',housing_land_construction:'Land and construction',disaster_weather:'Weather and disasters',health:'Health',power_electricity:'Electricity',civic_governance:'City government',crime_safety:'Crime and safety',education:'Education'};
const topicName=t=>TOPICS[t]||String(t).replace(/_/g,' ');
// A machine translation can turn a headline's meaning around, so the publisher's own words come first and the English sits under them.
const inEnglish=d=>d.title_en&&d.language&&d.language!=='en';
const isMT=d=>!String(d.title_en_method||'').startsWith('human:');
const enLine=d=>inEnglish(d)?`<span class="en" lang="en"><span class="enk">${isMT(d)?'Machine-translated':'In English'}</span> ${esc(d.title_en)}</span>`:'';
function item(d,q){
 const url=safeUrl(d.url),head=d.title,mt=isMT(d);
 const when=d.published_at?`<time datetime="${esc(d.published_at)}">${esc(fmtDate(d.published_at))}</time>`
  :`<span title="The publisher gave no date. This is when LIVABLE first saw it.">Seen ${esc(fmtDate(d.source_seen_at||d.collected_at))}</span>`;
 const topic=(d.topics||[])[0];
 return `<li class="it" data-id="${esc(d.id)}"><h3 lang="${esc(d.language||'en')}">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${hl(head,q)}</a>`:hl(head,q)}</h3>
  ${inEnglish(d)?`<p class="en" lang="en"><span class="enk"${mt?` title="${esc(MT_CREDIT[d.title_en_method]||'Machine-translated')}"`:''}>${mt?'Machine-translated':'Translated by LIVABLE'}</span> ${hl(d.title_en,q)}</p>`:''}
  ${d.extract?`<p class="ex">${hl(d.extract,q)}</p>`:''}
  <div class="meta">${when}<span>${esc(d.publisher||'Publisher not recorded')}</span>${topic?`<span>${esc(topicName(topic))}</span>`:''}${d.event_date?`<span>Happened ${esc(fmtDate(d.event_date))}</span>`:''}${lab(d.verification)}${url?`<button type="button" class="linkb shr" data-surl="${esc(url)}" data-stitle="${esc(head)}">Share</button>`:''}</div>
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
   ${hist.length?`<p class="small">Label history: ${hist.map(h=>`${esc(fmtDate(h.at))}, ${esc(LABELS[h.from]||h.from||'none')} → ${esc(LABELS[h.to]||h.to)}${h.by==='person'?' (by a person)':''}`).join('; ')}. <a href="corrections">All corrections</a></p>`:''}
  </details>`)}}

/* ---------- air ---------- */
const airWindow=3*36e5;
const pastWindow=when=>Date.now()-Date.parse(when)>airWindow;
async function loadAir(){
 const c=city,box=$('#airp');if(!kept(box))box.innerHTML='<p class="state ld" aria-label="Loading"></p>';
 const day24=rpc('air_quality_series',{city:CITYN[c],pollutant:'pm25',hours:24}).catch(()=>[]); // asked for at the same time, not after
 let rows;
 try{rows=await rpc('latest_air_quality',{city:CITYN[c]})}
 catch(e){if(c!==city)return;T.air={city,fail:true};drawToday();if(kept(box))box.querySelector('.chart')?.remove();else box.innerHTML=`<p class="state">${esc(failText(e,'Air readings'))}</p>${e.status===-1||e.status>=500?retryBtn('air'):''}`;return}
 if(c!==city)return; // the city changed while this was loading
 const pm=(rows||[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&
  r.value!=null&&String(r.value).trim()!==''&&Number.isFinite(+r.value)&&r.value>=0&&
  r.measured_at&&Date.parse(r.measured_at)<=Date.now()).map(r=>({...r,value:+r.value}));
 if(!pm.length){T.air={city,none:true};drawToday();box.innerHTML=`<p class="state">No fine dust reading has been published for ${esc(CITYN[c])} yet.</p>`;return}
 pm.sort((a,b)=>b.value-a.value);
 // the headline is the plain average of the stations that reported around the same time; old readings stay in the table only
 const newest=Math.max(...pm.map(r=>+new Date(r.measured_at))),fresh=pm.filter(r=>newest-new Date(r.measured_at)<=airWindow);
 const now=fresh.reduce((a,r)=>a+r.value,0)/fresh.length,worst=fresh[0],when=new Date(newest).toISOString(),stale=pastWindow(when);
 const series=(await day24)||[];
 if(c!==city)return;
 // the chart and the 24-hour check use the station with the most readings
 const by={};for(const s of series)if(s.is_measured!==false&&s.value!=null&&hoursAgo(s.measured_at)<=24)(by[s.station_name]=by[s.station_name]||[]).push(s);
 const day=(Object.values(by).sort((a,b)=>b.length-a.length)[0]||[]).sort((a,b)=>new Date(a.measured_at)-new Date(b.measured_at));
 const avg=day.length>=16?day.reduce((a,s)=>a+s.value,0)/day.length:null;
 T.air={city,now,n:fresh.length,worst,when,stale};drawToday();
 const where=fresh.length>1?`average of ${fresh.length} stations`:esc(stn(worst.station_name));
 const verdict=avg!=null?`<span class="verdict${avg>SAFE24?' over':''}">24 hours, ${esc(stn(day[0].station_name))}: ${Math.round(avg)} · ${avg>SAFE24?'over':'within'} the safe ${SAFE24}</span>`:'';
 const guide=`A rough guide, not the official AQI. The bands are India’s, and are meant for a 24-hour average; these are single readings${fresh.length>1?', averaged across stations':''}.${avg==null?' There are not enough readings from the last 24 hours to compare with the safe limit of '+SAFE24+'.':''} Areas without a station are not estimated. Stations: ${[...new Set(pm.map(r=>[r.operator,r.monitoring==='continuous'?'continuous monitors':r.monitoring==='manual'?'manual sampling':r.monitoring].filter(Boolean).join(', ')).filter(Boolean))].join('; ')}.`;
 box.innerHTML=`<div>
   <div class="airn"><div class="big cnt" data-n="${Math.round(now)}">${Math.round(now)}</div>${bandTag(now)} ${info('air','What this number means',esc(guide))}</div>
   <p class="unit">${esc(worst.unit||'µg/m³')} fine dust (PM2.5), ${where}<br>${esc(fmtWhen(when))}${stale?' · no newer reading yet':''}</p>
   ${verdict}
  </div>
  <div>${day.length>1?chart(day):''}
   <table class="stations"><thead><tr><th>Station</th><th>PM2.5</th></tr></thead><tbody>
   ${pm.map((r,i)=>`<tr${i>=3?' class="hide xs"':''}><td>${esc(stn(r.station_name))}</td><td><b class="cnt" data-n="${Math.round(r.value)}">${Math.round(r.value)}</b> <span class="small">${band(r.value)[1]}, ${esc(hoursAgo(r.measured_at)>20?fmtWhen(r.measured_at):fmtTime(r.measured_at))}</span></td></tr>`).join('')}
   </tbody></table>${pm.length>3?`<button type="button" class="linkb allst">All ${pm.length} stations</button>`:''}
  </div>
  <p class="src">Source: ${esc([...new Set(pm.map(r=>r.source_name).filter(Boolean))].join(', ')||'official monitoring stations')}</p>`;
 play($('#air'))}
function chart(s){
 const W=600,H=150,t0=new Date(s[0].measured_at),t1=new Date(s[s.length-1].measured_at),span=Math.max(1,t1-t0);
 const max=Math.max(SAFE24*1.25,...s.map(x=>x.value))*1.08,x=d=>((new Date(d)-t0)/span*W).toFixed(1),y=v=>(H-v/max*H).toFixed(1);
 const pts=s.map(p=>x(p.measured_at)+','+y(p.value)).join(' ');
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="PM2.5 at ${esc(s[0].station_name)} over the last 24 hours, from ${Math.round(Math.min(...s.map(v=>v.value)))} to ${Math.round(Math.max(...s.map(v=>v.value)))}">
  <defs><clipPath id="airclip"><rect class="rv" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
  <line class="lim" x1="0" x2="${W}" y1="${y(SAFE24)}" y2="${y(SAFE24)}"/>
  <g clip-path="url(#airclip)"><polygon class="ar" points="0,${H} ${pts} ${W},${H}"/><polyline class="ln" points="${pts}"/></g></svg>
  <div class="axis"><span>${esc(fmtWhen(s[0].measured_at))}</span><span>Dashed: safe limit, ${SAFE24}</span><span>${esc(fmtTime(s[s.length-1].measured_at))}</span></div>`}

/* ---------- motion: things count up and draw in when they come into view ---------- */
const RMQ=matchMedia('(prefers-reduced-motion: reduce)');
const nfmt=v=>new Intl.NumberFormat('en-IN').format(v);
function play(sec){if(!sec)return;
 if(!sec.classList.contains('seen')){return} // runs when the section scrolls into view
 sec.classList.remove('play');void sec.offsetWidth;sec.classList.add('play');
}
// any part of a section in view counts: a share of a tall section (the feed, after Show more) could never be reached, leaving it blank
const seenIO=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){en.target.classList.add('seen');play(en.target);seenIO.unobserve(en.target)}},{rootMargin:'0px 0px -10% 0px'});
for(const el of $$('.sec'))seenIO.observe(el);

/* ---------- today: a 30-second brief for busy people ---------- */
// Everything here is counted from the same public records shown below. No summaries are written by a machine.
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let follows=new Set(store.get('livable-follows',[])); // shared with the swipe view
const T={air:null,news:null,last:null};
const ago=v=>{const h=hoursAgo(v);return h<1?'less than an hour ago':h<24?`${Math.round(h)} hour${Math.round(h)===1?'':'s'} ago`:h<48?'yesterday':`${Math.round(h/24)} days ago`};
const headOf=d=>d.title_en&&d.language!=='en'?d.title_en:d.title;
const headHtml=d=>`<span lang="${esc(d.language||'en')}">${esc(d.title)}</span>`;
const readable=d=>(d.language||'en')==='en'||!!d.title_en;
const unasked=d=>readable(d)&&window.LIVABLE_RANK.evidence(d)&&window.LIVABLE_CALM(d); // for every list a person did not search for
// The "last visit" stays fixed for this browsing session, so a reload does not wipe out what is new.
function lastVisit(c){const k='livable-sincebase-'+c;let v=null;try{v=sessionStorage.getItem(k)}catch(e){}
 if(v===null){v=store.get('livable-lastseen-'+c,null)||'';try{sessionStorage.setItem(k,v)}catch(e){}}return v||null}
// Only one brief request per city visit. A late response from A → B → A must not win.
let visit=0,checking=false,nextCheck=0,pendingBrief=null;
const refreshBrief=$('#refreshBrief');
function briefParams(c){
 const since=T.last&&hoursAgo(T.last)>24?Math.min(hoursAgo(T.last)/24,14):1;
 return {city:CITYN[c],date_from:isoDaysAgo(Math.ceil(since)),lim:100}
}
function briefResult(rows){
 if(!Array.isArray(rows))throw new Error('Missing brief');
 return {rows,full:rows.length>=100,received:Date.now()}
}
// Local performance entries only. No article text, URLs, identity or telemetry requests.
// An arrival is not a view: wait until the heading intersects the visible viewport.
const observedBrief=new Set();
const briefNodes=new WeakMap();
const briefObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries){
  const h=entry.target, sample=briefNodes.get(h);
  if(!sample||!entry.isIntersecting||entry.intersectionRatio<.25||document.hidden||!h.isConnected)continue;
  briefObserver.unobserve(h);
  const {key,received,published,collected}=sample;
  if(observedBrief.has(key))continue;
  const visible=Date.now();
  if(published>collected||collected>received||received>visible)continue;
  observedBrief.add(key);
  if(observedBrief.size>150)observedBrief.delete(observedBrief.values().next().value);
  const name='livable:brief-visible';
  if(performance.getEntriesByName(name,'mark').length>=150)performance.clearMarks(name);
  performance.mark(name,{detail:{city,publicationToCollectionMs:collected-published,
   collectionToReceiptMs:received-collected,receiptToViewMs:visible-received,publicationToViewMs:visible-published}})
 }
},{threshold:.25}):null;
function observeBrief(top,received){
 if(!briefObserver)return;
 briefObserver.disconnect();
 top.forEach(({d},i)=>{
  const published=Date.parse(d.published_at),collected=Date.parse(d.collected_at);
  const key=city+'|'+d.url+'|'+published,h=$('#td'+i);
  if(!h||observedBrief.has(key)||!Number.isFinite(published)||!Number.isFinite(collected))return;
  briefNodes.set(h,{key,published,collected,received});
  briefObserver.observe(h)
 })
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&briefObserver){
  for(const h of $$('#tdLead h3,#swList h3'))if(briefNodes.has(h)){
   briefObserver.unobserve(h);briefObserver.observe(h)
  }
 }
});
function scheduleBrief(failed=false){
 checking=false;
 const slow=navigator.connection?.saveData||['slow-2g','2g'].includes(navigator.connection?.effectiveType);
 nextCheck=Date.now()+(slow||failed?300000:120000)+Math.random()*15000
}
async function loadToday(){
 const token=++visit;
 checking=true;pendingBrief=null;refreshBrief.hidden=true;
 T.news=null;T.last=lastVisit(city);drawToday();loadMoney();
 try{const rows=await rpc('search_documents',briefParams(city));if(token!==visit)return;
  T.news=briefResult(rows)}catch(e){if(token!==visit)return;T.news={fail:e}}
 scheduleBrief(!!T.news.fail);drawToday()
}
function briefKeys(n){
 const {top,rest}=briefGroups(n);
 return JSON.stringify([top.length,...top.concat(rest).map(({d,all})=>
  [d.url,d.title,d.title_en,d.verification,d.sort_date,all.map(x=>x.publisher)])])
}
async function checkBrief(){
 if(checking||document.hidden||$('#swipe').classList.contains('offstage')||navigator.onLine===false||Date.now()<nextCheck)return;
 checking=true;
 const token=visit;
 let failed=false;
 try{
  const latest=briefResult(await rpc('search_documents',briefParams(city)));
  if(token!==visit)return;
  if(!T.news||T.news.fail){
   if(latest.rows.length||!kept($('#tdLead'))){T.news=latest;drawToday()}
   return
  }
  // Preserve the reader's position and the last good copy during outages.
  if(!latest.rows.length&&T.news.rows.some(d=>hoursAgo(d.sort_date)<24))return;
  // A withdrawn or downgraded label must not wait for a tap on Show updates.
  const tier=window.LIVABLE_RANK.evidence;
  const changed=new Map(latest.rows.filter(d=>d.url).map(d=>[d.url,d]));
  if(T.news.rows.some(d=>changed.has(d.url)&&tier(changed.get(d.url))<tier(d))){
   pendingBrief=null;refreshBrief.hidden=true;T.news=latest;drawToday();return
  }
  pendingBrief=briefKeys(latest)!==briefKeys(T.news)?latest:null;
  refreshBrief.hidden=!pendingBrief
 }catch(e){failed=true}
 finally{if(token===visit)scheduleBrief(failed)}
}
refreshBrief.addEventListener('click',()=>{
 if(!pendingBrief)return;
 T.news=pendingBrief;pendingBrief=null;refreshBrief.hidden=true;drawToday();
 $('#tdLead').focus({preventScroll:true});
 $('#tdLead').scrollIntoView({block:'center',behavior:'instant'})
});
setInterval(checkBrief,15000);
document.addEventListener('visibilitychange',checkBrief);
addEventListener('online',checkBrief);
addEventListener('pageshow',checkBrief);
function drawToday(){const n=T.news;drawCards(n);drawStories(n);drawIndex(n,T.air&&T.air.city===city?T.air:null)}
// The brief is for decisions now. Older values stay in the dated station detail.
let airExpiry;
function drawGlance(a){
 clearTimeout(airExpiry);
 const hi=hiNow(), text=(en,h)=>hi?h:en;
 const value=$('#dustValue'),card=value.parentElement;
 let state='empty',label=text('No reading','रीडिंग नहीं'),stamp=text('See stations','केंद्र देखें');
 if(a&&Number.isFinite(a.now)){
  stamp=fmtWhen(a.when);
  if(pastWindow(a.when)){
   state='old';label=text('Last reading','पिछली रीडिंग');
  }else{
   state='current';label=String(Math.round(a.now));
   // A tab may be left open through the morning. Expire without another request.
   const delay=Date.parse(a.when)+airWindow-Date.now()+1;
   airExpiry=setTimeout(()=>{if(a.city===city&&a===T.air)drawGlance(a)},delay);
  }
 }else if(city==='bhopal'&&kept($('#ixAir'))&&kept($('#ixAirS'))){
  state='old';label=text('Saved reading','पुरानी रीडिंग');
  stamp=$('#ixAirS').textContent.split('. ').pop();
 }else if(!a){
  state='loading';label=text('Checking','जाँच जारी');stamp=text('Local stations','स्थानीय केंद्र');
 }else if(a.fail){
  label=text('Unavailable','उपलब्ध नहीं');stamp=text('View details','विवरण देखें');
 }
 card.dataset.reading=state;
 value.textContent=label;
 if(state==='current'){
  const unit=document.createElement('small');unit.textContent=' µg/m³';value.append(unit);
 }
 $('#dustWhen').textContent=stamp;
 if(state==='current'){
  // the number alone says nothing to most readers; the same rough band as in the Air section
  const word=document.createElement('b');word.textContent=text(band(a.now)[1],BANDS_HI[band(a.now)[1]]);$('#dustWhen').prepend(word);
 }
}
// What LIVABLE keeps watching stays on the first page: the figure, its label, and the way to the full record.
function drawOwed(){
 const hi=hiNow(),L=[['followup','promises','Still open','अधूरे काम'],['money','money','Public money','सरकारी पैसा']].map(x=>[HANDC(x[0]),...x.slice(1)]).filter(x=>x[0]);
 $('#owed').hidden=!L.length;
 $('#owed').innerHTML=L.map(([c,at,en,h])=>`<li><a href="#${at}"><span>${hi?h:en}</span><b lang="en">${esc(c.index[0])}</b><small lang="en">${esc(c.index[1])}</small></a>${hi?lab(c.label).replace(LABELS[c.label],LABELS_HI[c.label]):lab(c.label)}</li>`).join('')
}
// Keep the shortcut useful even with no live air or news response.
function cityShortcut(){
 const hi=hiNow(), prefix=hi?'hi/':'';
 $('#early').textContent=hi?'बीटा · सीमित जानकारी':'Beta · Limited coverage';
 const [kind,label,action,path]=city==='bhopal'
  ?[hi?'बिजली':'Electricity',hi?'बिजली कटौती':'Power cuts',hi?'इलाके और समय':'Areas & times',prefix+'bhopal/power-cuts']
  :city==='dehradun'
   ?[hi?'स्थानीय मदद':'Local help',hi?'शहर के दफ्तर':'City offices',hi?'नंबर देखें':'Find a number',prefix+'dehradun/contacts']
   :[hi?'स्थानीय मदद':'Local help',hi?'हेल्पलाइन':'Helplines',hi?'नंबर देखें':'Find a number','nearme/'+city+(hi?'?hi=1':'')];
 $('#quickCity').href=path;
 $('#quickKind').textContent=kind;
 $('#quickLabel').textContent=label;
 $('#quickAction').textContent=action;
 $('#quickCity').classList.toggle('calls',city!=='bhopal');
}
function drawIndex(n,a){const put=(id,h)=>{const e=$('#ix'+id);if(e&&(h||!kept(e)))e.innerHTML=h};
 if(a){if(a.none)$('#ixAir').innerHTML='';else put('Air',a.fail?'':`${band(a.now)[1]}, at ${Math.round(a.now)} µg/m³`);put('AirS',a.none?'No official reading yet':a.fail?'':`Fine dust, ${a.n>1?`average of ${a.n} stations`:esc(stn(a.worst.station_name))}. ${esc(fmtWhen(a.when))}${a.stale?', no newer reading':''}`)}else{put('Air','');if(!kept($('#ixAirS')))put('AirS','Fine dust, official stations')}
 if(n&&!n.fail){
  const k=n.rows.filter(d=>hoursAgo(d.sort_date)<=24).length;
  const storyCount=String(k)+(n.full&&k===n.rows.length?'+':'');
  put('News',`${storyCount} ${k===1?'story':'stories'} in 24 hours`);
 }else put('News','');
 for(const [id,type] of [['Open','followup'],['Money','money']]){const c=HANDC(type);$('#ix'+id).closest('details').hidden=!c;if(c){put(id,esc(c.index[0]));put(id+'S',`${esc(c.index[1])}. ${LABELS[c.label]}`)}}
 drawOwed();drawGlance(a);
 const w=beta()?'':ward();if(w){$('#ixWard').textContent=w;delete $('#ixWard').dataset.hi;$('#ixWardA').href='bhopal/ward/'+w}}
// the ward this phone keeps from the home page: read here, never sent
const ward=()=>{try{const w=localStorage.getItem('livable-ward-bhopal')||'';return /^\d{1,2}$/.test(w)&&+w>0&&+w<86?w:''}catch(e){return ''}};
// Lead and up to two other subjects. All publisher headlines stay intact.
const hiNow=()=>$('#hdLang').lang==='en'; // the button names the other language
const LABELS_HI={verified:'सत्यापित',officially_reported:'आधिकारिक स्रोत से',independently_reported:'स्वतंत्र रिपोर्ट',citizen_submitted:'नागरिक ने भेजी',unconfirmed:'अपुष्ट',disputed:'विवादित',no_public_update_found:'कोई सार्वजनिक अपडेट नहीं मिला'};
const TOPICS_HI={air_pollution:'हवा',water_sanitation:'पानी और नाली',lakes_rivers:'तालाब और नदियां',trees_forests_wildlife:'पेड़ और वन्यजीव',waste_cleanliness:'कचरा',roads_transport:'सड़क और परिवहन',housing_land_construction:'ज़मीन और निर्माण',disaster_weather:'मौसम',health:'स्वास्थ्य',power_electricity:'बिजली',civic_governance:'नगर सरकार',education:'शिक्षा'};
const storyTime=(v,hi)=>hi?ATHI.format(new Date(v)):fmtTime(v)+', '+DM.format(new Date(v));
function todayRow({d,all},i,lead){const hi=hiNow(),tr=!hi&&inEnglish(d),u=safeUrl(d.url),t=(d.topics||[]).find(x=>follows.has(x))||(d.topics||[])[0],id='td'+i,c=window.LIVABLE_RANK.follow(d,city);
 const more=all.map(x=>x.publisher).filter((v,k,a)=>v&&v!==d.publisher&&a.indexOf(v)===k),pub=d.publisher||(hi?'मूल स्रोत':'the original');
 return `<p class="tk"><b>${esc(t?hi&&TOPICS_HI[t]||topicName(t):hi?'शहर':'Local news')}</b> <time datetime="${esc(d.sort_date)}">${esc(storyTime(d.sort_date,hi))}</time>${follows.has(t)?` · ${hi?'आपका विषय':'you follow this'}`:''}</p>
 <h3 id="${id}" lang="${esc(tr?'en':d.language||'en')}">${esc(tr?d.title_en:d.title)}</h3>
 ${c?`<p class="tf"><b>${hi?'LIVABLE इस पर नज़र रख रहा है।':'LIVABLE is following this.'}</b> <span lang="en">${esc(c.title)}</span> <a href="#promises">${hi?'देखें, क्या बाकी है':'See what is still open'}</a></p>`:''}
 <p class="tm">${hi?lab(d.verification).replace(LABELS[d.verification]||'Not yet labelled',LABELS_HI[d.verification]||'अभी लेबल नहीं'):lab(d.verification)}${u?`<a class="${lead?'btn iv':'tr'}" id="${id}a" aria-labelledby="${id}a ${id}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${hi?`${esc(pub)} पर पढ़ें`:`Read ${esc(pub)}`}</a>`:''}</p>
 ${tr?`<details class="og"><summary>${isMT(d)?'Translated by machine':'Translated by LIVABLE'}. See the original</summary><p lang="${esc(d.language)}">${esc(d.title)}</p></details>`:''}${more.length?`<p class="small">${hi?'यह खबर यहां भी':'Also in'}: ${esc(more.join(', '))}</p>`:''}`}
function briefGroups(n){
 const hi=hiNow(),now=n.received||Date.now();
 const rows=n.fail?[]:n.rows.filter(d=>{
  const age=now-Date.parse(d.sort_date);
  return window.LIVABLE_RANK.evidence(d)&&d.title&&safeUrl(d.url)&&age>=0&&age<86400000&&window.LIVABLE_CALM(d)
    &&(readable(d)||hi&&d.language==='hi')&&window.LIVABLE_BRIEF.local(d,city)
 });
 return window.LIVABLE_BRIEF.select(dedupe(rows),city,hi,follows,now)
}
function drawStories(n){$('#heroSwipe').href=`reel?city=${city}`;
 const lead=$('#tdLead'),list=$('#swList'),more=$('#swMore');
 if(!n||n.fail&&kept(lead)){if(!n&&!kept(lead)){
  for(const node of $$('#tdDay,#swMade,#tdNew'))node.textContent='';
  lead.innerHTML='<p class="state ld" aria-label="Loading"></p>';list.innerHTML=more.innerHTML=''}return}
 const hi=hiNow(),day=hi?DAYHI:DAY;
 $('#tdDay').textContent=day.format(new Date())+(hi?'।':'.');
 const got=n.fail?'':n.rows.reduce((m,d)=>d.collected_at>m?d.collected_at:m,'');$('#swMade').textContent=got?hi?`${ATHI.format(new Date(got))} तक की खबरें।`:`Last story collected ${dayNo(got)===dayNo(new Date().toISOString())?fmtTime(got):fmtWhen(got)}.`:''; // when LIVABLE last collected a story, not when the page was opened
 const nw=T.last&&!n.fail?n.rows.filter(d=>new Date(d.collected_at)>new Date(T.last)).length:0,num=nw+(n.full&&nw===n.rows.length?'+':'');
 $('#tdNew').innerHTML=!T.last||n.fail?'':nw?hi?`आपके पिछली बार आने के बाद <a href="#news">${num} नई खबरें</a>।`:`<a href="#news">${num} new</a> since your last visit, ${esc(ago(T.last))}.`:hi?'आपके पिछली बार आने के बाद कुछ नया नहीं।':`Nothing new since your last visit, ${esc(ago(T.last))}.`;
 const {top,rest}=briefGroups(n);
 lead.innerHTML=top.length?todayRow(top[0],0,true):`<p class="state">${n.fail?esc(failText(n.fail,'News stories')):hi?'पिछले 24 घंटे में इस झलक के लिए कोई स्थानीय खबर नहीं मिली।':`No local headlines matched this brief in the last 24 hours. See Archive for more.`}</p>`;
 list.innerHTML=top.slice(1).map((o,i)=>`<li>${todayRow(o,i+1)}</li>`).join('');
 more.innerHTML=rest.slice(0,7).map((o,i)=>`<li>${todayRow(o,i+3)}</li>`).join('');
 observeBrief(top,n.received)}
document.addEventListener('click',e=>{if(e.target.closest('#hdLang')){cityShortcut();drawToday()}});
function storyRow({d,more}){const u=safeUrl(d.url),pubs=[d.publisher,...more].filter((v,i,a)=>v&&a.indexOf(v)===i);
 return `<li><span class="when">${esc(ago(d.sort_date))}</span><div>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${headHtml(d)}</a>`:headHtml(d)}${enLine(d)}<span class="small">${esc(pubs.join(' and '))}${(d.topics||[])[0]?` · ${esc(topicName(d.topics[0]))}`:''} ${lab(d.verification)}</span></div></li>`}
// One row per event. Two papers' headlines about the same thing share most words.
const sig=d=>new Set((headOf(d).toLowerCase().match(/[a-zऀ-ॿ]{4,}|[0-9]+/g)||[]).filter(w=>!window.LIVABLE_BRIEF.local({title:w},city)&&!['today','from','this','with','will','आज','लिए','after','news'].includes(w)));
const same=(a,b)=>{let k=0;for(const w of a)if(b.has(w))k++;return k>=3&&k/Math.max(a.size,b.size)>=.65};
function dedupe(rows){const out=[];for(const d of rows){const s=sig(d),hit=out.find(o=>d.url&&d.url===o.d.url||headOf(d)===headOf(o.d)||same(o.s,s));if(hit){hit.more.push(d.publisher);hit.all.push(d)}else out.push({d,s,more:[],all:[d]})}return out}
const dayNo=v=>Math.floor((new Date(v.length===10?v+'T00:00:00+05:30':v).getTime()+198e5)/864e5); // calendar day in India
const inDays=v=>{const n=dayNo(v)-dayNo(new Date().toISOString());return n===0?'today':n===1?'tomorrow':n>1?`in ${n} days`:n===-1?'yesterday':`${-n} days ago`};
// whose move it is and the day to watch; the rest, with when LIVABLE looks again, is behind the ⓘ. A check that was missed says so
const nextRec=c=>{const x=c.next;return x?`<dl class="facts nxt"><div><dt>Whose move</dt><dd>${esc(x.who)}</dd></div>${x.hearing?`<div><dt>Next hearing</dt><dd>${esc(fmtDate(x.hearing))}, ${inDays(x.hearing)}</dd></div>`:''}</dl>`:''};
const moreRec=c=>{const x=c.next,late=x&&dayNo(x.check)<dayNo(new Date().toISOString());
 return `${(c.facts||[]).slice(c.next?0:2).map(([k,v])=>`<span class="p">${esc(k)}: ${esc(v)}</span>`).join('')}${x?`<span class="p">Due: ${esc(x.what)}</span><span class="p">Next check: ${late?`was due ${esc(fmtDate(x.check))}, not done yet`:`${esc(fmtDate(x.check))}, ${inDays(x.check)}`}</span>`:''}${c.status?`<span class="p">${esc(c.status)}</span>`:''}<span class="p">${srcLine(c)}</span>`};
const HANDC=t=>(window.LIVABLE_REEL_CARDS||[]).find(c=>c.kind==='record'&&c.type===t&&c.city===city);
const srcLine=c=>`${(c.sources||[]).map(s=>{const u=safeUrl(s.url);return `${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`:esc(s.name)}${s.published?`, ${esc(fmtDate(s.published))}`:''}`}).join('; ')}. Checked by LIVABLE ${esc(fmtDate(c.checked))}.`;
const short=n=>n.replace(/\s*\(.*\)/,'').replace('Free Press Journal','FPJ');
const cardRec=c=>{const [s,...more]=c.sources||[];return `<h3>${esc(c.title)}</h3>${!c.next&&c.facts&&c.facts.length?`<dl class="facts">${c.facts.slice(0,2).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}${nextRec(c)}<p class="small cs">${lab(c.label)} ${s?`${safeUrl(s.url)?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.name)}">${esc(short(s.name))}</a>`:esc(short(s.name))}${s.published?` · ${esc(fmtDate(s.published))}`:''}${more.length?` +${more.length}`:''}`:''} ${info(c.id,'Details and sources',moreRec(c))}</p>`};
const none=what=>`<p class="empty">Nothing checked yet on ${what} for ${esc(CITYN[city])}.</p>`;
// The checked figures are copied by hand, because no office publishes a running total. Under them, headlines that name the city and an amount in crore, new ones as they are collected.
const moneyRows=rows=>dedupe(rows.filter(d=>unasked(d)&&`${d.title} ${d.title_en||''}`.includes(CITYN[city])));
function drawMoney(){const m=HANDC('money'),g=T.money&&T.money.city===city?moneyRows(T.money.rows):[];
 $('#cMoney').innerHTML=(m?cardRec(m):none('the city budget'))+(g.length?`<h4>Crores in the news <span class="small">${g.length} ${g.length===1?'story':'stories'} in 30 days</span></h4><ol class="chg">${g.slice(0,1).map(storyRow).join('')}</ol>`:'')}
async function loadMoney(){const c=city;try{const rows=await rpc('search_documents',{city:CITYN[c],q:'crore',date_from:isoDaysAgo(30),lim:100})||[];if(c===city){T.money={city:c,rows};drawMoney()}}catch(e){}} // the checked figures stay on their own
function drawCards(n){
 drawMoney();
 $('#cOpen').innerHTML=['followup','promise'].map(HANDC).filter(Boolean).map(cardRec).join('<hr>')||none('an open follow-up');
 const box=$('#cTopics');
 if(!n||n.fail){box.innerHTML=n?'<p class="small">The stories did not load.</p>':'<p class="state ld" aria-label="Loading"></p>';return}
 const day=n.rows.filter(d=>hoursAgo(d.sort_date)<=24),tc={};for(const d of day)for(const t of d.topics||[])tc[t]=(tc[t]||0)+1;
 const top=Object.entries(tc).sort((x,y)=>y[1]-x[1]).slice(0,3),mx=top.length?top[0][1]:1;
 box.innerHTML=top.length?`<div class="big"><span class="cnt" data-n="${day.length}">${day.length}</span></div><p class="small">stories, mostly about</p><ul class="hb">${top.map(([t,k])=>`<li><span>${esc(topicName(t))}</span><i><b data-w="${Math.round(k/mx*100)}"></b></i><em>${k}</em></li>`).join('')}</ul>`
  :`<p class="empty">No stories with a subject in the last 24 hours.</p>`;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const b of box.querySelectorAll('[data-w]'))b.style.width=b.dataset.w+'%'}))}
function drawChips(){$('#tdChips').innerHTML=Object.entries(TOPICS).filter(([t])=>t!=='crime_safety').map(([t,nm])=>`<button type="button" class="chip" data-follow="${t}" data-hi="${esc(TOPICS_HI[t]||nm)}" aria-pressed="${follows.has(t)}">${esc(nm)}</button>`).join('')}
function followedCount(){$('#followCount').textContent=follows.size||''}
drawChips();followedCount();
// remember this visit when the person leaves, so the next visit can say what is new
const saveSeen=()=>{
 if(!T.news||T.news.fail)return;
 store.set('livable-lastseen-'+city,new Date(T.news.received).toISOString())
};
addEventListener('pagehide',saveSeen);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveSeen()});

let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}
document.addEventListener('click',async e=>{
 const f=e.target.closest('[data-follow]');
 if(f){const t=f.dataset.follow;follows.has(t)?follows.delete(t):follows.add(t);store.set('livable-follows',[...follows]);followedCount();f.setAttribute('aria-pressed',follows.has(t));f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop');if(navigator.vibrate)navigator.vibrate(8);drawToday();
  toast(hiNow()?(TOPICS_HI[t]||topicName(t))+(follows.has(t)?' चुना गया।':' हटाया गया।'):follows.has(t)?`Following ${topicName(t)}. Saved on this phone.`:`Stopped following ${topicName(t)}.`);return}
 const s=e.target.closest('[data-surl]');
 if(s){const title=s.dataset.stitle,url=s.dataset.surl;
  const home=`${location.origin}/city?city=${city}`; // the story's link goes to its publisher; this one brings people back to LIVABLE
  try{if(navigator.share){await navigator.share({title,text:`${title}\n\nMore on ${CITYN[city]}, every story with its source: ${home}`,url});return}
   await navigator.clipboard.writeText(`${title}\n${url}\nMore on ${CITYN[city]}, every story with its source: ${home}`);toast('Link copied.')}catch(err){if(err&&err.name!=='AbortError')toast('Could not share from this browser.')}}});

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
let newsTries=0;
let NS={raw:0,done:false,shown:0},newsCity=true,newsSeq=0;
function setScope(c){newsCity=c;for(const b of $$('[data-scope]'))b.setAttribute('aria-pressed',(b.dataset.scope==='city')===c)}
async function loadNews(more,auto=true){
 const my=++newsSeq,list=$('#newsList');if(!more){NS={raw:0,done:false,shown:0};list.innerHTML='<li class="state ld" aria-label="Loading"></li>';$('#newsNote').classList.add('hide')}
 $('#newsMore').disabled=true;
 try{
  let rows=await docs({city:newsCity?CITYN[city]:null},NS);if(my!==newsSeq)return; // a newer load (city, scope or language) replaced this one
  if(!more&&!rows.length&&newsCity&&auto){const st={raw:0,done:false},all=await docs({},st);if(my!==newsSeq)return;
   if(all.length){setScope(false);NS=st;rows=all;$('#newsNote').textContent=`No ${langWord()} story is tagged ${CITYN[city]} yet, so this shows all ${langWord()} stories collected.`.replace(/\s+/g,' ');$('#newsNote').classList.remove('hide')}}
  if(!more)list.innerHTML='';
  if(!rows.length&&!more){list.innerHTML=`<li class="state">No ${esc(langWord())} stories ${newsCity?`tagged ${esc(CITYN[city])} `:''}collected yet.${LANG==='en'?' Try Hindi.':''}</li>`.replace(/\s+/g,' ');$('#newsMore').classList.add('hide');return}
  list.insertAdjacentHTML('beforeend',rows.slice(0,PAGE).map(d=>item(d,'')).join(''));NS.shown+=rows.length;enrich(list);
  capNews(false);
  newsTries=0;
 }catch(e){if(my!==newsSeq||more)return;
  // the stories saved in the page stand in, with the time they were saved, and the full list is asked for again by itself
  const old=newsCity&&kept($('#swList'))?$('#swList'):null;
  list.innerHTML=old?old.innerHTML:`<li class="state">${esc(failText(e,'The stories'))} ${retryBtn('news')}</li>`;
  if(old){$('#newsNote').textContent=`${$('#swMade').textContent}. The full list is loading.`;$('#newsNote').classList.remove('hide')}
  if(newsTries++<4)setTimeout(()=>{if(my===newsSeq)loadNews(false,auto)},8000*newsTries)}
 finally{$('#newsMore').disabled=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-scope]');if(b){setScope(b.dataset.scope==='city');loadNews(false,false);if(S.q||S.topic)runSearch(false);return}
 const l=e.target.closest('[data-lang]');if(l&&l.dataset.lang!==LANG){setLang(l.dataset.lang);loadNews(false);if(S.q||S.topic)runSearch(false)}});
// Today shows one lead, up to PAGE (10) on "Show more". Older ones stay reachable through search and the archive.
const NEWS_CAP=3;
function capNews(open){const list=$('#newsList'),n=list.querySelectorAll('li.it').length,b=$('#newsMore');
 list.classList.toggle('capped',!open);b.classList.toggle('hide',n<=NEWS_CAP);b.setAttribute('aria-expanded',open);
 b.textContent=open?'Show less':`Show ${n-NEWS_CAP} more`}
$('#newsMore').addEventListener('click',()=>{const open=$('#newsList').classList.contains('capped');capNews(open);if(open){const a=$('#newsList li.it:nth-child('+(NEWS_CAP+1)+') a');if(a)a.focus({preventScroll:true})}if(!open)$('#news').scrollIntoView({block:'start'})});

/* ---------- understanding a search ----------
   People type the way they talk: "2014 rape case Bhopal", "upper lake 2019", "भोपाल नाला".
   A year becomes a date range, a city name becomes the city, filler words are dropped.
   Words about sexual violence are not searched for: those items are never listed (see #sens). */
const CITYWORDS={bhopal:['bhopal','भोपाल'],dehradun:['dehradun','dehra dun','देहरादून'],delhi:['new delhi','delhi','नई दिल्ली','दिल्ली'],mumbai:['mumbai','bombay','मुंबई','मुम्बई'],bengaluru:['bengaluru','bangalore','बेंगलुरु','बेंगलूरु','बंगलूरू'],lucknow:['lucknow','लखनऊ']};
const STOP=new Set('a an the in of on at for from to about and or what when which who whom did does was were is are be been happened happen happening news story stories case cases matter incident incidents report reports latest update updates year city me show tell find search please any all ka ki ke ko me mein se aur kya hua tha thi mamla मामला मामले कांड केस का की के को में से और क्या हुआ हुई था थी खबर समाचार साल वर्ष'.split(' '));
const LB='(^|[^a-z0-9\\u0900-\\u097f])',RB='(?=$|[^a-z0-9\\u0900-\\u097f])';
const SENS_W='rapes?|raped|raping|rapist|gang-?rapes?|molest\\w*|pocso|sexual(?:ly)?|sex abuse|eve-?teasing|दुष्कर्म|बलात्कार|गैंगरेप|रेप|यौन|छेड़छाड़|छेड़खानी|पॉक्सो';
function understand(raw){
 const out={raw,year:null,city:null,sensitive:new RegExp(LB+'('+SENS_W+')'+RB,'i').test(raw),q:''};
 let q=' '+raw+' ';
 const quoted=/["“”]/.test(raw);
 const ys=[...q.matchAll(/(?:^|\D)((?:19[5-9]\d|20[0-4]\d))(?=\D|$)/g)].map(m=>+m[1]);
 if(ys.length){out.year=Math.min(...ys);out.yearTo=Math.max(...ys);if(!quoted)q=q.replace(/(^|\D)(19[5-9]\d|20[0-4]\d)(?=\D|$)/g,'$1 ')}
 for(const [k,ws] of Object.entries(CITYWORDS))for(const w of ws){const re=new RegExp(LB+w+RB,'i');if(re.test(q)){out.city=out.city||k;if(!quoted)q=q.replace(re,'$1 ')}}
 if(out.sensitive)q=q.replace(new RegExp(LB+'('+SENS_W+')'+RB,'gi'),'$1 ');
 if(!quoted)q=q.split(/\s+/).filter(w=>w&&!/^[-–—,.?!:;]+$/.test(w)&&!STOP.has(w.toLowerCase().replace(/[?,.!]/g,''))).join(' ');
 out.q=q.replace(/\s+/g,' ').trim();
 return out}
// Court titles spell bodies out in full; headlines use the short form.
const ABBR={bda:'"development authority"',bmc:'"municipal corporation"',nigam:'"municipal corporation"',mppcb:'"pollution control"',bhel:'"bharat heavy electricals"',cbi:'cbi',eow:'"economic offence"',lokayukta:'lokayukt'};
const HI_ARCH=[['नगर निगम','"municipal corporation"'],['बीडीए','"development authority"'],['विकास प्राधिकरण','"development authority"'],['कलेक्टर','collector'],['प्रदूषण','pollution'],['वक्फ','waqf'],['माध्यमिक शिक्षा मंडल','"secondary education"'],['लोकायुक्त','lokayukt'],['आयकर','"income tax"']];
const archQ=q=>{for(const [h,e] of HI_ARCH)q=q.split(h).join(' '+e+' ');return q.trim().split(/\s+/).map(w=>ABBR[w.toLowerCase()]||w).join(' ')};
const yearSpan=P=>P.year?(P.yearTo>P.year?`${P.year} to ${P.yearTo}`:`${P.year}`):'';

/* ---------- search ---------- */
let S={q:'',when:'',topic:'',st:{raw:0,done:false},shown:0,P:null,A:{off:0,total:0}},seq=0;
const searchCity=()=>S.P&&S.P.city?S.P.city:(newsCity?city:null);
function newsParams(){const P=S.P,yr=P.year;
 return {q:P.q,topic:S.topic,city:searchCity()?CITYN[searchCity()]:null,
  date_from:yr?`${yr}-01-01`:(S.when?isoDaysAgo(+S.when):null),date_to:yr?`${P.yearTo}-12-31`:null}}
async function safeRpc(fn,params){try{return await rpc(fn,params)}catch(e){return null}} // archive may not be published yet
function archItem(r){
 const url=safeUrl(r.url),title=r.title||'Court order';
 return `<li class="it"><h3>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${hl(title,S.P.q)}</a>`:hl(title,S.P.q)}</h3>
  <div class="meta"><time datetime="${esc(r.event_date||'')}" title="Date of the court's order">Decided ${esc(fmtDate(r.event_date))}</time><span>${esc([r.case_kind,r.case_ref].filter(Boolean).join(' '))}</span>${r.outcome?`<span>Outcome: ${esc(r.outcome)}</span>`:''}<span>${esc(r.court||'')}</span>${r.filed_on?`<span>Filed ${esc(fmtDate(r.filed_on))}</span>`:''}${lab(r.verification)}</div>
  <p class="small asrc">Source: ${esc(r.source_name||'')}, CC-BY-4.0.${r.cnr?` eCourts case number ${esc(r.cnr)}.`:''}</p></li>`}
async function loadArchive(more){
 const box=$('#arch'),list=$('#archList'),P=S.P,c=searchCity();
 if(!more){S.A={off:0,total:0};list.innerHTML=''}
 if(S.topic&&!P.q&&!P.year){box.classList.add('hide');return 0}
 const rows=await safeRpc('search_archive',{q:archQ(P.q),city:c?CITYN[c]:null,year_from:P.year,year_to:P.yearTo,lim:PAGE,off:S.A.off});
 if(!rows||!rows.length){if(!more)box.classList.add('hide');return S.A.total}
 S.A.off+=rows.length;S.A.total=rows[0].total_count??S.A.off;
 list.insertAdjacentHTML('beforeend',rows.map(archItem).join(''));box.classList.remove('hide');
 $('#archMore').classList.toggle('hide',S.A.off>=S.A.total);return S.A.total}
async function coverage(){const c=searchCity();const rows=await safeRpc('archive_coverage',{city:c?CITYN[c]:null,year:S.P.year&&S.P.yearTo===S.P.year?S.P.year:null});return rows||[]}
const n0=v=>nfmt(+v||0);
function showSensitive(cov){
 const el=$('#sens');if(!S.P.sensitive){el.classList.add('hide');return}
 const c=searchCity(),hid=k=>+((cov.find(r=>r.kind==='hidden'&&r.source_name===k)||{}).records||0);
 const where=`${c?' about '+CITYN[c]:''}${S.P.year&&S.P.yearTo===S.P.year?' from '+S.P.year:''}`;
 const hn=hid('news'),ha=hid('archive'),rest=!!(S.P.q||S.topic);
 const held=!cov.length?'':(hn||ha)?`LIVABLE holds ${n0(hn)} news ${hn==1?'story':'stories'} and ${n0(ha)} court ${ha==1?'order':'orders'} on this${esc(where)}, kept out of public view.`
  :`LIVABLE holds no record of this kind${esc(where)}. Its news only goes back to December 2026, and its court archive so far has High Court orders that name a public body, not trial-court cases.`;
 el.innerHTML=`<p><b>Stories and court records about sexual violence are not listed here one by one.</b> In India it is a crime to publish anything that could identify a survivor (section 72 of the Bharatiya Nyaya Sanhita), and headlines and case titles often give too much away.</p>
  <p>${held} A safe summary of each case and its court outcome, with no names, is planned.${rest?' The other words in your search are searched below.':''}</p>`;
 el.classList.remove('hide')}
function showUnderstood(){
 const P=S.P,el=$('#understood'),bits=[];
 if(P.city)bits.push(`<b>${esc(CITYN[P.city])}</b>`);if(P.year)bits.push(`<b>${esc(yearSpan(P))}</b>`);
 if(P.q&&P.q!==P.raw.trim())bits.push(`words <b>${esc(P.q)}</b>`);
 el.innerHTML=bits.length&&(P.city||P.year||P.q!==P.raw.trim())?`Searching ${bits.join(', ')}.`:'';el.classList.toggle('hide',!el.innerHTML)}
function showNone(cov){
 const el=$('#noneYet'),c=searchCity(),news=cov.find(r=>r.kind==='news'),arch=cov.filter(r=>r.kind==='archive');
 const what=S.P.raw?`“${esc(S.P.raw)}”`:esc(topicName(S.topic));
 let held='';
 if(cov.length){held=`<p>What LIVABLE has looked through${c?` for <b>${esc(CITYN[c])}</b>`:''}:</p><ul>
  <li>News: ${news&&+news.records?`${n0(news.records)} stories, collected from <b>${esc(fmtDate(news.first_date))}</b> onward`:'none yet'}.</li>
  ${arch.length?arch.map(a=>`<li>${esc(a.source_name)}: ${n0(a.records)} records, <b>${esc(String(a.first_date).slice(0,4))} to ${esc(String(a.last_date).slice(0,4))}</b>.</li>`).join(''):'<li>Archive: not filled yet for this city.</li>'}</ul>`}
 el.innerHTML=`<p><b>No record found yet for ${what}${S.P.year&&!S.P.raw.includes(String(S.P.year))?` in ${esc(yearSpan(S.P))}`:''}.</b></p>${held}
  <p>Older newspaper archives, police records and trial-court cases are not in LIVABLE yet. Not finding something here does not mean it did not happen.</p>
  <p>Or browse by subject:</p><div class="chips">${Object.entries(TOPICS).filter(([t])=>t!=='crime_safety').map(([t,n])=>`<button type="button" class="chip" data-topicpick="${t}">${esc(n)}</button>`).join('')}</div>`;
 el.classList.remove('hide')}
/* ---------- related search ----------
   When no story has every word, look wider instead of showing an empty page: stories with any one of the
   words (singular or plural), stories on the subject the words point to, and headlines spelled alike
   (search_similar, database migration 0019). Each related story says why it is shown. A string that
   matches nothing in any of these ways (random letters) still gets the honest "No record found". */
const SYN={air_pollution:'air aqi smog smoke dust pollution polluted pollutant pm2.5 pm10 stubble burning emission emissions haze प्रदूषण धुआं',
 water_sanitation:'water supply tap pipeline drain drains drainage sewage sewer sewerage nala nullah toilet toilets sanitation contaminated contamination leak leakage tanker narmada पानी नाला सीवर जल',
 lakes_rivers:'lake lakes talab river rivers pond ponds bhojtal kaliyasot kolar betwa ganga yamuna mithi bellandur wetland wetlands catchment dam dams झील तालाब नदी',
 trees_forests_wildlife:'tree trees forest forests felling green greenery wildlife tiger tigers leopard bird birds park parks plantation पेड़ जंगल वन',
 waste_cleanliness:'garbage waste trash dump dumping landfill cleanliness swachh litter plastic sweeping कचरा सफाई',
 roads_transport:'road roads pothole potholes traffic jam metro bus buses flyover bridge parking highway transport auto rickshaw railway train trains station signal accident accidents सड़क मेट्रो ट्रेन',
 housing_land_construction:'land housing construction building buildings encroachment encroachments illegal colony colonies demolition bulldozer property plot builder slum अतिक्रमण',
 disaster_weather:'rain rains rainfall flood floods flooding waterlogging heat heatwave cold weather storm cyclone landslide earthquake monsoon fog बारिश बाढ़ मौसम',
 health:'health hospital hospitals doctor doctors dengue malaria covid disease diseases medicine aiims clinic patients अस्पताल डेंगू',
 power_electricity:'power electricity outage outages bijli transformer voltage blackout discom बिजली',
 civic_governance:'corporation municipal mayor council councillor budget tax taxes tender tenders collector commissioner smart nagar nigam bmc bda ward नगर निगम',
 crime_safety:'crime police theft murder robbery fraud scam arrest arrested cyber snatching',
 education:'school schools college colleges university education teacher teachers student students exam exams स्कूल कॉलेज'};
const TOPIC_OF=(()=>{const m={},add=(w,t)=>{(m[w]=m[w]||new Set).add(t)};
 for(const [t,ws] of Object.entries(SYN))for(const w of ws.split(' '))add(w,t);
 for(const [t,n] of Object.entries(TOPICS))for(const w of n.toLowerCase().split(/\W+/))if(w.length>3)add(w,t);return m})();
// one search for the singular catches both forms, because a word also matches inside a headline: "lakes" -> "lake"
const stem=w=>/[^a-z]/.test(w)||w.length<4?w:/ies$/.test(w)&&w.length>4?w.slice(0,-3)+'y':/ss$/.test(w)?w:/ing$/.test(w)&&w.length>5?w.slice(0,-3):/ed$/.test(w)&&w.length>4?w.slice(0,-2):/s$/.test(w)?w.slice(0,-1):w;
// letters apart, counting a swap of two neighbours as one ("polutoin" -> "pollution" is 2, "polution" is 1)
function lev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;const d=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++){let lo=max+1;for(let j=1;j<=b.length;j++){const c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);lo=Math.min(lo,d[i][j])}if(lo>max)return max+1}return d[a.length][b.length]}
// a misspelt subject word: "polution" -> "pollution". One letter off at most, so real words ("collection") are not "corrected".
function nearWord(w){if(w.length<5||TOPIC_OF[w])return null;let best=null,bd=2;
 for(const v of Object.keys(TOPIC_OF)){if(v.length<5)continue;const d=lev(w,v,1);if(d<bd){bd=d;best=v}}return best}
function relatedPlan(q){
 const ws=[...new Set(q.toLowerCase().replace(/["“”]/g,' ').split(/\s+/).filter(w=>w.length>1&&!w.startsWith('-')).map(w=>w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.]+$/gu,'')).filter(Boolean))].slice(0,5);
 const fixes={},topics={};
 for(const w of ws){let k=w;if(!TOPIC_OF[k]&&TOPIC_OF[stem(k)])k=stem(k);if(!TOPIC_OF[k]){const n=nearWord(k);if(n){fixes[w]=n;k=n}}
  for(const t of TOPIC_OF[k]||[])topics[t]=(topics[t]||0)+1}
 const terms=[...new Set(ws.map(w=>stem(fixes[w]||w)))];
 return {ws,terms,fixes,topics:Object.entries(topics).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([t])=>t)}}
async function related(wide){
 const base={...newsParams(),...(wide?{city:null}:{})},plan=relatedPlan(S.P.q||''),lang=LANG!=='all'&&LANG_RPC!==false?LANG:null;
 const call=(fn,p)=>safeRpc(fn,{...p,lang,lim:20}).then(r=>(r||[]).filter(d=>lang||wantLang(d)));
 const jobs=[];
 if(plan.terms.length>1||(plan.terms[0]&&plan.terms[0]!==(S.P.q||'').toLowerCase()))
  for(const t of plan.terms)jobs.push(call('search_documents',{...base,q:t}).then(r=>({r,why:`has “${t}”`,w:3})));
 if(!S.topic)for(const t of plan.topics)jobs.push(call('search_documents',{...base,q:null,topic:t}).then(r=>({r,why:`about ${topicName(t)}`,w:1})));
 if(S.P.q&&S.P.q.length>=3)jobs.push(call('search_similar',{q:S.P.q,city:base.city,topic:S.topic||null,date_from:base.date_from,date_to:base.date_to}).then(r=>({r,why:'similar spelling',w:2})));
 const by=new Map();
 for(const {r,why,w} of await Promise.all(jobs))for(const d of r){const e=by.get(d.id)||{d,why:[],score:0};if(!e.why.includes(why)){e.why.push(why);e.score+=w+(d.similarity||0)}by.set(d.id,e)}
 return {plan,wide,list:[...by.values()].sort((a,b)=>b.score-a.score||new Date(b.d.sort_date)-new Date(a.d.sort_date)).slice(0,20)}}
function showRelated(R){
 const res=$('#results'),fix=Object.entries(R.plan.fixes);
 const marks=[...R.plan.terms,...R.plan.ws].join(' ');
 res.innerHTML=R.list.map(({d,why})=>item(d,marks).replace(/<\/li>\s*$/,`<p class="rel">Related: ${esc(why.join(', '))}</p></li>`)).join('');enrich(res);
 $('#count').innerHTML=`No story has every word of “${esc(S.q)}”${fix.length?`. Did you mean <button type="button" class="linkb dym" data-q="${esc(fix.reduce((q,[a,b])=>q.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),b),S.q))}">${esc(fix.map(([,b])=>b).join(' '))}</button>?`:'.'} ${R.wide?`Nothing related is tagged ${esc(CITYN[searchCity()])} yet, so these are from all cities: `:''}${R.list.length} related ${R.list.length===1?'story':'stories'}, closest first.`}
document.addEventListener('click',e=>{const d=e.target.closest('.dym');if(d){startSearch(d.dataset.q);return}
 const t=e.target.closest('[data-topicpick]');if(t){S.topic=t.dataset.topicpick;$('#topic').value=S.topic;S.when='';$('#when').value='';startSearch('')}});
async function runSearch(more){
 const my=++seq,res=$('#results');
 if(!more){S.st={raw:0,done:false};S.shown=0;S.P=understand(S.q);const on=!!(S.q||S.topic);$('#latest').classList.toggle('hide',on);$('#found').classList.toggle('hide',!on);$('#qclear').classList.toggle('hide',!on);
  for(const id of ['#arch','#noneYet','#sens','#understood'])$(id).classList.add('hide');
  if(!on){res.innerHTML='';$('#count').textContent='';$('#resMore').classList.add('hide');return}res.innerHTML='<li class="state ld">Searching…</li>';showUnderstood()}
 $('#resMore').disabled=true;
 try{
  // Only words about sexual violence (plus a year or city): nothing is listed, the notice explains why.
  const onlySens=S.P.sensitive&&!S.P.q&&!S.topic;
  const [rows,archN,cov]=await Promise.all([onlySens?Promise.resolve([]):docs(newsParams(),S.st),onlySens||more?Promise.resolve(more?S.A.total:0):loadArchive(false),more?Promise.resolve(null):coverage()]);
  if(my!==seq)return;
  if(!more){res.innerHTML='';showSensitive(cov||[])}
  const sc=searchCity();
  if(!rows.length&&!more){$('#count').textContent='';$('#resMore').classList.add('hide');
   if(!onlySens&&S.P.q)res.innerHTML='<li class="state ld">No exact match. Looking for related stories…</li>';
   let R=onlySens||!(S.P.q||S.topic)?null:await related();if(my!==seq)return;
   if(R&&!R.list.length&&searchCity()){R=await related(true);if(my!==seq)return} // nothing in this city: look in the others, and say so
   if(R&&R.list.length){showRelated(R);return}
   if(archN){res.innerHTML=`<li class="state">No ${LANG!=='all'?langWord()+' ':''}news story matches${S.P.year?` from ${esc(yearSpan(S.P))}`:''}. ${S.P.year&&S.P.year<2026?'LIVABLE started collecting news in December 2026. ':''}The archive has ${n0(archN)} ${archN==1?'record':'records'} below.</li>`}
   else{res.innerHTML='';if(!onlySens)showNone(cov||[])}
   return}
  res.insertAdjacentHTML('beforeend',rows.map(d=>item(d,S.P.q)).join(''));S.shown+=rows.length;enrich(res);
  const n=S.st.total??S.shown,pre=S.st.total==null&&!S.st.done?'Showing ':'';
  $('#count').textContent=`${pre}${n} ${LANG!=='all'?langWord()+' ':''}news ${n==1?'result':'results'}${S.q?` for “${S.q}”`:''}${S.topic?` in ${topicName(S.topic)}`:''}${sc?', tagged '+CITYN[sc]:''}, newest first`;
  $('#resMore').classList.toggle('hide',S.st.done);
 }catch(e){if(my!==seq)return;if(!more){$('#count').textContent='';res.innerHTML=`<li class="state">${esc(failText(e,'Search results'))} ${e.status===-1||e.status>=500?retryBtn('search'):''}</li>`}}
 finally{$('#resMore').disabled=false}}
$('#archMore').addEventListener('click',async e=>{e.currentTarget.disabled=true;await loadArchive(true);e.currentTarget.disabled=false});
const startSearch=q=>{S.q=q.trim();$('#q').value=S.q;runSearch(false)};
$('#sform').addEventListener('submit',e=>{e.preventDefault();S.when=$('#when').value;S.topic=$('#topic').value;startSearch($('#q').value)});
$('#topic').innerHTML='<option value="">Any subject</option>'+Object.entries(TOPICS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');
$('#topic').addEventListener('change',e=>{S.topic=e.target.value;S.q=$('#q').value.trim();runSearch(false)});
$('#when').addEventListener('change',e=>{S.when=e.target.value;if(S.q)runSearch(false)});
$('#qclear').addEventListener('click',()=>{S.topic='';$('#topic').value='';S.when='';$('#when').value='';startSearch('');$('#q').focus()});
$('#ftoggle').addEventListener('click',e=>{const b=e.currentTarget,o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!o);$('#filters').classList.toggle('hide',o)});
$('#resMore').addEventListener('click',()=>runSearch(true));

/* ---------- city, hero, page ---------- */
// A sky takes ~150-300 ms to paint on a phone. paintSky (sky.js) paints it off the page in a worker and keeps
// each city's picture, so switching cities never freezes the page.
const skyMax=()=>innerWidth<=720?520:960;
// On the first visit the heading is there from the first frame, so a slow phone never waits for it; the sky fades in behind it.
// On a city change it closes, swaps city, sky and text out of sight, and opens again. The motion is CSS (.hero.pre).
const hero=$('#top'),hcv=$('#heroCv'),wait=ms=>new Promise(r=>setTimeout(r,ms));let heroSeq=0;
LIVABLE_HERO.init($('#top .frame'),$('#hsky'),$('#heroFx'),$('#hbot'));
function heroGo(again){const c=city,my=++heroSeq,ph=PHOTO[c],img=$('#heroPhoto');
 if(again){hero.classList.add('pre');hcv.classList.remove('lit')}
 const room=hcv.parentElement,box={width:room.offsetWidth,height:room.offsetHeight},[w,h]=skySize(box,skyMax()); // not the canvas itself: it has no size while a photograph is shown
 const pic=ph?Promise.resolve(null):skyBitmap(c,w,h).catch(()=>null),photo=ph?loadPhoto(ph):null;
 Promise.all([Promise.race([photo||pic,wait(900)]),wait(again&&!RMQ.matches?340:40)]).then(()=>{if(my!==heroSeq)return;
  $('#hcity').textContent=CITYN[c];$('#early').classList.toggle('hide',!beta());$('#sid').classList.toggle('hide',c!=='lucknow');
  img.classList.toggle('hide',!ph);hcv.classList.toggle('hide',!!ph);picNote(c);
  if(ph){img.classList.remove('lit');img.alt=PHOTO_CREDIT[c].what;img.style.objectPosition=PHOTO_CREDIT[c].pos||'';img.srcset=photoSet(ph);photo.then(()=>{if(my===heroSeq)img.classList.add('lit')})}
  pic.then(src=>{if(my!==heroSeq||!src)return;hcv.width=w;hcv.height=h;hcv.getContext('2d').drawImage(src,0,0);hcv.classList.add('lit');LIVABLE_HERO.skyReady(hcv);
   if(!again)warmSkies(ORDER.filter(k=>k!==c&&!PHOTO[k]),skyMax(),box)});
  LIVABLE_HERO.set(c);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(my===heroSeq)hero.classList.remove('pre')}))})}
// pictures: 900, 1600 or 2400 px wide by screen width; a city's picture is decoded before the hero opens on it
// portrait screens (phones) get a 3:4 crop of the same photograph, sharper than stretching the wide one
const tallQ=matchMedia('(max-aspect-ratio: 4/5)');
const photoSet=b=>tallQ.matches?`${b}-tall.webp`:`${b}-900.webp 900w, ${b}-1600.webp 1600w, ${b}-2400.webp 2400w`;
tallQ.addEventListener&&tallQ.addEventListener('change',()=>heroGo(false));
function loadPhoto(b){const i=new Image();i.sizes='100vw';i.srcset=photoSet(b);return (i.decode?i.decode():new Promise((ok,no)=>{i.onload=ok;i.onerror=no})).catch(()=>null)}
function picNote(c){const k=PHOTO_CREDIT[c],el=$('#picNote');if(!el)return;
 el.innerHTML=k&&!k.src?`The picture at the top is a painting made by software from a photograph supplied by LIVABLE’s founder: sunset over a lake with boats and an island. The photographer and date are not recorded here yet. The colours and brush strokes are ours. It is not a live view.`
  :k?`The picture at the top is a photograph: ${esc(k.what)}, by ${esc(k.by)}, taken ${esc(fmtDate(k.taken))}, from <a href="${esc(k.src)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, <a href="${esc(k.licUrl)}" target="_blank" rel="noopener noreferrer">${esc(k.lic)}</a>, ${esc(k.edit||'resized')}. It is not a live view. The falling snow over Dehradun in winter is decoration, not a weather report.`
  :`The picture at the top is drawn and animated by a computer. It is not a photograph or a live view, and its movement shows nothing about the city today.${c==='dehradun'?' The winter snow over Dehradun is decoration, not a weather report.':''}`}
const toTop=()=>{if(scrollY>0)scrollTo({top:0,behavior:'instant'})};
const ORDER=Object.keys(CITYN);
// personal hello under the Lucknow button; placed by hand because the city row scrolls and clips
function setCity(c,dir=0,was=null){city=c;document.documentElement.classList.toggle('beta-city',beta()); // Lucknow shows a personal aside above the footer (#sid), away from city information
 try{localStorage.setItem('livable-city',c)}catch(e){}
 for(const el of $$('[data-cityname]'))el.textContent=CITYN[city];
 const hindi=$('#hdLang').lang==='en';
 for(const a of $$('[data-around]'))a.href=city==='bhopal'?(hindi?'hi/':'./'):'nearme/'+city+(hindi?'?hi=1':'');
 $('#cityPick').value=c;cityShortcut();
 document.dispatchEvent(new CustomEvent('livable:city',{detail:{city,dir}}));play($('#numbers'));
 if(dir&&!RMQ.matches)for(const el of $$('.rec,.swp'))el.animate([{opacity:.35},{opacity:1}],{duration:420,easing:'ease-out'});
 document.title=beta()?`${CITYN[city]} local news, air quality and services | LIVABLE`:'Know Bhopal: air, news, representatives and numbers | LIVABLE';heroGo(!!dir);
 if(dir){const u=new URL(location.href);u.searchParams.set('city',city);history.replaceState(null,'',u)} // a copied link keeps the city
 setScope(was?was.scope:true);loadToday();loadAir();loadNews(false,!was).then(()=>{if(was&&was.more)capNews(true);if(S.q||was&&S.topic)runSearch(false)})}
$('#cityPick').addEventListener('change',e=>{const c=e.target.value;toTop();setCity(c,ORDER.indexOf(c)>ORDER.indexOf(city)?1:-1)});
// Keep the select as a fallback in older browsers and the single change path.
function enableCityDialog(){
 const dialog=$('#cityDialog'), select=$('#cityPick'), box=select.parentElement;
 if(!dialog.showModal)return;
 const trigger=document.createElement('button');
 trigger.type='button';
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.setAttribute('aria-controls',dialog.id);
 trigger.setAttribute('aria-labelledby','cityHeading hcity');
 trigger.append(box.querySelector('svg'));
 box.append(trigger);
 select.hidden=true;
 const choices=Array.from(select.options,option=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=CITYN[option.value];
  if(option.value!=='bhopal'){
   const badge=document.createElement('small');
   badge.textContent='Beta';badge.dataset.hi='बीटा';button.append(badge);
  }
  button.addEventListener('click',()=>{
   dialog.close();
   if(option.value!==select.value){
    select.value=option.value;
    select.dispatchEvent(new Event('change',{bubbles:true}));
   }
  });
  dialog.querySelector('.chooseList').append(button);
  return button;
 });
 function show(){
  choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===select.selectedIndex));
  dialog.showModal();
  choices[select.selectedIndex].focus();
 }
 trigger.addEventListener('click',show);
 $('#hcity').addEventListener('click',()=>trigger.click());
 box.classList.add('customPick');
 dialog.addEventListener('keydown',e=>{
  const i=choices.indexOf(e.target);
  if(i<0||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  e.preventDefault();
  const n=choices.length;
  choices[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:-1)+n)%n].focus();
 });
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
}
enableCityDialog();
// a page left open (or the installed app) asks again when it is looked at after 15 minutes
let loadedAt=Date.now();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-loadedAt>9e5){loadedAt=Date.now();loadMoney();loadAir();if(!$('#newsMore').matches('[aria-expanded="true"]'))loadNews(false,false)}});
document.addEventListener('livable:step',e=>{const i=ORDER.indexOf(city)+e.detail.dir;if(i>=0&&i<ORDER.length)setCity(ORDER[i],e.detail.dir)});
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('[data-city]');if(!b||!['ArrowLeft','ArrowRight'].includes(e.key))return;const i=ORDER.indexOf(city)+(e.key==='ArrowRight'?1:-1);if(i>=0&&i<ORDER.length){toTop();setCity(ORDER[i],e.key==='ArrowRight'?1:-1);$(`[data-city="${ORDER[i]}"]`).focus()}});
document.addEventListener('click',e=>{
 const as=e.target.closest('.allst');if(as){for(const t of $$('#airp tr.xs'))t.classList.remove('hide');as.remove();return}
 const r=e.target.closest('[data-retry]');if(r){const k=r.dataset.retry;k==='air'?loadAir():k==='news'?loadNews(false):runSearch(false)}});
$('#legend').innerHTML=Object.keys(LABELS).map(k=>`<li>${lab(k)} <span class="small">${esc(LDESC[k])}</span></li>`).join('');
// Keep native disclosures until the navigation and the original panels are ready.
const topics=$('#topics'), panels=[$('#swipe'),...$$('#record > details.ln')];
const links=panels.map(p=>topics.querySelector('[href="#'+p.id+'"]'));
const latest=panels[0];
let current=latest;
for(const panel of panels.slice(1)){
 const summary=panel.querySelector('summary'), title=document.createElement('div');
 title.className='topicTitle';
 while(summary.firstChild)title.append(summary.firstChild);
 summary.hidden=true;
 summary.after(title);
 panel.removeAttribute('name');
}
$('#h-rec').classList.add('sr');
$('#record > a.ln').hidden=true;
topics.hidden=false;
document.body.classList.add('views');
function available(p){return !p.hidden&&!p.classList.contains('hide')}
// Only slide between neighbours. Never sweep over another tab or across rows.
const lens=document.createElement('span');
lens.className='lens';lens.setAttribute('aria-hidden','true');topics.prepend(lens);
let flight,previousScroll=scrollY;
function placeLens(move=false){
 const a=topics.querySelector('[aria-current]');
 if(!a||!a.offsetWidth)return;
 if(!move&&lens.offsetLeft===a.offsetLeft&&lens.offsetTop===a.offsetTop&&lens.offsetWidth===a.offsetWidth&&lens.offsetHeight===a.offsetHeight)return;
 const interrupted=flight?.playState==='running';
 if(flight)flight.cancel();
 const x=lens.offsetLeft-a.offsetLeft;
 const adjacent=!interrupted && lens.offsetTop===a.offsetTop && Math.abs(x)<=a.offsetWidth+6
  && lens.offsetWidth===a.offsetWidth && lens.offsetHeight===a.offsetHeight;
 const ready=lens.offsetWidth>0;
 Object.assign(lens.style,{left:a.offsetLeft+'px',top:a.offsetTop+'px',width:a.offsetWidth+'px',height:a.offsetHeight+'px'});
 if(!move||!ready||RMQ.matches||!lens.animate)return;
 flight=lens.animate([
  {transform:adjacent?'translateX('+x+'px)':'scale(.94)',opacity:adjacent ? .8 : .35},
  {transform:'none',opacity:1}
 ],{duration:adjacent?230:170,easing:'cubic-bezier(.2,.8,.25,1)'});
}
function revealTopics(){
 topics.classList.remove('tucked');
 previousScroll=scrollY;
}
topics.addEventListener('focusin',revealTopics);
addEventListener('scroll',()=>{
 const delta=scrollY-previousScroll;
 if(Math.abs(delta)<10)return;
 const pinned=topics.getBoundingClientRect().top<=hd.getBoundingClientRect().bottom+2;
 if(delta<0||!pinned||innerHeight<=480)revealTopics();
 else if(delta>32&&!topics.querySelector(':focus-visible')){
  topics.classList.add('tucked');
  previousScroll=scrollY;
 }
},{passive:true});
function selectTopic(panel,align=false){
 const moved=current!==panel;
 current=panel;
 revealTopics();
 panels.forEach((p,i)=>{
  const chosen=p===panel;
  p.classList.toggle('offstage',!chosen);
  if(chosen)links[i].setAttribute('aria-current','location');
  else links[i].removeAttribute('aria-current');
  if(p!==latest){
   p.open=chosen;
   if(chosen){p.classList.add('seen');play(p)}
  }
 });
 if(panel===latest)checkBrief();
 placeLens(moved);
 if(align){
  const anchor=innerHeight<=480?panel:$("#top");
  const top=scrollY+anchor.getBoundingClientRect()[anchor===panel?"top":"bottom"]-(hd.offsetHeight+(parseFloat(getComputedStyle(hd).top)||0));
  scrollTo({top,behavior:'instant'});
  previousScroll=scrollY;
 }
}
function syncTopics(){
 topics.querySelector('[href="memory"]').hidden=beta();
 panels.forEach((p,i)=>links[i].hidden=!available(p));
 placeLens();
 if(!available(current)){
  history.replaceState(history.state,'',location.pathname+location.search);
  selectTopic(latest);
 }
}
const topicCoverage=new MutationObserver(syncTopics);
for(const p of panels)topicCoverage.observe(p,{attributes:true,attributeFilter:['hidden','class']});
document.addEventListener('livable:city',syncTopics);
function openAt(){
 const target=document.getElementById(location.hash.slice(1));
 const panel=panels.find(p=>p.contains(target));
 if(panel&&!available(panel)){history.replaceState(history.state,'',location.pathname+location.search);selectTopic(latest);return}
 if(panel||!location.hash||target===$('#record'))selectTopic(panel||latest,!!target);
 if(!target)return;
 for(let d=target.closest('main details');d;d=d.parentElement.closest('details'))d.open=true;
 if(target!==panel&&target!==$('#record'))target.scrollIntoView({block:'start',behavior:'instant'});
}
addEventListener('hashchange',openAt);
addEventListener('popstate',()=>{
 const requested=new URLSearchParams(location.search).get('city')||'bhopal';
 if(ORDER.includes(requested)&&requested!==city){setCity(requested);openAt()}
});
document.addEventListener('click',e=>{
 const a=e.target.closest('main a[href^="#"]');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(topics.contains(a)||a.closest('.glance')||a.hash===location.hash){
  e.preventDefault();
  if(a.hash!==location.hash)history.pushState(null,'',a.hash);
  openAt();
  if(a.closest('.glance'))topics.querySelector('[aria-current]').focus({preventScroll:true});
 }
});
if(window.ResizeObserver){
 const observer=new ResizeObserver(()=>{
  placeLens();

 document.body.style.setProperty('--topics-height',topics.offsetHeight+'px');
 });
 observer.observe(topics);
 for(const a of topics.querySelectorAll('a'))observer.observe(a);
}else addEventListener('resize',()=>placeLens());
document.body.style.setProperty('--topics-height',topics.offsetHeight+'px');
const hd=document.querySelector('.hd'),shade=()=>hd.classList.toggle('scrolled',scrollY>8);addEventListener('scroll',shade,{passive:true});shade(); // the header is clear over the picture until the page scrolls
let rz,lastW=innerWidth;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(Math.abs(innerWidth-lastW)>120){lastW=innerWidth;heroGo(false)}},200)});
LIVABLE_SAY(/[?&]hi\b/.test(location.search)||(()=>{try{return localStorage.getItem('livable-lang')==='hi'}catch(e){return false}})());
window.LIVABLE_APP={city:()=>city}; // for numbers.js and representatives.js
// A refresh, or Back from another page, returns to the same city, search and filters; the section is in the address. Kept for this tab only.
const VIEW='livable-city-view';
addEventListener('pagehide',()=>{try{sessionStorage.setItem(VIEW,JSON.stringify({city,lang:LANG,scope:newsCity,q:S.q,topic:S.topic,when:S.when,filters:!$('#filters').classList.contains('hide'),more:$('#newsMore').getAttribute('aria-expanded')==='true',lists:$$('main .tdf').map(d=>d.open)}))}catch(e){}});
const was=(()=>{try{const n=performance.getEntriesByType('navigation')[0];return n&&n.type!=='navigate'&&JSON.parse(sessionStorage.getItem(VIEW))||null}catch(e){return null}})();
if(was){
 if(!qcity&&CITYN[was.city])city=was.city;
 setLang(was.lang);S.q=was.q||'';S.topic=was.topic||'';S.when=was.when||'';$('#q').value=S.q;$('#topic').value=S.topic;$('#when').value=S.when;
 if(was.filters)$('#ftoggle').click();
 $$('main .tdf').forEach((d,i)=>{d.open=!!(was.lists||[])[i]})}
setCity(city,0,was);
syncTopics();openAt();
})();
