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
const stn=s=>String(s||'').replace(/,\s*[^,]+?\s+-\s+[A-Z]{2,}$/,''); // "T T Nagar, Bhopal - MPPCB" -> "T T Nagar"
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
   <p class="unit">${esc(top.unit||'µg/m³')} fine dust (PM2.5), ${top.averaging==='1h'?'hourly reading':top.averaging==='24h'?'24-hour average':'latest reading'}<br>${esc(stn(top.station_name))}, ${esc(fmtWhen(top.measured_at))}${stale?' · no newer reading yet':''}</p>
   ${verdict}
  </div>
  <div>${series.length>1?chart(series):''}
   <table class="stations"><thead><tr><th>Station</th><th>PM2.5</th></tr></thead><tbody>
   ${pm.map((r,i)=>`<tr${i>=3?' class="hide xs"':''}><td>${esc(stn(r.station_name))}<span class="small">${esc([r.operator,r.monitoring==='continuous'?'continuous monitor':r.monitoring==='manual'?'manual sampling':r.monitoring].filter(Boolean).join(' · '))}</span></td><td><b class="cnt" data-n="${Math.round(r.value)}">${Math.round(r.value)}</b> <span class="small">${esc(fmtTime(r.measured_at))}</span></td></tr>`).join('')}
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
 else row('Air',`<b>${Math.round(a.top.value)}</b> µg/m³ fine dust at ${esc(stn(a.top.station_name))}, ${esc(fmtWhen(a.top.measured_at))}.${a.avg!=null?` ${a.avg>SAFE24?'<b class="over">Above</b>':'Within'} the safe 24-hour limit.`:''}${a.stale?' <span class="small">No newer reading yet.</span>':''}`,'#air');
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
 $('#tdList').innerHTML=L.join('');
 $('#tdUpd').textContent=`Updated ${fmtTime(new Date())}`;
 $('#tdWhen').textContent='The short version, counted from public records. Nothing here is written by a machine.';
 drawLatest(n);drawCards(n);
 $('#tdReel').classList.toggle('hide',!REEL.has(city));$('#tdReel').href=`reel.html?city=${city}`}
