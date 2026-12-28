/* LIVABLE reel: one card per screen, swipe up for the next.
   Live cards read LIVABLE's public read-only database functions.
   Hand-researched cards come from reel-cards.js and carry their sources.
   Sample cards say "Sample" on screen and contain no facts. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const CFG=window.LIVABLE_CONFIG||{},HAND=window.LIVABLE_REEL_CARDS||[];
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const CITYN={bhopal:'Bhopal',dehradun:'Dehradun',delhi:'Delhi',mumbai:'Mumbai',bengaluru:'Bengaluru',lucknow:'Lucknow'};
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const TOPICS={air_pollution:'Air',water_sanitation:'Water and drains',lakes_rivers:'Lakes and rivers',trees_forests_wildlife:'Trees and wildlife',waste_cleanliness:'Garbage',roads_transport:'Roads and transport',housing_land_construction:'Land and housing',disaster_weather:'Weather',health:'Health',power_electricity:'Electricity',civic_governance:'City government',crime_safety:'Crime and safety',education:'Education'};
// India's national ambient air quality standards, 24-hour averages, µg/m³
const STD={pm25:{name:'PM2.5',lim:60},pm10:{name:'PM10',lim:100}};
const TZ='Asia/Kolkata';
const DF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,day:'numeric',month:'short',year:'numeric'}),TF=new Intl.DateTimeFormat('en-IN',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:true}); // made once: building a formatter is slow
const fmtDate=v=>{if(!v)return'';const d=new Date(String(v).length===10?v+'T12:00:00+05:30':v);return isNaN(d)?'':DF.format(d)};
const fmtTime=v=>{const d=new Date(v);return isNaN(d)?'':TF.format(d).toLowerCase()};
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

const params=new URLSearchParams(location.search);
let city=CITYN[params.get('city')]?params.get('city'):store.get('livable-city','bhopal');if(!CITYN[city])city='bhopal';
let follows=new Set(store.get('livable-follows',[]));

/* ---------- database ---------- */
async function rpc(fn,p){
 if(!(CFG.supabaseUrl&&CFG.supabaseAnonKey))throw new Error('not configured');
 const u=new URL(`${CFG.supabaseUrl.replace(/\/$/,'')}/rest/v1/rpc/${fn}`);
 for(const [k,v] of Object.entries(p))if(v!=null&&v!=='')u.searchParams.set(k,v);
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);
 try{const r=await fetch(u,{headers:Object.assign({apikey:CFG.supabaseAnonKey,Accept:'application/json'},/^eyJ/.test(CFG.supabaseAnonKey)?{Authorization:'Bearer '+CFG.supabaseAnonKey}:{}),signal:ac.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}

/* ---------- card pieces ---------- */
const lab=v=>v&&LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:`<span class="lab none">Not yet labelled</span>`;
// wrap numbers so they can count up when the card arrives (text stays correct without JS)
// dates and years are left alone: a counting year looks like a glitch
const nums=t=>/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/.test(t)?esc(t):esc(t).replace(/(?<![A-Za-z\d.])\d[\d,]*(\.\d+)?(?![A-Za-z\d])/g,m=>/^(19|20)\d\d$/.test(m)?m:`<span class="n" data-count="${m}">${m}</span>`);
const factsHtml=f=>f&&f.length?`<dl class="facts">${f.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${nums(v)}</dd></div>`).join('')}</dl>`:'';
const actions=(c)=>`<div class="acts">
 ${c.topic?`<button type="button" class="act fol" data-follow="${esc(c.topic)}" aria-pressed="${follows.has(c.topic)}">${follows.has(c.topic)?'Following':'Follow'} ${esc(TOPICS[c.topic]||'')}</button>`:''}
 <button type="button" class="act" data-share="${esc(c.id)}">Share</button><button type="button" class="act" data-story="${esc(c.id)}">Story picture</button></div>`;
const srcHtml=list=>list&&list.length?`<ul class="src">${list.map(s=>{const u=safeUrl(s.url);return`<li>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`:esc(s.name)}${s.published?`, ${esc(fmtDate(s.published))}`:''}</li>`}).join('')}</ul>`:'';

function cardHtml(c){
 const sample=c.kind==='sample';
 return `<section class="card t-${esc(c.type)}${sample?' sample':''}" id="card-${esc(c.id)}" data-id="${esc(c.id)}" aria-roledescription="card">
 <div class="ci">
  <p class="kick">${sample?'<span class="smp">Sample · format preview, no real data</span>':''}${esc(c.kicker)}</p>
  <h2 ${c.lang?`lang="${esc(c.lang)}"`:''}>${c.type==='desk'?esc(c.title):nums(c.title)}</h2>
  ${c.sub?`<p class="sub" ${c.subLang?`lang="${esc(c.subLang)}"`:''}>${c.sub}</p>`:''}
  ${c.html||''}
  ${c.body?`<p class="body">${esc(c.body)}</p>`:''}
  ${factsHtml(c.facts)}
  ${c.next?`<p class="status"><b>Whose move:</b> ${esc(c.next.who)}. ${esc(c.next.what)}.${c.next.hearing?` Next hearing ${esc(fmtDate(c.next.hearing))}.`:''} LIVABLE checks again ${esc(fmtDate(c.next.check))}.</p>`:''}
  ${c.status?`<p class="status">${esc(c.status)}</p>`:''}
  <div class="foot">${sample?'':lab(c.label)}${srcHtml(c.sources)}${c.checked?`<span class="chk">Checked by LIVABLE ${esc(fmtDate(c.checked))}</span>`:''}</div>
  ${sample?'':actions(c)}
 </div></section>`}

/* ---------- live cards ---------- */
async function airCard(){
 let rows;try{rows=await rpc('latest_air_quality',{city:CITYN[city]})}catch(e){return null}
 rows=(rows||[]).filter(r=>STD[r.pollutant]&&r.is_measured!==false&&(Date.now()-new Date(r.measured_at))<6*36e5);
 if(!rows.length)return null;
 const series={},keys=Object.keys(STD); // both series at once, not one after the other
 (await Promise.all(keys.map(p=>rpc('air_quality_series',{city:CITYN[city],pollutant:p,hours:24}).catch(()=>[])))).forEach((r,i)=>series[keys[i]]=r||[]);
 const stations=[...new Set(rows.map(r=>r.station_name))];
 const worst=rows.reduce((a,r)=>r.value/STD[r.pollutant].lim>a.value/STD[a.pollutant].lim?r:a);
 // a 24-hour average is only judged against the standard with at least 16 hourly readings from one station
 const verdicts=[];
 for(const p of Object.keys(STD)){
  const by={};for(const s of series[p]){if(s.is_measured===false)continue;(by[s.station_name]=by[s.station_name]||[]).push(s.value)}
  for(const [st,v] of Object.entries(by))if(v.length>=16){const avg=v.reduce((a,b)=>a+b,0)/v.length;verdicts.push({st,p,avg,over:avg>STD[p].lim})}}
 const over=verdicts.filter(v=>v.over);
 const title=over.length?`${over.length} of ${verdicts.length} 24-hour averages are above India's limit right now.`
  :verdicts.length?`All ${verdicts.length} 24-hour averages are within India's limit.`
  :`Dirtiest reading now: ${STD[worst.pollutant].name} ${Math.round(worst.value)} at ${worst.station_name.split(',')[0]}.`;
 const tbl=`<table class="air"><thead><tr><th>Station</th><th>PM2.5</th><th>PM10</th></tr></thead><tbody>${stations.map(st=>{const g=p=>{const r=rows.find(x=>x.station_name===st&&x.pollutant===p);return r?`<span class="n ${r.value>STD[p].lim?'hi':''}" data-count="${Math.round(r.value)}">${Math.round(r.value)}</span><i class="bar${r.value>STD[p].lim?' hi':''}" data-w="${Math.min(1,r.value/STD[p].lim/2).toFixed(3)}"><b></b></i>`:'—'};return`<tr><td>${esc(st.split(',')[0])}</td><td>${g('pm25')}</td><td>${g('pm10')}</td></tr>`}).join('')}</tbody></table>
 <p class="note">Bars: the tick in the middle is India's 24-hour limit. Latest hourly readings, µg/m³, ${esc(fmtTime(worst.measured_at))} ${esc(fmtDate(worst.measured_at))}. India's 24-hour limits: PM2.5 ${STD.pm25.lim}, PM10 ${STD.pm10.lim}. ${verdicts.length?'':'One hour is not a 24-hour average, so no reading is judged yet; numbers above the limit are only highlighted.'}</p>`;
 return {id:'air-now',kind:'live',type:'air',kicker:'Air, measured now',title,html:tbl,label:'officially_reported',
  sources:[{name:`${[...new Set(rows.map(r=>r.operator).filter(Boolean))].join(', ')||'State pollution board'} stations via OpenAQ`,url:'https://explore.openaq.org/'}],topic:'air_pollution'}}

async function newsCards(skipUrls){
 let docs=[];
 try{docs=(await rpc('search_documents',{city:CITYN[city],lim:60,date_from:new Date(Date.now()-3*864e5).toISOString().slice(0,10)}))||[]}catch(e){return {cards:[],docs:[],waiting:0}}
 // the reel is for knowing the city, so leave crime and court stories to the news page
 // and skip stories that already have a researched card
 // a Hindi story shows the paper's own headline with the English translation under it;
 // Hindi stories still waiting for translation are counted, not shown
 const garbled=t=>/(\b\w+\b)(\W+\1\b){3,}/i.test(t||'');
 const english=d=>d.language==='en'||(d.title_en&&!garbled(d.title_en));
 const useful=docs.filter(d=>english(d)&&!(d.topics||[]).includes('crime_safety')&&!skipUrls.has(d.url));
 const rank=d=>((d.topics||[]).some(t=>follows.has(t))?2:0)+((d.topics||[]).length?1:0);
 const pick=useful.slice().sort((a,b)=>rank(b)-rank(a)||new Date(b.sort_date)-new Date(a.sort_date)).slice(0,6);
 const cards=pick.map(d=>{
  const tr=d.language!=='en'&&d.title_en;
  const when=d.published_at?fmtDate(d.published_at):`date not given, first seen ${fmtDate(d.source_seen_at)}`;
  return {id:'doc-'+d.id,kind:'live',type:'desk',kicker:`Local desk · ${d.publisher||''}`,
   title:d.title,lang:d.language,
   sub:tr?`<span class="orig">${esc(d.title_en.replace(/^[A-Za-z ]{3,20} News\s+/,''))}</span> <span class="mt">${String(d.title_en_method||'').startsWith('human:')?'Translated by LIVABLE':'Machine-translated'}</span>`:'',subLang:tr?'en':'',
   label:d.verification,sources:[{name:`${d.publisher||'Publisher'}, ${when}`,url:d.url}],
   topic:(d.topics||[])[0]||null}});
 const waiting=docs.filter(d=>!english(d)&&!skipUrls.has(d.url)).length;
 return {cards,docs,waiting}}

/* ---------- "since your last visit" ---------- */
function sinceBanner(docs){
 const key='livable-lastseen-'+city,last=store.get(key,null),el=$('#since');
 if(last){const n=docs.filter(d=>new Date(d.sort_date)>new Date(last)).length;
  el.textContent=n?`${n} new record${n>1?'s':''} for ${CITYN[city]} since you last looked, ${fmtTime(last)} ${fmtDate(last)}.`:`Nothing new for ${CITYN[city]} since you last looked, ${fmtTime(last)} ${fmtDate(last)}.`;
  el.hidden=false;setTimeout(()=>el.hidden=true,6000)}
 if(!sinceBanner.on){sinceBanner.on=1;const save=()=>store.set('livable-lastseen-'+city,new Date().toISOString());
  addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save()})}}

