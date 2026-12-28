/* LIVABLE: "<City> in numbers". Big counts at the top of the page, each traceable to its source.
   Figures come only from frontend/city-numbers.js (researched by hand, every number with a source URL,
   period and publication date) and from LIVABLE's own database (live counts of news headlines).
   Nothing is estimated. A missing figure says "No public figure found". */
'use strict';
(()=>{
const D=window.LIVABLE_CITY_NUMBERS;if(!D)return;
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const nf=new Intl.NumberFormat('en-IN');
const num=v=>v==null?'':typeof v==='number'?nf.format(v):String(v); // a range such as '51–53' is shown exactly as the source prints it
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>LABELS[v]?`<span class="lab ${v}">${LABELS[v]}</span>`:'';
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDay=v=>{if(!v)return'';const [y,m,d]=v.split('-');return d?`${+d} ${MON[m-1]} ${y}`:m?`${MON[m-1]} ${y}`:y};
const ROWS={ // the same rows, in the same order, for every crime figure
 fir:{name:'Registered by police (FIRs)',empty:'No public figure found for this city.'},
 official:{name:'Other official statements',empty:'None found.'},
 press:{name:'Figures printed by newspapers',empty:'None found yet.'},
 satellite:{name:'Measured from satellite (modelled)',empty:'No satellite figure.'},
 audit:{name:'Found by government auditors (CAG)',empty:'No government audit figure found for this city.'},
 news:{name:'Stories LIVABLE collected',empty:''},
 alleged:{name:'Alleged or unconfirmed',empty:'No public count exists. Many crimes are never reported to police, and nobody publishes a count of them. LIVABLE does not estimate one.'}
};
let city=null,open=null,newsCache={};

/* ---------- live news headline counts (LIVABLE's own collection) ---------- */
async function newsCount(metric,c){
 const m=D.metrics.find(x=>x.id===metric);if(!m||!m.newsQuery||!CFG.supabaseUrl)return null;
 const key=metric+'|'+c;if(key in newsCache)return newsCache[key];
 const u=new URL(`${CFG.supabaseUrl.replace(/\/$/,'')}/rest/v1/rpc/search_documents`);
 u.searchParams.set('q',m.newsQuery);u.searchParams.set('city',D.cities[c].name);u.searchParams.set('lim','1');
 try{const r=await fetch(u,{headers:Object.assign({apikey:CFG.supabaseAnonKey,Accept:'application/json'},/^eyJ/.test(CFG.supabaseAnonKey)?{Authorization:'Bearer '+CFG.supabaseAnonKey}:{})});
  if(!r.ok)throw 0;const rows=await r.json();return newsCache[key]=rows[0]?.total_count??0}
 catch(e){return null}}

/* ---------- tiles ---------- */
const boxId=m=>m.group==='water'?'ndetail-w':'ndetail'; // water tiles open their details under the water row
function headline(entry){ // the figure shown big on a tile: the first registered (or measured) figure
 return (entry?.rows||[]).find(r=>r.value!=null&&r.headline!==false)||null}
function tile(m,entry){
 const h=headline(entry);
 const big=h?`<span class="nbig" data-len="${Math.min(num(h.value).length,9)}">${esc(num(h.value))}</span>`:`<span class="nbig none">No public figure</span>`;
 const sub=h?`${esc(h.unitShort||m.unit)} · ${esc(h.periodShort||h.period)}${h.kind==='press'?' · newspaper figure':''}`:esc(entry?.why||'Not found for this city yet');
 return `<button type="button" class="ntile${m.tone==='good'?' good':''}" data-metric="${m.id}" aria-expanded="${open===m.id}" aria-controls="${boxId(m)}">
  <span class="nname">${esc(m.name)}</span>${big}<span class="nsub">${sub}</span>
  <span class="nfoot">${h?lab(h.label):''}<span class="nmore">${open===m.id?'Close':'Where this comes from'}</span></span></button>`}

/* ---------- detail ---------- */
function srcLine(id){const s=D.sources[id];if(!s)return'';const u=safeUrl(s.url);
 return `<li>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`:esc(s.name)}<span class="small"> · published ${esc(fmtDay(s.published))||'date not given'} · checked by LIVABLE ${esc(fmtDay(s.checked))}</span>${s.note?`<br><span class="small">${esc(s.note)}</span>`:''}</li>`}
function rowHtml(kind,list,m,c){
 const R=ROWS[kind]||{name:kind,empty:''};
 if(kind==='news'){
  return `<div class="nrow"><div class="nk">${esc(R.name)}</div><div class="nv" data-news="${m.id}">${m.newsQuery?'<span class="small">Counting…</span>':`<span class="small">${esc(m.newsNote||'Not counted for this figure.')}</span>`}</div></div>`}
 const items=(list||[]).filter(r=>r.kind===kind);
 if(!items.length)return `<div class="nrow"><div class="nk">${esc(m.rowNames?.[kind]||R.name)}</div><div class="nv"><span class="small">${esc(m.rowEmpty?.[kind]||R.empty)}</span></div></div>`;
 return `<div class="nrow"><div class="nk">${esc(items[0].kindName||m.rowNames?.[kind]||R.name)}</div><div class="nv">${items.map(r=>`<p>${r.value!=null?`<b>${esc(num(r.value))}</b> ${esc(r.unit||m.unit)}`:`<b>—</b>`} <span class="small">${esc(r.period)}</span> ${lab(r.label)}${r.note?`<br><span class="small">${esc(r.note)}</span>`:''}</p>`).join('')}</div></div>`}
function bars(points,fmtX,aria,hi){ // simple labelled bar chart, one bar per period; hi = index to highlight (default: the latest)
 const max=Math.max(...points.map(p=>p[1]),1),h=hi??points.length-1,dense=points.length>12;
 return `<div class="nbars${dense?' dense':''}" role="img" aria-label="${esc(aria)}: ${esc(points.map(p=>fmtX(p[0])+' '+num(p[1])).join(', '))}">${points.map((p,i)=>`<div class="nb${i===h?' hi':''}" title="${esc(fmtX(p[0]))}: ${esc(num(p[1]))}"><span class="nbv">${esc(num(p[1]))}</span><span class="nbb" data-h="${(p[1]/max*100).toFixed(1)}"></span><span class="nbx">${esc(fmtX(p[0]))}</span></div>`).join('')}</div>`}
const dayLabel=x=>{const [,m,d]=x.split('-');return `${+d} ${MON[m-1]}`};
const monthLabel=x=>{const [y,m]=x.split('-');return MON[m-1]+(m==='01'?` ’${y.slice(2)}`:'')};
function compare(m,c){ // same figure, same year, same source (NCRB), every city that has it
 const yr=D.compareYear,pts=[];
 for(const [k,ci] of Object.entries(D.cities)){const e=ci.metrics?.[m.id];const r=(e?.rows||[]).find(x=>x.src==='ncrb24'&&x.kind==='fir');if(r)pts.push([ci.name,r.value,k,e.rate?.[yr]])}
 if(pts.length<2)return'';
 const hi=pts.findIndex(p=>p[2]===c),useRate=pts.every(p=>p[3]!=null);
 return `<div class="nchart"><h4>Compare cities, ${yr}${useRate?', per 1 lakh people':''}</h4>${bars(pts.map(p=>[p[0],useRate?p[3]:p[1]]),x=>x,`${m.name} in ${yr} by city${useRate?', per lakh people':''}`,hi<0?-1:hi)}
  <p class="small">${useRate?`Cases per 1 lakh people, because the cities differ in size. Cases: ${pts.map(p=>`${esc(p[0])} ${esc(num(p[1]))}`).join(' · ')}. NCRB uses 2011 census population.`:`Cases. NCRB gives no rate for this, and the cities differ in size, so a bigger number does not by itself mean a less safe city.`} Only cities in NCRB's city tables are shown.</p></div>`}
async function detail(m,c){
 const box=$('#'+boxId(m)),e=D.cities[c].metrics?.[m.id]||{};
 const kinds=m.rows||['fir','official','press','news','alleged'];
 const y=e.yearly,mo=e.monthly;
 let charts='';
 if(y&&y.points.length>1)charts+=`<div class="nchart"><h4>Year by year</h4>${bars(y.points,x=>x,`${m.name} per year`)}<p class="small">${esc(y.note||'')}</p></div>`;
 if(mo&&mo.points.length>1)charts+=`<div class="nchart"><h4>Month by month</h4>${bars(mo.points,monthLabel,`${m.name} per month`)}<p class="small">${esc(mo.note||'')}</p></div>`;
 else if(e.monthlyWhy||m.group!=='water')charts+=`<div class="nchart"><h4>Month by month</h4><p class="small">${esc(e.monthlyWhy||'No monthly figures are published for this city that LIVABLE has found.')}</p></div>`;
 for(const ch of e.charts||[])if(ch.points.length>1)charts+=`<div class="nchart"><h4>${esc(ch.title)}</h4>${bars(ch.points,ch.x==='day'?dayLabel:x=>x,`${m.name}: ${ch.title}`,ch.hi)}<p class="small">${esc(ch.note||'')}</p></div>`;
 if(m.group==='water'&&!charts)charts=`<div class="nchart"><p class="small">${esc(e.chartWhy||'Not enough dated figures for a chart yet.')}</p></div>`;
 charts+=compare(m,c);
 const ids=[...new Set([...(e.rows||[]).map(r=>r.src),y?.src,mo?.src,...(e.charts||[]).map(ch=>ch.src)].filter(Boolean))];
 box.innerHTML=`<div class="ndh"><h3 tabindex="-1">${esc(m.name)} in ${esc(D.cities[c].name)}</h3><button type="button" class="btn sm" data-nclose>Close</button></div>
  ${m.explain?`<p class="nexp">${esc(m.explain)}</p>`:''}
  <div class="nrows">${kinds.map(k=>rowHtml(k,e.rows,m,c)).join('')}</div>
  <div class="ncharts">${charts}</div>
  ${ids.length?`<h4>Sources</h4><ul class="nsrc">${ids.slice(0,2).map(srcLine).join('')}</ul>${ids.length>2?`<details class="nsrcmore"><summary>Show ${ids.length-2} more ${ids.length===3?"source":"sources"}</summary><ul class="nsrc">${ids.slice(2).map(srcLine).join('')}</ul></details>`:''}`:''}
  ${m.care?`<p class="small ncare">${esc(m.care)}</p>`:''}`;
 // Heights are set here (the page's security policy blocks inline styles), one frame after the bars exist, so CSS can grow them from zero.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const b of box.querySelectorAll('.nbb'))b.style.height=b.dataset.h+'%'}));
 box.classList.remove('hide');
 box.querySelector('h3').focus({preventScroll:true}); // new content: a screen reader starts at its heading
 const nv=box.querySelector('[data-news]');
 if(nv&&m.newsQuery){const n=await newsCount(m.id,c);if(open!==m.id||city!==c)return;
  nv.innerHTML=n==null?'<span class="small">Could not count news stories just now.</span>'
   :`<p><b>${esc(num(n))}</b> ${n===1?'story':'stories'} <span class="small">with a headline that mentions ${esc(m.newsWords)} and ${esc(D.cities[c].name)}, collected by LIVABLE since ${esc(fmtDay(D.newsSince))}</span></p><p class="small">${m.newsCaveat?esc(m.newsCaveat):m.id==='trees'?'This counts stories, not trees. One felling can be in many stories, and most are never in the news.':'This counts stories, not crimes. One case can be in many stories, and many cases are never in the news.'}${m.newsNote?' '+esc(m.newsNote):''}</p>`}}

/* ---------- good news ---------- */
function good(c){const g=D.cities[c].good||[];
 if(!g.length)return `<p class="small">No checked good-news figures for ${esc(D.cities[c].name)} yet.</p>`;
 return `<ul class="ngood">${g.map(x=>{const s=D.sources[x.src],u=safeUrl(s?.url);return `<li><b>${esc(x.title)}</b><span>${esc(x.body)}</span><span class="small">${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`:esc(s?.name||'')}${s?.published?`, ${esc(fmtDay(s.published))}`:''} ${lab(x.label)}</span></li>`}).join('')}</ul>`}

/* ---------- render ---------- */
function render(c,dir){
 city=c;open=null;newsCache={};
 const C=D.cities[c],body=$('#nbody');if(!C||!body)return;
 body.classList.remove('in-l','in-r');void body.offsetWidth;if(dir)body.classList.add(dir>0?'in-r':'in-l');
 const main=D.metrics.filter(m=>m.group!=='water'),water=D.metrics.filter(m=>m.group==='water');
 body.innerHTML=`${C.note?`<p class="small">About these figures ${window.LIVABLE_INFO('cn','About these figures',esc(C.note))}</p>`:''}<div class="ngrid">${main.map(m=>tile(m,C.metrics?.[m.id])).join('')}</div>
  <div class="ndetail pn hide" id="ndetail"></div>
  ${water.length?`<h3 class="ngh">Water in ${esc(C.name)} ${window.LIVABLE_INFO('wn','Water in '+esc(C.name),esc(D.waterNote||''))}</h3>
  <div class="ngrid nwater">${water.map(m=>tile(m,C.metrics?.[m.id])).join('')}</div>
  <div class="ndetail pn hide" id="ndetail-w"></div>`:''}
  <h3 class="ngh">Good to know</h3>${good(c)}`;
 $('#nCheck').textContent=fmtDay(D.checked)}
function toggle(id){
 open=open===id?null:id;
 for(const t of document.querySelectorAll('.ntile')){const on=t.dataset.metric===open;t.setAttribute('aria-expanded',on);t.querySelector('.nmore').textContent=on?'Close':'Where this comes from'}
 for(const b of document.querySelectorAll('.ndetail'))b.classList.add('hide');
 if(!open)return;
 const m=D.metrics.find(x=>x.id===open),box=$('#'+boxId(m));
 detail(m,city);
 requestAnimationFrame(()=>box.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}))}
document.addEventListener('click',e=>{const t=e.target.closest('.ntile');if(t){toggle(t.dataset.metric);return}if(e.target.closest('[data-nclose]'))toggle(open)});
document.addEventListener('livable:city',e=>render(e.detail.city,e.detail.dir));

/* ---------- swipe the numbers sideways to change city ---------- */
const sec=$('#numbers');let sx=0,sy=0,st=0;
sec.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now()},{passive:true});
sec.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
 if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6&&Date.now()-st<700)document.dispatchEvent(new CustomEvent('livable:step',{detail:{dir:dx<0?1:-1}}))},{passive:true});
window.LIVABLE_NUMBERS={render};
if(window.LIVABLE_APP)render(LIVABLE_APP.city()); // this file arrives after app.js has chosen the city
})();
