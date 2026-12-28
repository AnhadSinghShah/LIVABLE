/* LIVABLE home page (index.html): the Bhopal hero, Today in Bhopal and How Bhopal is doing.
   Around, the panel between them, is drawn by nearme.js. Everything shown is counted from public records; if there is no reading, the page says so.
   The block between the two markers is copied line for line from app.js (Know your city), which cannot run here because it needs that whole page.
   backend/tests/test_site_pages.py fails when the two differ: change app.js first, then this block. */
'use strict';
(()=>{
const city='bhopal',T={air:null,news:null};
// ---- copied from app.js
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CITYN={bhopal:'Bhopal',dehradun:'Dehradun',delhi:'Delhi',mumbai:'Mumbai',bengaluru:'Bengaluru',lucknow:'Lucknow'};
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const stn=s=>String(s||'').replace(/,\s*[^,]+?\s+-\s+[A-Z]{2,}$/,''); // "T T Nagar, Bhopal - MPPCB" -> "T T Nagar"
const SAFE24=60; // India's national standard for PM2.5, 24-hour average, µg/m³
// India's AQI bands for PM2.5 (CPCB), meant for 24-hour averages; used on the latest readings only as a rough guide
const BANDS=[[30,'Good','b1'],[60,'Satisfactory','b2'],[90,'Moderate','b3'],[120,'Poor','b4'],[250,'Very poor','b5'],[Infinity,'Severe','b6']];
const band=v=>BANDS.find(b=>Math.round(v)<=b[0]);
const bandTag=v=>{const b=band(v);return `<span class="band ${b[2]}">${b[1]}</span>`};
/* ---------- dates, always shown in India time ---------- */
const TZ='Asia/Kolkata';
// formatters are made once: building one is slow and these run for every story on the page
const YF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,year:'numeric'}),DM=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,day:'numeric',month:'short'}),DMY=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,day:'numeric',month:'short',year:'numeric'}),TF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:true});
const yearOf=d=>YF.format(d);
const fmtDate=v=>{if(!v)return'';const d=new Date(v.length===10?v+'T12:00:00+05:30':v);if(isNaN(d))return'';return (yearOf(d)!==yearOf(new Date())?DMY:DM).format(d)};
const fmtTime=v=>{const d=new Date(v);return isNaN(d)?'':TF.format(d).replace(/\s?(am|pm)/i,(m,a)=>' '+a.toLowerCase())};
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
const lab=v=>v&&LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:`<span class="lab none" title="This story has not been checked yet. Labels are set within the hour after collection.">Not yet labelled</span>`;
const info=window.LIVABLE_INFO;
// build_site_pages.py writes Bhopal's latest numbers into the page, marked data-made. They stay until live ones arrive, and stay for good if those cannot be read.
const kept=el=>city==='bhopal'&&!!el.querySelector('[data-made]');
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const TOPICS={air_pollution:'Air',water_sanitation:'Water and drains',lakes_rivers:'Lakes and rivers',trees_forests_wildlife:'Trees and wildlife',waste_cleanliness:'Garbage',roads_transport:'Roads and transport',housing_land_construction:'Land and construction',disaster_weather:'Weather and disasters',health:'Health',power_electricity:'Electricity',civic_governance:'City government',crime_safety:'Crime and safety',education:'Education'};
const topicName=t=>TOPICS[t]||String(t).replace(/_/g,' ');
const inEnglish=d=>d.title_en&&d.language&&d.language!=='en';
const isMT=d=>!String(d.title_en_method||'').startsWith('human:');
const enLine=d=>inEnglish(d)?`<span class="en" lang="en"><span class="enk">${isMT(d)?'Machine-translated':'In English'}</span> ${esc(d.title_en)}</span>`:'';
/* ---------- air ---------- */
async function loadAir(){
 const c=city,box=$('#airp');if(!kept(box))box.innerHTML='<p class="state ld" aria-label="Loading"></p>';
 const day24=rpc('air_quality_series',{city:CITYN[c],pollutant:'pm25',hours:24}).catch(()=>[]); // asked for at the same time, not after
 let rows;
 try{rows=await rpc('latest_air_quality',{city:CITYN[c]})}
 catch(e){if(c!==city)return;T.air={city,fail:true};drawToday();if(kept(box))box.querySelector('.chart').remove();else box.innerHTML=`<p class="state">${esc(failText(e,'Air readings'))}</p>${e.status===-1||e.status>=500?retryBtn('air'):''}`;return}
 if(c!==city)return; // the city changed while this was loading
 const pm=(rows||[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&r.value!=null);
 if(!pm.length){T.air={city,none:true};drawToday();box.innerHTML=`<p class="state">No fine dust reading has been published for ${esc(CITYN[c])} yet.</p>`;return}
 pm.sort((a,b)=>b.value-a.value);
 // the headline is the plain average of the stations that reported around the same time; old readings stay in the table only
 const newest=Math.max(...pm.map(r=>+new Date(r.measured_at))),fresh=pm.filter(r=>newest-new Date(r.measured_at)<=3*36e5);
 const now=fresh.reduce((a,r)=>a+r.value,0)/fresh.length,worst=fresh[0],when=new Date(newest).toISOString(),stale=hoursAgo(when)>3;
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
function countUp(el){const n=+el.dataset.n;if(!isFinite(n))return;if(RMQ.matches){el.textContent=nfmt(n);return}
 const t0=performance.now(),d=900;const step=t=>{const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=nfmt(Math.round(n*e));if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
const nfmt=v=>new Intl.NumberFormat('en-IN').format(v);
function play(sec){if(!sec)return;
 if(!sec.classList.contains('seen')){return} // runs when the section scrolls into view
 sec.classList.remove('play');void sec.offsetWidth;sec.classList.add('play');
 for(const el of sec.querySelectorAll('.cnt'))countUp(el);
 for(const el of sec.querySelectorAll('.nbig')){const v=+el.textContent.replace(/[^\d]/g,'');if(el.textContent.trim()&&/^\s*[\d,]+\s*$/.test(el.textContent)){el.dataset.n=v;countUp(el)}}}
// any part of a section in view counts: a share of a tall section (the feed, after Show more) could never be reached, leaving it blank
const seenIO=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){en.target.classList.add('seen');play(en.target);seenIO.unobserve(en.target)}},{rootMargin:'0px 0px -10% 0px'});
for(const el of $$('.sec'))seenIO.observe(el);
const ago=v=>{const h=hoursAgo(v);return h<1?'less than an hour ago':h<24?`${Math.round(h)} hour${Math.round(h)===1?'':'s'} ago`:h<48?'yesterday':`${Math.round(h/24)} days ago`};
const headOf=d=>d.title_en&&d.language!=='en'?d.title_en:d.title;
const headHtml=d=>`<span lang="${esc(d.language||'en')}">${esc(d.title)}</span>`;
const readable=d=>(d.language||'en')==='en'||!!d.title_en;
const airLine=a=>`<b>${Math.round(a.now)} µg/m³ · ${band(a.now)[1]}</b>`;
// Swipe through today, previewed on the home page: the first cards of the city's swipe view, built from the same
// air reading and stories as Pulse. Nothing is written for the preview; a card that has no data is left out.
let swTimer=0,swOn=false;
function drawSwipe(n,a){const href=`reel?city=${city}`;for(const el of $$('#swGo,#swDeck,#heroSwipe'))el.href=href;
 const C=[],box=$('#swCards'),list=$('#swList');
 if(a&&a.worst)C.push(`<span class="swk">Air · official ${a.n>1?'stations':'station'}</span><span class="swv"><b>${Math.round(a.now)}</b> µg/m³</span><span class="swh">Fine dust: ${band(a.now)[1].toLowerCase()}</span><span class="sws">${a.n>1?`Average of ${a.n} stations`:esc(stn(a.worst.station_name))} · ${esc(fmtWhen(a.when))}</span>`);
 if(!n||n.fail&&kept(list)){if(box&&!kept(box)){box.innerHTML=`<span class="swc">${C[0]||`<span class="swk">${esc(CITYN[city])}</span><span class="swh">Reading today’s air and stories…</span>`}</span>`;swK()}return} // one card that says so, never blank ones
 if(!n.fail)for(const {d} of dedupe(n.rows.filter(readable)).slice(0,4-C.length))
  C.push(`<span class="swk">${esc((d.topics||[])[0]?topicName(d.topics[0]):'Local news')} · ${esc(ago(d.sort_date))}</span><span class="swh">${headHtml(d)}</span>${enLine(d)}<span class="sws">${esc(d.publisher||'')} ${lab(d.verification)}</span>`);
 list.innerHTML=n.fail?`<li class="state">${esc(failText(n.fail,'News stories'))}</li>`:dedupe(n.rows.filter(readable)).slice(0,+list.dataset.n||10).map(storyRow).join('')||`<li class="state">No new stories tagged ${esc(CITYN[city])} lately.</li>`;
 if(!n.fail)$('#swMade').textContent=`Updated ${fmtWhen(new Date().toISOString())}`;
 if(!box)return; // the home page has the list only
 $('#swDeck').setAttribute('aria-label',`Open Swipe through today for ${CITYN[city]}`);
 if(!C.length)C.push(`<span class="swk">${esc(CITYN[city])}</span><span class="swh">Open the swipe view for what LIVABLE has collected.</span>`);
 box.innerHTML=C.map(h=>`<span class="swc">${h}</span>`).join('');swK();swCycle()}
const swK=()=>[...$('#swCards').children].forEach((c,i)=>c.style.setProperty('--k',i)); // CSSOM, not a style attribute: the CSP forbids those
// the top card slides up and goes to the back every few seconds, only while the deck is on screen and not hovered
function swCycle(){clearInterval(swTimer);if(RMQ.matches||!swOn)return;
 swTimer=setInterval(()=>{const box=$('#swCards'),f=box.firstElementChild;if(!f||box.children.length<2||$('#swDeck').matches(':hover,:focus-visible'))return;
  f.classList.add('out');setTimeout(()=>{f.classList.toggle('out',false);box.append(f);swK()},420)},3400)}
if($('#swDeck'))new IntersectionObserver(es=>{swOn=es[es.length-1].isIntersecting;swOn?swCycle():clearInterval(swTimer)}).observe($('#swDeck'));
function storyRow({d,more}){const u=safeUrl(d.url),pubs=[d.publisher,...more].filter((v,i,a)=>v&&a.indexOf(v)===i);
 return `<li><span class="when">${esc(ago(d.sort_date))}</span><div>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${headHtml(d)}</a>`:headHtml(d)}${enLine(d)}<span class="small">${esc(pubs.join(' and '))}${(d.topics||[])[0]?` · ${esc(topicName(d.topics[0]))}`:''} ${lab(d.verification)}</span></div></li>`}
const sig=d=>new Set(headOf(d).toLowerCase().match(/[a-zऀ-ॿ]{4,}/g)||[]);
const same=(a,b)=>{let k=0;for(const w of a)if(b.has(w))k++;return k/Math.max(1,Math.min(a.size,b.size))>=.5};
function dedupe(rows){const out=[];for(const d of rows){const s=sig(d),hit=out.find(o=>same(o.s,s));if(hit)hit.more.push(d.publisher);else out.push({d,s,more:[]})}return out}
// The three cards under the air panel. Each shows only checked records, or says plainly that there are none yet.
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
const moneyRows=rows=>dedupe(rows.filter(d=>readable(d)&&!(d.topics||[]).includes('crime_safety')&&`${d.title} ${d.title_en||''}`.includes(CITYN[city])));
function drawMoney(){const m=HANDC('money'),g=T.money&&T.money.city===city?moneyRows(T.money.rows):[];
 $('#cMoney').innerHTML=(m?cardRec(m):none('the city budget'))+(g.length?`<h4>Crores in the news <span class="small">${g.length} ${g.length===1?'story':'stories'} in 30 days</span></h4><ol class="chg">${g.slice(0,1).map(storyRow).join('')}</ol>`:'')}
async function loadMoney(){const c=city;try{const rows=await rpc('search_documents',{city:CITYN[c],q:'crore',date_from:isoDaysAgo(30),lim:100})||[];if(c===city){T.money={city:c,rows};drawMoney()}}catch(e){}} // the checked figures stay on their own
function drawCards(n){
 drawMoney();
 const o=HANDC('followup');$('#cOpen').innerHTML=o?cardRec(o):none('an open follow-up');
 const box=$('#cTopics');
 if(!n||n.fail){box.innerHTML=n?'<p class="small">Could not load the stories just now.</p>':'<p class="state ld" aria-label="Loading"></p>';return}
 const day=n.rows.filter(d=>hoursAgo(d.sort_date)<=24),tc={};for(const d of day)for(const t of d.topics||[])tc[t]=(tc[t]||0)+1;
 const top=Object.entries(tc).sort((x,y)=>y[1]-x[1]).slice(0,3),mx=top.length?top[0][1]:1;
 box.innerHTML=top.length?`<div class="big"><span class="cnt" data-n="${day.length}">${day.length}</span></div><p class="small">stories, mostly about</p><ul class="hb">${top.map(([t,k])=>`<li><span>${esc(topicName(t))}</span><i><b data-w="${Math.round(k/mx*100)}"></b></i><em>${k}</em></li>`).join('')}</ul>`
  :`<p class="empty">No stories with a subject in the last 24 hours.</p>`;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const b of box.querySelectorAll('[data-w]'))b.style.width=b.dataset.w+'%'}))}
// The hero's one useful fact: the air right now, from the same readings as the air section.
function heroFact(a){const el=$('#hfact');if(!a||a.fail){if(kept(el))return;el.innerHTML='<span class="hfk">Air now</span>'+(a?'No reading just now.':'Reading the stations…');return}el.classList.toggle('hide',!a.worst);if(!a.worst)return;
 el.innerHTML=`<span class="hfk">Air now</span>${airLine(a)} <a href="#air">${esc(fmtWhen(a.when))} · ${esc(a.worst.source_name||'official stations')}${a.stale?' · no newer reading':''}</a>`}
// ---- end of copy

const drawToday=()=>{const a=T.air;drawSwipe(T.news,a);drawCards(T.news);heroFact(a)};
async function loadToday(){
 loadMoney();
 try{T.news={rows:await rpc('search_documents',{city:CITYN[city],date_from:isoDaysAgo(1),lim:100})||[]}}catch(e){T.news={fail:e}}
 drawToday();
 if(T.news.rows&&T.news.rows.length){const k=T.news.rows.filter(d=>hoursAgo(d.sort_date)<=24).length,n=k+(T.news.rows.length>=100&&k===T.news.rows.length?'+':'');
  say('#cityN',`${n} local stories in 24 hours`,`24 घंटे में ${n} स्थानीय खबरें`,fmtWhen(new Date().toISOString()))}}
document.addEventListener('click',e=>{
 const all=e.target.closest('.allst');if(all){for(const t of $$('#airp tr.xs'))t.classList.remove('hide');all.remove()}
 if(e.target.closest('[data-retry="air"]'))loadAir()});
// a page left open (or the installed app) asks again when it is looked at after 15 minutes
let loadedAt=Date.now();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-loadedAt>9e5){loadedAt=Date.now();loadToday();loadAir()}});

// The lake photograph is in index.html itself, the same one as on Know your city; hero.js only moves it a little with the pointer and scroll.
LIVABLE_HERO.init($('#top .frame'),$('#hsky'),$('#heroFx'),$('#hbot'));LIVABLE_HERO.set(city);

// An answer replaces the page above and below it (home.css), so it starts at the top of the screen.
const around=$('#main');let on=false;
new MutationObserver(()=>{const now=around.classList.contains('ar-on');if(now!==on){on=now;if(on)scrollTo({top:0,behavior:'instant'})}}).observe(around,{attributes:true,attributeFilter:['class']});

// The line on each of the two cards: replaces the saved one, in the language the page is in.
function say(id,en,hi,made){const s=$(id).firstElementChild;s.dataset.en=en;s.dataset.hi=hi;s.textContent=s.lang==='hi'?hi:en;$(id+' .made').textContent=made}

// Fix It's counts on its card, this month's from the same view its own page reads. If they cannot be read, the saved ones stay, with their date.
async function loadFixIt(){try{
 const r=await fetch(`${CFG.supabaseUrl}/rest/v1/public_receipts?city=eq.bhopal&scope=eq.city&order=month.desc&limit=1`,{headers:{apikey:CFG.supabaseAnonKey},credentials:'omit',signal:AbortSignal.timeout(15000)}),[x]=r.ok?await r.json():[];if(!x||!x.counts)return;
 const m=l=>new Intl.DateTimeFormat(l,{month:'long',timeZone:'UTC'}).format(Date.parse(x.month)),c=x.counts;
 say('#fixN',`${c.open} open now · ${c.new} new, ${c.fixed} fixed in ${m('en-IN')}`,`अभी ${c.open} खुली · ${m('hi-IN')} में ${c.new} नई, ${c.fixed} ठीक`,fmtDate(x.made_on))}catch(e){}}

drawToday();loadToday();loadAir();loadFixIt();
})();