/* ---------- build ----------
   Researched cards show at once. Live cards (air, news) are slotted in when they arrive, without moving
   the card being read. Cards off screen are not rendered by the browser (content-visibility in reel.css). */
let buildSeq=0;
const mins=n=>Math.max(1,Math.round(n*20/60));
// the intro shows the city's photograph from sky.js PHOTO (credited on the card, as its licence requires), else the drawn sky
const PH=c=>typeof PHOTO!=='undefined'&&PHOTO[c]&&PHOTO_CREDIT[c].src?PHOTO[c]:'';
const introPic=()=>{const ph=PH(city),k=ph&&PHOTO_CREDIT[city];return ph?`<img class="sky" alt="" src="${esc(ph)}-${matchMedia('(max-aspect-ratio: 4/5)').matches?'tall':'1600'}.webp" decoding="async">`:'<canvas class="sky" aria-hidden="true"></canvas>'};
const introCredit=()=>{const k=PH(city)&&PHOTO_CREDIT[city];return k?`<p class="pcred">Photo: ${esc(k.what)}. ${esc(k.by)}, <a href="${esc(k.src)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, ${esc(k.lic)}.</p>`:''};
const introHtml=n=>`<section class="card c-intro" id="card-intro">${introPic()}<div class="ci">
  <p class="kick">Know your city · ${esc(CITYN[city])}</p>
  <h2 id="introN">${n==null?'Reading the public record…':`${n} cards. About ${mins(n)} minute${mins(n)>1?'s':''}.`}</h2>
  <p class="body">${HAND.some(c=>c.city===city&&c.kind==='record')?'Measured air, follow-ups on money and promises, and local stories':'Air from official stations when they report, and local stories'} from the city's papers, in English or with an English translation. Every card says where it came from and how sure we are.</p>
  ${city==='bhopal'?'':`<p class="status">Bhopal is full; ${esc(CITYN[city])} is in early Beta.</p>`}<p class="hint" aria-hidden="true">Swipe up ↑</p>${introCredit()}</div></section>`;