// Latest changes: newest readable stories, one per event. Two papers' headlines about the same thing share most words.
const sig=d=>new Set(headOf(d).toLowerCase().match(/[a-zऀ-ॿ]{4,}/g)||[]);
const same=(a,b)=>{let k=0;for(const w of a)if(b.has(w))k++;return k/Math.max(1,Math.min(a.size,b.size))>=.5};
function dedupe(rows){const out=[];for(const d of rows){const s=sig(d),hit=out.find(o=>same(o.s,s));if(hit)hit.more.push(d.publisher);else out.push({d,s,more:[]})}return out}
function drawLatest(n){const box=$('#tdLatest');
 if(!n){box.innerHTML='<li class="small">Loading…</li>';return}
 if(n.fail){box.innerHTML=`<li class="small">${esc(failText(n.fail,'News stories'))}</li>`;return}
 const g=dedupe(n.rows.filter(readable)).slice(0,6);
 box.innerHTML=g.length?g.map(({d,more})=>{const u=safeUrl(d.url),pubs=[d.publisher,...more].filter((v,i,a)=>v&&a.indexOf(v)===i);
  return `<li><span class="when">${esc(ago(d.sort_date))}</span><div>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(headOf(d))}</a>`:esc(headOf(d))}<span class="small">${esc(pubs.join(' and '))}${(d.topics||[])[0]?` · ${esc(topicName(d.topics[0]))}`:''}</span></div></li>`}).join('')
  :`<li class="small">No new stories tagged ${esc(CITYN[city])} lately.</li>`}
// The three cards under the air panel. Each shows only checked records, or says plainly that there are none yet.
const HANDC=t=>(window.LIVABLE_REEL_CARDS||[]).find(c=>c.kind==='record'&&c.type===t&&c.city===city);
const srcLine=c=>{const s=(c.sources||[])[0],u=s&&safeUrl(s.url);return `${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`:esc(s?s.name:'')}${s&&s.published?`, ${esc(fmtDate(s.published))}`:''}. Checked by LIVABLE ${esc(fmtDate(c.checked))}.`};
const cardRec=c=>`<h3>${esc(c.title)}</h3>${c.facts&&c.facts.length?`<dl class="facts">${c.facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}${c.status?`<p class="small">${esc(c.status)}</p>`:''}<p class="small cs">${lab(c.label)} ${srcLine(c)}</p>`;
const none=what=>`<p class="empty">LIVABLE has not checked ${what} for ${esc(CITYN[city])} yet.</p><p class="small">It will show here with its source once it has. No estimates in the meantime.</p>`;
function drawCards(n){
 const mo=CIV&&CIV.money,b=mo&&mo.budgets&&mo.budgets[0],m=HANDC('money');
 const pg=mo&&mo.programme,base=pg&&(pg.released&&pg.released.value?['released',pg.released]:pg.budget&&pg.budget.value?['budgeted',pg.budget]:null);
 // spent against money released, or against the budget when no release figure exists
 const pr=base&&pg.spent&&pg.spent.value!=null?`<div class="prog"><p class="small"><b>${esc(pg.name)}:</b> ${esc(crore(pg.spent.value))} ${esc(pg.spent.what||'spent')}, of ${esc(crore(base[1].value))} ${base[0]}${base[0]==='released'&&pg.budget&&pg.budget.value?` (budget ${esc(crore(pg.budget.value))})`:''}. ${lab(pg.spent.label)} ${srcs(pg.spent.sources)}</p><div class="blk"><i data-w="${Math.min(100,Math.round(pg.spent.value/base[1].value*100))}"></i></div></div>`:'';
 const au=mo&&(mo.audit_findings||[])[0],aud=au?`<p class="small"><b>Audit, ${esc(looseDate(au.date))}:</b> ${esc(au.text)} ${lab(au.label)} ${srcs(au.sources)}</p>`:'';
 $('#cMoney').innerHTML=!b&&pr?pr+aud:b?`<div class="big">${esc(crore(b.value))}</div><p class="small">${esc(b.year)} ${esc(b.what||'')}. ${b.label?lab(b.label)+' ':''}${srcs(b.sources)}</p>${mo.spent_this_year&&mo.spent_this_year.value==null?`<p class="small"><b>Spent so far:</b> ${esc(mo.spent_this_year.missing||'not published')}</p>`:''}${mo.projects_behind&&mo.projects_behind.value!=null?`<p class="small"><b>${esc(crore(mo.projects_behind.value))}</b> in ${esc(mo.projects_behind.what)}. ${srcs(mo.projects_behind.sources)}</p>`:''}${pr}${aud}${(mo.claims||[]).slice(-1).map(c=>`<p class="small"><b>${esc(c.who)}, ${esc(looseDate(c.date))}:</b> ${esc(c.text)} ${lab(c.label)}</p>`).join('')}`
  :m?cardRec(m):none('the city budget');
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const x of $$('#cMoney [data-w]'))x.style.width=x.dataset.w+'%'}));
 const o=HANDC('followup');$('#cOpen').innerHTML=o?cardRec(o):none('an open follow-up');
 const box=$('#cTopics');
 if(!n||n.fail){box.innerHTML=`<p class="small">${n?'Could not load the stories just now.':'Loading…'}</p>`;return}
 const day=n.rows.filter(d=>hoursAgo(d.sort_date)<=24),tc={};for(const d of day)for(const t of d.topics||[])tc[t]=(tc[t]||0)+1;
 const top=Object.entries(tc).sort((x,y)=>y[1]-x[1]).slice(0,5),mx=top.length?top[0][1]:1;
 box.innerHTML=top.length?`<div class="big"><span class="cnt" data-n="${day.length}">${day.length}</span></div><p class="small">stories about ${esc(CITYN[city])}. The subjects that came up most:</p><ul class="hb">${top.map(([t,k])=>`<li><span>${esc(topicName(t))}</span><i><b data-w="${Math.round(k/mx*100)}"></b></i><em>${k}</em></li>`).join('')}</ul>`
  :`<p class="empty">No stories with a subject in the last 24 hours.</p>`;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const b of box.querySelectorAll('[data-w]'))b.style.width=b.dataset.w+'%'}))}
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

/* ---------- civic records: promises, money, complaints, water (hand-researched, one file per city) ---------- */
// Files live at data/civic/<city>.json. A missing file means "not researched yet", never zero.
let CIV=null;
const STEPS=[['announced','Announced'],['funded','Money set aside'],['tendered','Tender issued'],['spent','Money spent'],['checked','Work checked']];
const STATUS={delivered:'Delivered',in_progress:'In progress',delayed:'Delayed',gone_quiet:'Gone quiet: no public update found'};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const looseDate=v=>{if(!v)return'';const s=String(v);if(/^\d{4}$/.test(s))return s;if(/^\d{4}-\d{2}$/.test(s))return MON[+s.slice(5)-1]+' '+s.slice(0,4);return fmtDate(s)};
const crore=v=>'₹'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(v)+' cr';
const nIN=v=>new Intl.NumberFormat('en-IN').format(v);
function srcs(ids){const S=(CIV&&CIV.sources)||{};return (ids||[]).map(id=>{const s=S[id];if(!s)return'';const u=safeUrl(s.url),t=s.publisher||s.name;
 return u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(s.name||'')}">${esc(t)}</a>`:esc(t)}).filter(Boolean).join(', ')}
