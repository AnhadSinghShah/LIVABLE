/* LIVABLE public site. Reads only from LIVABLE's public, read-only database functions.
   Nothing here is sample data: if the database has nothing, the page says so. */
'use strict';
(()=>{
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CITYN={bhopal:'Bhopal',dehradun:'Dehradun'};
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const LDESC={verified:'Checked against primary records and, where possible, on the ground.',officially_reported:'Stated by a government body. Not yet checked independently.',independently_reported:'Reported by a credible outlet or researcher outside government.',citizen_submitted:'Sent by a resident. Shown with care until confirmed.',unconfirmed:'Heard, but not yet supported by evidence.',disputed:'Credible sources disagree. We show both.',no_public_update_found:'We looked. Nothing has been said since.'};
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
const lab=v=>v&&LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:`<span class="lab none" title="Labelling has not started yet">Not yet labelled</span>`;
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
  :`<span class="when">Date not given by publisher.<br>First seen ${esc(fmtDate(d.source_seen_at||d.collected_at))}</span>`;
 const via=d.collected_via&&d.collected_via!==d.publisher?`<span>Found via ${esc(d.collected_via)}</span>`:'';
 const topics=(d.topics||[]).map(t=>`<span class="tp">${esc(topicName(t))}</span>`).join('');
 return `<li class="it">${when}<div>
  <h3 lang="${translated?'en':esc(d.language||'en')}">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${hl(head,q)}</a>`:hl(head,q)}</h3>
  ${translated?`<p class="orig" lang="${esc(d.language)}">${hl(d.title,q)} <span class="mt">${human?'Translated by LIVABLE':'Machine-translated'}</span></p>`:''}
  ${d.extract?`<p class="ex">${hl(d.extract,q)}</p>`:''}
  <div class="meta">${lab(d.verification)}<span>${esc(d.publisher||'Publisher not recorded')}</span>${via}${d.event_date?`<span>Happened ${esc(fmtDate(d.event_date))}</span>`:''}${topics}</div>
 </div></li>`}

/* ---------- air ---------- */
async function loadAir(){
 const box=$('#airp');box.innerHTML='<p class="state">Loading the latest readings…</p>';
 let rows;
 try{rows=await rpc('latest_air_quality',{city:CITYN[city]})}
 catch(e){box.innerHTML=`<p class="state">${esc(failText(e,'Air readings'))}</p>${e.status===-1||e.status>=500?retryBtn('air'):''}`;return}
 const pm=(rows||[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&r.value!=null);
 if(!pm.length){box.innerHTML=`<p class="state">No fine dust reading has been published for ${esc(CITYN[city])} yet.</p>`;return}
 pm.sort((a,b)=>(b.monitoring==='continuous')-(a.monitoring==='continuous')||new Date(b.measured_at)-new Date(a.measured_at));
 const top=pm[0];
 let series=[];try{series=(await rpc('air_quality_series',{city:CITYN[city],pollutant:'pm25',hours:24}))||[]}catch(e){}
 series=series.filter(s=>s.station_name===top.station_name&&s.is_measured!==false&&s.value!=null).sort((a,b)=>new Date(a.measured_at)-new Date(b.measured_at));
 const day=series.filter(s=>hoursAgo(s.measured_at)<=24),avg=day.length>=16?day.reduce((a,s)=>a+s.value,0)/day.length:null;
 const stale=hoursAgo(top.measured_at)>3;
 const verdict=avg!=null?`<span class="verdict${avg>SAFE24?' over':''}">24-hour average ${Math.round(avg)}: ${avg>SAFE24?'above':'within'} the safe limit of ${SAFE24}</span>`
  :`<p class="small limnote">The safe limit of ${SAFE24} µg/m³ applies to a 24-hour average. There are not yet enough readings today to work one out, so this single hourly reading is not judged against it.</p>`;
 box.innerHTML=`<div>
   <div class="big">${Math.round(top.value)}</div>
   <p class="unit">${esc(top.unit||'µg/m³')} fine dust (PM2.5), ${top.averaging==='1h'?'hourly reading':top.averaging==='24h'?'24-hour average':'latest reading'}<br>${esc(top.station_name)}, ${esc(fmtWhen(top.measured_at))}${stale?' · no newer reading yet':''}</p>
   ${verdict}
  </div>
  <div>${series.length>1?chart(series):''}
   <table class="stations"><thead><tr><th>Station</th><th>Latest PM2.5</th><th>How it measures</th></tr></thead><tbody>
   ${pm.map(r=>`<tr><td>${esc(r.station_name)}</td><td>${Math.round(r.value)} <span class="small">at ${esc(fmtWhen(r.measured_at))}</span></td><td>${esc([r.operator,r.monitoring==='continuous'?'continuous monitor':r.monitoring==='manual'?'manual sampling':r.monitoring].filter(Boolean).join(' · '))}</td></tr>`).join('')}
   </tbody></table>
  </div>
  <p class="src">Source: ${esc([...new Set(pm.map(r=>r.source_name).filter(Boolean))].join(', ')||'official monitoring stations')}. ${pm.length} ${pm.length===1?'station':'stations'} in ${esc(CITYN[city])}. Parts of the city with no station are not measured, and LIVABLE does not estimate them.</p>`;}
function chart(s){
 const W=600,H=150,t0=new Date(s[0].measured_at),t1=new Date(s[s.length-1].measured_at),span=Math.max(1,t1-t0);
 const max=Math.max(SAFE24*1.25,...s.map(x=>x.value))*1.08,x=d=>((new Date(d)-t0)/span*W).toFixed(1),y=v=>(H-v/max*H).toFixed(1);
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="PM2.5 at ${esc(s[0].station_name)} over the last 24 hours, from ${Math.round(Math.min(...s.map(v=>v.value)))} to ${Math.round(Math.max(...s.map(v=>v.value)))}">
  <line class="lim" x1="0" x2="${W}" y1="${y(SAFE24)}" y2="${y(SAFE24)}"/><polyline class="ln" points="${s.map(p=>x(p.measured_at)+','+y(p.value)).join(' ')}"/></svg>
  <div class="axis"><span>${esc(fmtWhen(s[0].measured_at))}</span><span>Dashed: safe 24-hour limit, ${SAFE24}</span><span>${esc(fmtTime(s[s.length-1].measured_at))}</span></div>`}