const endHtml=()=>`<section class="card c-end" id="card-end"><div class="ci">
  <p class="kick">You're caught up</p><h2>Come back tomorrow. We'll show you only what changed.</h2>
  <p class="body">Follow what matters to you and those cards come first.</p>
  <div class="chips">${Object.entries(TOPICS).filter(([t])=>t!=='crime_safety').map(([t,nm])=>`<button type="button" class="chip" data-follow="${t}" aria-pressed="${follows.has(t)}">${esc(nm)}</button>`).join('')}</div>
  <div class="acts"><button type="button" class="act" data-share="reel">Share LIVABLE</button><button type="button" class="act" data-install hidden>Add to home screen</button></div>
  <p class="note" id="waitNote" hidden></p>
  <p class="note">LIVABLE stores your follows and last visit on this phone only. No account, no tracking.</p></div></section>`;
// interleave: air, a follow-up, two desk stories, a follow-up, ...
function order(air,recs,desk,samples){const cards=[];if(air)cards.push(air);recs=recs.slice();desk=desk.slice();let i=0;
 while(recs.length||desk.length){if(recs.length)cards.push(recs.shift());cards.push(...desk.splice(0,2));if(++i>20)break}
 return cards.concat(samples)}
// put the cards in order, creating only the ones not on the page yet, and keep the card being read in place
function place(reel,cards){
 const here=[...reel.children].find(c=>{const r=c.getBoundingClientRect();return r.top>-r.height/2&&r.top<r.height/2});
 const end=reel.querySelector('#card-end'),tpl=document.createElement('template');
 for(const c of cards){let el=document.getElementById('card-'+c.id);if(!el){tpl.innerHTML=cardHtml(c);el=tpl.content.firstElementChild}reel.insertBefore(el,end)}
 if(here&&here.id!=='card-intro')here.scrollIntoView({block:'start'})}