const rec=r=>`<p>${r.date?`<b>${esc(looseDate(r.date))}</b> `:''}${esc(r.text||'')}</p><p class="small">${r.label?lab(r.label)+' ':''}${srcs(r.sources)}</p>`;
async function loadCivic(){const c=city;CIV=null;drawPromises();drawCivicCards();
 let d=null;try{const r=await fetch(`data/civic/${c}.json`,{cache:'no-cache'});d=r.ok?await r.json():null}catch(e){d=null}
 if(c!==city)return;CIV=d;drawPromises();drawCivicCards();drawCards(T.news)}
function drawPromises(){const box=$('#prom');
 if(!CIV||!CIV.promises){box.innerHTML=`<div class="pn"><p class="empty">LIVABLE has not researched ${esc(CITYN[city])}'s promises and projects yet.</p><p class="small">They will appear here step by step, each with its source. No sample projects in the meantime.</p></div>`;return}
 const k=CIV.promise_counts||{};
 const tile=(n,t)=>`<div class="pn"><div class="big">${n??'–'}</div><p>${t}</p></div>`;
 box.innerHTML=`<div class="sum4">${tile(k.tracked,'promises tracked')}${tile(k.delivered,`delivered${k.delivered_checked!=null?`, ${k.delivered_checked} checked on the ground`:''}`)}${tile(k.delayed,'delayed')}${tile(k.gone_quiet,'gone quiet: no public update found')}</div>
 <ol class="plist">${CIV.promises.map(p=>{const n=STEPS.filter(([s])=>p.steps&&p.steps[s]).length;
  return `<li><details><summary><span class="pt"><b>${esc(p.title)}</b><span class="small">${esc(p.place||'')}</span></span>
   <span class="ps"><span class="st ${esc(p.status)}">${esc(STATUS[p.status]||p.status)}</span>${p.verdict?`<span class="vd">Goal: ${esc(p.verdict)}</span>`:''}<span class="dots" role="img" aria-label="${esc(`Public records found for ${n} of 5 steps: `+(STEPS.filter(([s])=>p.steps&&p.steps[s]).map(x=>x[1]).join(', ')||'none'))}">${STEPS.map(([s,nm])=>`<i class="${p.steps&&p.steps[s]?'on':''}" title="${nm}"></i>`).join('')}</span></span>
   <span class="pc">${p.cost&&p.cost.crore!=null?`<b>${esc(crore(p.cost.crore))}</b><span class="small">${esc((p.cost.what||'').split(/\.\s/)[0])}</span>`:'<span class="small">No cost found</span>'}</span></summary>
   <div class="pd">${p.summary?`<p>${esc(p.summary)}</p>`:''}${p.status_why?`<p class="why">${esc(p.status_why)}</p>`:''}
    <ol class="steps">${STEPS.map(([s,nm])=>{const r=p.steps&&p.steps[s];return `<li class="${r?'on':''}"><span class="k">${nm}</span><div>${r?rec(r):'<p class="small">No public record found.</p>'}</div></li>`}).join('')}${p.completed?`<li class="on"><span class="k">Completed</span><div>${rec(p.completed)}</div></li>`:''}</ol>
    ${p.latest?`<div class="latest"><span class="k">Latest</span><div>${rec(p.latest)}</div></div>`:''}
    ${p.deadline&&p.deadline.date?`<p class="small">Deadline ${esc(looseDate(p.deadline.date))}. ${esc(p.deadline.text||'')} ${srcs(p.deadline.sources)}</p>`:''}
    ${p.agency?`<p class="small">Agency: ${esc(p.agency)}</p>`:''}</div></details></li>`}).join('')}</ol>
 ${(CIV.recurring||[]).map(r=>`<div class="pn rec"><div class="pn-h"><span class="pill">Recurring issue</span><span class="small">${esc(r.status||'')}</span></div><h3>${esc(r.title)}</h3><p class="small">${esc(r.place||'')}. ${esc(r.summary||'')}</p>
  <ol class="tl">${(r.events||[]).map(e=>`<li><span class="k">${esc(looseDate(e.date))}</span><p>${esc(e.text)}</p><p class="small">${srcs(e.sources)}</p></li>`).join('')}</ol></div>`).join('')}
 <p class="small civabout">${esc(CIV.about||'')} Checked by LIVABLE ${esc(looseDate(CIV.checked))}.</p>`}