/* ---------- latest news ---------- */
let newsOff=0,newsCity=true;
function setScope(c){newsCity=c;for(const b of $$('[data-scope]'))b.setAttribute('aria-pressed',(b.dataset.scope==='city')===c)}
async function loadNews(more,auto=true){
 const list=$('#newsList');if(!more){newsOff=0;list.innerHTML='<li class="state">Loading…</li>';$('#newsNote').classList.add('hide')}
 $('#newsMore').disabled=true;
 try{
  let rows=await rpc('search_documents',{city:newsCity?CITYN[city]:null,lim:PAGE,off:newsOff});
  if(!more&&!rows.length&&newsCity&&auto){const all=await rpc('search_documents',{lim:PAGE,off:0});
   if(all.length){setScope(false);rows=all;$('#newsNote').textContent=`No collected story is tagged ${CITYN[city]} yet, so this shows everything collected.`;$('#newsNote').classList.remove('hide')}}
  if(!more)list.innerHTML='';
  if(!rows.length&&!more){list.innerHTML=`<li class="state">${newsCity?`No collected story is tagged ${esc(CITYN[city])} yet.`:'Nothing has been collected yet.'}</li>`;$('#newsMore').classList.add('hide');return}
  list.insertAdjacentHTML('beforeend',rows.map(d=>item(d,'')).join(''));
  newsOff+=rows.length;const total=rows[0]?.total_count??newsOff;
  $('#newsMore').classList.toggle('hide',newsOff>=total);
 }catch(e){if(!more)list.innerHTML=`<li class="state">${esc(failText(e,'News stories'))} ${e.status===-1||e.status>=500?retryBtn('news'):''}</li>`}
 finally{$('#newsMore').disabled=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-scope]');if(!b)return;setScope(b.dataset.scope==='city');loadNews(false,false);if(S.q)runSearch(false)});
$('#newsMore').addEventListener('click',()=>loadNews(true));

/* ---------- search ---------- */
let S={q:'',when:'',topic:'',off:0},seq=0;
async function runSearch(more){
 const my=++seq,res=$('#results');
 if(!more){S.off=0;if(!S.q&&!S.topic){res.innerHTML='';$('#count').textContent='';$('#resMore').classList.add('hide');return}res.innerHTML='<li class="state">Searching…</li>'}
 $('#resMore').disabled=true;
 try{
  const p={q:S.q,topic:S.topic,lim:PAGE,off:S.off,date_from:S.when?isoDaysAgo(+S.when):null};
  let rows=await rpc('search_documents',{...p,city:newsCity?CITYN[city]:null});
  if(my!==seq)return;
  if(!more)res.innerHTML='';
  const total=rows[0]?.total_count??0;
  if(!rows.length&&!more){$('#count').textContent='';res.innerHTML=`<li class="state">Nothing found${S.q?` for “${esc(S.q)}”`:''}${S.topic?` in ${esc(topicName(S.topic))}`:''}. Try fewer words, another subject, or any time.</li>`;$('#resMore').classList.add('hide');return}
  res.insertAdjacentHTML('beforeend',rows.map(d=>item(d,S.q)).join(''));
  S.off+=rows.length;$('#count').textContent=`${total} ${total==1?'result':'results'}${S.q?` for “${S.q}”`:''}${S.topic?` in ${topicName(S.topic)}`:''}${newsCity?', tagged '+CITYN[city]:''}, newest first`;
  $('#resMore').classList.toggle('hide',S.off>=total);
 }catch(e){if(my!==seq)return;if(!more){$('#count').textContent='';res.innerHTML=`<li class="state">${esc(failText(e,'Search results'))} ${e.status===-1||e.status>=500?retryBtn('search'):''}</li>`}}
 finally{$('#resMore').disabled=false}}
const startSearch=q=>{S.q=q.trim();$('#q').value=S.q;runSearch(false)};
$('#sform').addEventListener('submit',e=>{e.preventDefault();S.when=$('#when').value;S.topic=$('#topic').value;startSearch($('#q').value)});
$('#topic').innerHTML='<option value="">Any subject</option>'+Object.entries(TOPICS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');
$('#topic').addEventListener('change',e=>{S.topic=e.target.value;S.q=$('#q').value.trim();runSearch(false)});
$('#when').addEventListener('change',e=>{S.when=e.target.value;if(S.q)runSearch(false)});
$('#hform').addEventListener('submit',e=>{e.preventDefault();const q=$('#hq').value;S.when='';$('#when').value='';startSearch(q);$('#search').scrollIntoView();setTimeout(()=>$('#q').focus({preventScroll:true}),300)});
$('#resMore').addEventListener('click',()=>runSearch(true));

/* ---------- city, hero, page ---------- */
function fitWord(){const h=$('.hword'),box=h.parentElement;h.style.fontSize='100px';const cs=getComputedStyle(box),inner=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),w=h.scrollWidth,avail=innerWidth>960?inner-378:inner;h.style.fontSize=Math.max(60,Math.min(260,100*avail*.98/w))+'px'}
function heroPic(){const ph=PHOTO[city],img=$('#heroPhoto'),cv=$('#heroCv');if(ph){img.src=ph;img.classList.remove('hide');cv.classList.add('hide');return}img.classList.add('hide');cv.classList.remove('hide');requestAnimationFrame(()=>drawSky(cv,city,innerWidth<=720?520:960))}
function setCity(c){city=c;try{localStorage.setItem('livable-city',c)}catch(e){}
 for(const el of $$('[data-cityname]'))el.textContent=CITYN[city];
 for(const b of $$('[data-city]'))b.setAttribute('aria-pressed',b.dataset.city===city);
 $('#hcity').textContent=CITYN[city];document.title=`LIVABLE · ${CITYN[city]}`;fitWord();heroPic();
 setScope(true);loadAir();loadNews(false).then(()=>{if(S.q)runSearch(false)})}
document.addEventListener('click',e=>{const c=e.target.closest('[data-city]');if(c&&c.dataset.city!==city){setCity(c.dataset.city);return}
 const r=e.target.closest('[data-retry]');if(r){const k=r.dataset.retry;k==='air'?loadAir():k==='news'?loadNews(false):runSearch(false)}});
$('#legend').innerHTML=Object.keys(LABELS).map(k=>`<li>${lab(k)} <span class="small">${esc(LDESC[k])}</span></li>`).join('');
const io=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting)for(const a of $$('.nav a'))a.classList.toggle('on',a.getAttribute('href')==='#'+en.target.id)},{rootMargin:'-45% 0px -50% 0px'});
for(const id of ['air','news','search','about'])io.observe(document.getElementById(id));
let rz,lastW=innerWidth;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{fitWord();if(Math.abs(innerWidth-lastW)>120){lastW=innerWidth;heroPic()}},200)});
if(document.fonts)document.fonts.ready.then(fitWord);
setCity(city);
})();