async function build(){
 const my=++buildSeq,reel=$('#reel');
 $('.toaround').href=city==='bhopal'?'./':'nearme/'+city;
 document.querySelectorAll('.city button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.city===city));
 {const t=$('.city'),b=t.querySelector('[aria-pressed=true]');t.scrollLeft+=b.getBoundingClientRect().left-t.getBoundingClientRect().left-(t.clientWidth-b.offsetWidth)/2} // keep the chosen city in view on phones
 const hand=HAND.filter(c=>c.city===city||c.city==='*');
 const skip=new Set(hand.flatMap(c=>(c.sources||[]).map(x=>x.url)));
 const recs=hand.filter(c=>c.kind==='record').sort((a,b)=>(follows.has(b.topic)?1:0)-(follows.has(a.topic)?1:0));
 const samples=hand.filter(c=>c.kind==='sample');
 reel.innerHTML=introHtml(null)+endHtml();reel.scrollTop=0;
 place(reel,order(null,recs,[],samples));
 const loading=document.createElement('section');loading.className='card c-wait';loading.innerHTML='<div class="ci"><p class="kick">Loading</p><div class="skel"><i></i><i></i><i></i></div><p class="note">Fetching live air readings and local stories…</p></div>';
 reel.insertBefore(loading,reel.children[1]||null);
 setupProgress();updateInstallUi();
 const sky=reel.querySelector('.sky');
 if(sky&&sky.tagName==='IMG'){const lit=()=>sky.classList.add('lit');sky.complete?lit():sky.addEventListener('load',lit)}
 else if(sky&&typeof paintSky==='function')paintSky(sky,city,innerWidth<=720?560:900,undefined,()=>my===buildSeq).catch(()=>{});
 const [air,news]=await Promise.all([airCard(),newsCards(skip)]);
 if(my!==buildSeq)return; // the city changed while this was loading
 loading.remove();
 const cards=order(air,recs,news.cards,samples);
 place(reel,cards);
 $('#introN').textContent=!cards.length?'Nothing to show just now.':`${cards.length} cards. About ${Math.max(1,Math.round(cards.length*20/60))} minute${cards.length>3?'s':''}.`;
 if(!air&&!news.cards.length)reel.querySelector('#card-intro .body').insertAdjacentHTML('afterend',`<p class="status">Live data could not be loaded just now, ${cards.length?'so only researched cards are shown':'so there are no cards. Try again in a few minutes'}.</p>`);
 if(news.waiting){const w=$('#waitNote');w.textContent=`${news.waiting} more Hindi stor${news.waiting>1?'ies are':'y is'} waiting for an English translation and will appear once translated.`;w.hidden=false}
 sinceBanner(news.docs);
 setupProgress();updateInstallUi();
 const h=location.hash.slice(1);if(h&&!build.done){const t=document.getElementById(h);if(t)t.scrollIntoView()}build.done=1}

/* ---------- motion: cards build in as they arrive ---------- */
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el){
 const raw=el.dataset.count,dec=(raw.split('.')[1]||'').length,commas=raw.includes(','),to=parseFloat(raw.replace(/,/g,''));
 if(!isFinite(to)||still)return;
 const fmt=v=>commas?v.toLocaleString('en-IN',{minimumFractionDigits:dec,maximumFractionDigits:dec}):v.toFixed(dec);
 const t0=performance.now(),dur=900+Math.min(600,String(Math.round(to)).length*90);
 const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=fmt(to*e);if(k<1)requestAnimationFrame(step);else el.textContent=raw};
 requestAnimationFrame(step)}