function drawCivicCards(){const row=$('#civicRow');row.classList.toggle('hide',!CIV);if(!CIV)return;
 const w=CIV.water;
 if(w&&w.by_month&&Object.keys(w.by_month).length){const yr=Object.keys(w.by_month).sort().pop().slice(0,4),months=MON.map((m,i)=>w.by_month[`${yr}-${String(i+1).padStart(2,'0')}`]||0),mx=Math.max(1,...months),tot=months.reduce((a,b)=>a+b,0);
  $('#wYear').textContent=yr;
  $('#cWater').innerHTML=`<div class="big">${tot}</div><p class="small">${esc(w.what||'')}</p><div class="vb" role="img" aria-label="${esc(months.map((v,i)=>MON[i]+' '+v).join(', '))}">${months.map(v=>`<i data-h="${Math.round(v/mx*100)}"></i>`).join('')}</div><div class="mlab" aria-hidden="true">${MON.map(m=>`<span>${m[0]}</span>`).join('')}</div><p class="small">${esc(w.method||'')}</p>`;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const b of $$('#cWater [data-h]'))b.style.height=Math.max(3,+b.dataset.h)+'%'}))}
 else{$('#wYear').textContent='';$('#cWater').innerHTML=w&&w.missing?`<p class="empty">${esc(w.missing)}</p>`:none('water supply records')}
 const c=CIV.complaints;$('#compSys').textContent=c&&c.system?c.system.split(',')[0].split('(')[0].trim():'';
 if(c&&c.missing&&!c.system)$('#cComp').innerHTML=`<p class="empty">${esc(c.missing)}</p>`;
 else if(c){const NAMES={received:'received',open_now:'open now',pending_50_days:'pending over 50 days',pending_100_days:'pending over 100 days',silent_90_days:'no reply for 90 days',closed_this_month:'closed this month',reopened:'reopened after closing'};
  // every figure in the file, measured ones first; ones nobody publishes show the reason instead of a number
  const figs=Object.entries(c).filter(([k,f])=>f&&typeof f==='object'&&!Array.isArray(f)&&('value' in f)).sort((a,b)=>(a[1].value==null)-(b[1].value==null));
  $('#cComp').innerHTML=`<ul class="ilist">${figs.map(([k,f])=>{const t=f.what&&!NAMES[k]?f.what:NAMES[k]||k.replace(/_/g,' ');return f.value!=null?`<li><b>${esc(nIN(f.value))}${f.unit==='%'?'%':''}</b><span>${esc(f.unit&&f.unit!=='%'?f.unit+': ':'')}${esc(t)}<span class="small">${esc(looseDate(f.date))}. ${f.label?lab(f.label)+' ':''}${srcs(f.sources)}</span></span></li>`:`<li><b>–</b><span>${esc(t)}<span class="small">${esc(f.missing||'Not published.')}</span></span></li>`}).join('')}</ul>${c.system?`<p class="small">${esc(c.system)}.</p>`:''}`}
 else $('#cComp').innerHTML=none('complaint figures')}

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