function arrive(card){
 const ci=card.querySelector('.ci');if(ci)ci.classList.toggle('more',ci.scrollHeight>ci.clientHeight+4);
 if(card.classList.contains('in'))return;card.classList.add('in');
 card.querySelectorAll('[data-count]').forEach((el,i)=>setTimeout(()=>countUp(el),still?0:250+i*60));
 card.querySelectorAll('.bar[data-w]').forEach((b,i)=>setTimeout(()=>b.firstElementChild.style.width=(parseFloat(b.dataset.w)*100)+'%',still?0:300+i*70))}

/* ---------- progress, keys ---------- */
let io;
function setupProgress(){
 const cards=[...document.querySelectorAll('.card')],prog=$('#prog');
 prog.innerHTML=cards.map(()=>'<i></i>').join('');
 io&&io.disconnect();
 io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const k=cards.indexOf(e.target);arrive(e.target);cards.forEach(c=>c.classList.toggle('on',c===e.target));[...prog.children].forEach((x,j)=>{x.classList.toggle('on',j<=k);x.classList.toggle('cur',j===k)});
  if(e.target.id&&e.target.id!=='card-intro')history.replaceState(null,'',`?city=${city}#${e.target.id}`)}},{threshold:.6});
 cards.forEach(c=>io.observe(c))}
// the fade at the foot of a long card goes once the reader reaches the end of it
document.addEventListener('scroll',e=>{const ci=e.target;if(ci.classList&&ci.classList.contains('ci'))ci.classList.toggle('more',ci.scrollTop+ci.clientHeight<ci.scrollHeight-8)},true);
addEventListener('keydown',e=>{if(e.target.closest('input,textarea'))return;
 const r=$('#reel');if(['ArrowDown','j','PageDown',' '].includes(e.key)){e.preventDefault();r.scrollBy({top:r.clientHeight,behavior:'smooth'})}
 if(['ArrowUp','k','PageUp'].includes(e.key)){e.preventDefault();r.scrollBy({top:-r.clientHeight,behavior:'smooth'})}});

/* ---------- follow, share, city ---------- */
// a headline as written: a number still counting up on screen has its final value in data-count
const titleOf=(el,q='h2')=>{const h=el.querySelector(q).cloneNode(true);h.querySelectorAll('[data-count]').forEach(n=>{n.textContent=n.dataset.count});return h.textContent.trim()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)};
document.addEventListener('click',async e=>{
 const f=e.target.closest('[data-follow]');
 if(f){const t=f.dataset.follow;follows.has(t)?follows.delete(t):follows.add(t);store.set('livable-follows',[...follows]);
  document.querySelectorAll(`[data-follow="${t}"]`).forEach(b=>{b.setAttribute('aria-pressed',follows.has(t));if(b.classList.contains('fol'))b.textContent=`${follows.has(t)?'Following':'Follow'} ${TOPICS[t]}`});
  if(navigator.vibrate)navigator.vibrate(8);f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop');
  toast(follows.has(t)?`Following ${TOPICS[t]}. These cards will come first.`:`Stopped following ${TOPICS[t]}.`);return}
 const y=e.target.closest('[data-story]');
 if(y){const card=document.getElementById('card-'+y.dataset.story),txt=q=>{const x=card.querySelector(q);return x?x.textContent.replace(/\s+/g,' ').trim():''},url=`https://livable.today/reel?city=${city}#${card.id}`;
  y.disabled=true;
  try{if(await LIVABLE_CARD({kick:`${CITYN[city]} · ${txt('.kick')}`,title:titleOf(card),rows:[['English',txt('.sub .orig')&&`${txt('.sub .orig')} (${txt('.sub .mt')})`],...[...card.querySelectorAll('.facts div')].slice(0,3).map(d=>[d.querySelector('dt').textContent,titleOf(d,'dd')])].filter(r=>r[1]),
   label:`${txt('.lab')}. Source: ${[...card.querySelectorAll('.src li')].map(l=>l.textContent.trim()).join('; ')||'see the card'}. Made ${fmtDate(new Date())}.`,note:'Know your city, with sources:',url:'https://livable.today/reel',file:`livable-${city}`,text:`${titleOf(card)}\n${url}`})==='saved')toast('Picture saved to your downloads.')}
  catch(err){toast('Could not make the picture. Take a screenshot instead.')}
  y.disabled=false;return}
 const s=e.target.closest('[data-share]');
 if(s){const id=s.dataset.share,card=id==='reel'?null:document.getElementById('card-'+id);
  const url=new URL(location.href);url.search='?city='+city;url.hash=card?card.id:'';
  const title=card?card.querySelector('h2').textContent:`LIVABLE: know ${CITYN[city]}`;
  const text=card?`${title} (via LIVABLE, with sources)`:`Swipe through ${CITYN[city]}: measured air, follow-ups and local stories, every card sourced.`;
  try{if(navigator.share){await navigator.share({title,text,url:url.href});return}
   await navigator.clipboard.writeText(`${text}\n${url.href}`);toast('Link copied. Paste it in WhatsApp.')}catch(err){}
  return}
 const c=e.target.closest('[data-city]');
 if(c&&c.dataset.city!==city){city=c.dataset.city;store.set('livable-city',city);history.replaceState(null,'','?city='+city);build()}
 if(e.target.closest('[data-install],#installBtn'))doInstall()});

/* ---------- install (PWA) ---------- */
let deferred=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;updateInstallUi()});
addEventListener('appinstalled',()=>{deferred=null;updateInstallUi();toast('Installed. LIVABLE is on your home screen.')});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
function updateInstallUi(){const can=!standalone&&(deferred||isIOS);$('#installBtn').hidden=!can;document.querySelectorAll('[data-install]').forEach(b=>b.hidden=!can)}
async function doInstall(){if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;updateInstallUi()}else if(isIOS)toast('Tap Share, then "Add to Home Screen".')}
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

build();
})();