/* ---------- understanding a search ----------
   People type the way they talk: "2014 rape case Bhopal", "upper lake 2019", "भोपाल नाला".
   A year becomes a date range, a city name becomes the city, filler words are dropped.
   Words about sexual violence are not searched for: those items are never listed (see #sens). */
const CITYWORDS={bhopal:['bhopal','भोपाल'],dehradun:['dehradun','dehra dun','देहरादून'],delhi:['new delhi','delhi','नई दिल्ली','दिल्ली'],mumbai:['mumbai','bombay','मुंबई','मुम्बई'],bengaluru:['bengaluru','bangalore','बेंगलुरु','बेंगलूरु','बंगलूरू']};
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
  <p>Older newspaper archives, police records and trial-court cases are not in LIVABLE yet. Not finding something here does not mean it did not happen.</p>`;
 el.classList.remove('hide')}
async function runSearch(more){
 const my=++seq,res=$('#results');
 if(!more){S.st={raw:0,done:false};S.shown=0;S.P=understand(S.q);const on=!!(S.q||S.topic);$('#latest').classList.toggle('hide',on);$('#found').classList.toggle('hide',!on);$('#qclear').classList.toggle('hide',!on);
  for(const id of ['#arch','#noneYet','#sens','#understood'])$(id).classList.add('hide');
  if(!on){res.innerHTML='';$('#count').textContent='';$('#resMore').classList.add('hide');return}res.innerHTML='<li class="state">Searching…</li>';showUnderstood()}
 $('#resMore').disabled=true;
 try{
  // Only words about sexual violence (plus a year or city): nothing is listed, the notice explains why.
  const onlySens=S.P.sensitive&&!S.P.q&&!S.topic;
  const [rows,archN,cov]=await Promise.all([onlySens?Promise.resolve([]):docs(newsParams(),S.st),onlySens||more?Promise.resolve(more?S.A.total:0):loadArchive(false),more?Promise.resolve(null):coverage()]);
  if(my!==seq)return;
  if(!more){res.innerHTML='';showSensitive(cov||[])}
  const sc=searchCity();
  if(!rows.length&&!more){$('#count').textContent='';$('#resMore').classList.add('hide');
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
 setScope(true);loadToday();loadAir();loadCivic();loadNews(false).then(()=>{if(S.q)runSearch(false)})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-city]');if(b&&b.dataset.city!==city)setCity(b.dataset.city,ORDER.indexOf(b.dataset.city)>ORDER.indexOf(city)?1:-1)});
document.addEventListener('livable:step',e=>{const i=ORDER.indexOf(city)+e.detail.dir;if(i>=0&&i<ORDER.length)setCity(ORDER[i],e.detail.dir)});
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('[data-city]');if(!b||!['ArrowLeft','ArrowRight'].includes(e.key))return;const i=ORDER.indexOf(city)+(e.key==='ArrowRight'?1:-1);if(i>=0&&i<ORDER.length){setCity(ORDER[i],e.key==='ArrowRight'?1:-1);$(`[data-city="${ORDER[i]}"]`).focus()}});
document.addEventListener('click',e=>{
 const as=e.target.closest('.allst');if(as){for(const t of $$('#airp tr.xs'))t.classList.remove('hide');as.remove();return}
 const r=e.target.closest('[data-retry]');if(r){const k=r.dataset.retry;k==='air'?loadAir():k==='news'?loadNews(false):runSearch(false)}});
$('#legend').innerHTML=Object.keys(LABELS).map(k=>`<li>${lab(k)} <span class="small">${esc(LDESC[k])}</span></li>`).join('');
const io=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting)for(const a of $$('.nav a'))a.classList.toggle('on',a.getAttribute('href')==='#'+en.target.id)},{rootMargin:'-45% 0px -50% 0px'});
document.addEventListener('click',e=>{if(e.target.closest('[data-focus]'))setTimeout(()=>$('#q').focus({preventScroll:true}),400)});
for(const id of ['today','air','promises','numbers','news','next','about'])io.observe(document.getElementById(id));
let rz,lastW=innerWidth;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{fitWord();markCity();if(Math.abs(innerWidth-lastW)>120){lastW=innerWidth;heroPic()}},200)});
if(document.fonts)document.fonts.ready.then(()=>{fitWord();markCity()});
setCity(city);
})();
