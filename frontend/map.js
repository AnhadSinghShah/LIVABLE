/* City map: which wards the week's headlines name, and the official air stations at their published positions.
   A headline goes on the map only when it names Bhopal and a place in map-data.js. The shading says "a headline
   names this place", never "it happened at this spot". Nothing here estimates a position. */
'use strict';
(root=>{
const M=root.LIVABLE_MAP;
const LB='(?<![a-z0-9\\u0900-\\u097f])',RB='(?![a-z0-9\\u0900-\\u097f])'; // whole words only, English and Hindi
const rx=ws=>new RegExp(LB+'(?:'+ws.map(w=>w.replace(/[-.]/g,'\\$&')).join('|')+')'+RB,'i');
const NUKTA=s=>String(s||'').normalize('NFD').replace(/\u093c/g,''); // ड़ is typed two ways, or without its dot
const P=(M?M.places:[]).map(p=>({...p,re:rx(p.words.map(NUKTA)),not:p.not&&new RegExp(p.not.map(NUKTA).join('|'),'gi')}));
const placesIn=t=>P.filter(p=>p.re.test(p.not?NUKTA(t).replace(p.not,' '):NUKTA(t)));
root.LIVABLE_MAPPER={placesIn};
const A=root.LIVABLE_APP;if(!A||!M)return; // tests load only the reader above

const $=s=>document.querySelector(s),box=$('#mapBody'),esc=A.esc,DAYS=30;
const [x0,y0,x1,y1]=M.bounds;
const xy=(lon,lat)=>[((lon-x0)/(x1-x0)*M.w).toFixed(1),((y1-lat)/(y1-y0)*M.h).toFixed(1)];
const wardOf=n=>M.wards.find(w=>w.n===n);
let seq=0,near=false,drawn='';
let hits=[];

const services=()=>{const N=root.LIVABLE_NEARME,c=N&&N.cities[M.city];
 return c?c.services.map(s=>({s,p:placesIn(`${s.name}. ${s.address}`)[0]})).filter(x=>x.p):[]};

async function load(){
 const c=A.city();if(!near||drawn===c)return;drawn=c;const my=++seq;
 if(c!==M.city){box.innerHTML=`<p class="state">The map covers Bhopal so far. ${esc(A.cityName(c))} is not mapped yet.</p>`;return}
 box.innerHTML='<p class="state ld">Loading the map…</p>';
 const q=M.places.flatMap(p=>p.words).map(w=>`"${w}"`).join(' or ');
 const [news,air]=await Promise.allSettled([
  A.rpc('search_documents',{q,city:A.cityName(c),date_from:new Date(Date.now()-DAYS*864e5).toISOString().slice(0,10),lim:100}),
  A.rpc('latest_air_quality',{city:A.cityName(c)})]);
 if(my!==seq)return;
 const rows=news.status==='fulfilled'?news.value||[]:[];
 const by=new Map();
 for(const d of rows){if(!A.namesCity(d))continue;for(const p of placesIn(d.title)){if(!by.has(p.id))by.set(p.id,{p,docs:[]});by.get(p.id).docs.push(d)}}
 hits=[...by.values()].sort((a,b)=>b.docs.length-a.docs.length||a.p.name.localeCompare(b.p.name));
 const stations=(air.status==='fulfilled'?air.value||[]:[]).filter(r=>r.pollutant==='pm25'&&r.is_measured!==false&&r.value!=null&&r.latitude&&r.longitude&&Date.now()-new Date(r.measured_at)<864e5);
 draw(stations,news.status==='rejected'?news.reason:null,(rows[0]?.total_count||0)>rows.length)}

function draw(stations,err,capped){
 const n=new Set(hits.flatMap(h=>h.docs.map(d=>d.id))).size,svc=services();
 const lvl=w=>{const h=hits.find(x=>x.p.ward===w.n);return h?Math.min(3,h.docs.length):0};
 box.innerHTML=`<div class="mapg">
  <figure class="pn dkp mapf">
   <svg class="mapv" viewBox="-6 -6 ${M.w+12} ${M.h+12}" role="img" aria-label="Map of Bhopal's 85 municipal wards. ${hits.length} are shaded because a headline names a place there. The same places are listed as buttons after the map.">
    <g>${M.wards.map(w=>`<path class="wd l${lvl(w)}" data-ward="${w.n}" d="${w.d}"><title>Ward ${w.n}, ${esc(w.name)}</title></path>`).join('')}</g>
    <g>${stations.map(s=>{const [x,y]=xy(s.longitude,s.latitude);return `<g class="stn"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y-22}">${Math.round(s.value)}</text><title>${esc(A.stn(s.station_name))}: PM2.5 ${Math.round(s.value)} µg/m³, ${esc(A.fmtWhen(s.measured_at))}</title></g>`}).join('')}</g>
   </svg>
   <ul class="mapk small"><li><i class="k1"></i>1 headline</li><li><i class="k2"></i>2</li><li><i class="k3"></i>3 or more</li>${stations.length?'<li><i class="ks"></i>Air station, latest fine dust in µg/m³</li>':''}</ul>
   <p class="small" id="mapWard" aria-live="polite">Tap a ward to see its name.</p>
  </figure>
  <div class="mapl">
   ${err?`<p class="state">${esc(A.failText(err,'News stories'))}</p>`:hits.length?`<p><b>${n}${capped?'+':''}</b> ${n===1?'headline':'headlines'} in the last ${DAYS} days ${n===1?'names':'name'} a place on this map.</p>
   <div class="chips" role="group" aria-label="Places named in headlines">${hits.map(h=>`<button type="button" class="chip" data-place="${esc(h.p.id)}">${esc(h.p.name)} <b>${h.docs.length}</b></button>`).join('')}</div>
   <div id="mapStories" aria-live="polite"></div>`:`<p class="state">No headline in the last ${DAYS} days names a place on this map.</p>`}
   ${svc.length?`<h3 class="maph">Public services in a mapped area</h3><ul class="mapsv">${svc.map(({s,p})=>`<li>${esc(s.name)}<span class="small">${esc(p.name)}, ward ${p.ward} · <a href="${esc(s.src.url)}" target="_blank" rel="noopener noreferrer">Source</a></span></li>`).join('')}</ul>`:''}
  </div></div>
  <p class="small mapn">Shading means a headline names that area, not that it happened at that spot. Most stories name no area, or one this map cannot place yet, such as MP Nagar or Habibganj. Those stay in the feed below. Ward shapes are approximate and older than today’s zones. Shapes: <a href="https://github.com/datameet/Municipal_Spatial_Data/tree/master/Bhopal" target="_blank" rel="noopener noreferrer">DataMeet India community</a>, from a Bhopal Municipal Corporation map, <a href="https://creativecommons.org/licenses/by-sa/2.5/in/" target="_blank" rel="noopener noreferrer">CC BY-SA 2.5 India</a>, simplified by LIVABLE.</p>`;
 if(hits.length)pick(hits[0].p.id)}

function pick(id){
 const h=hits.find(x=>x.p.id===id);if(!h)return;
 for(const b of box.querySelectorAll('[data-place]'))b.setAttribute('aria-pressed',b.dataset.place===id);
 mark(h.p.ward);
 const st=$('#mapStories');
 st.innerHTML=`${h.p.note?`<p class="small">${esc(h.p.note)}</p>`:''}<ol class="list">${h.docs.slice(0,3).map(d=>A.item(d,'')).join('')}</ol>${h.docs.length>3?`<button type="button" class="linkb" data-mapsearch="${esc(h.p.words[0])}">Search all stories about ${esc(h.p.name)}</button>`:''}`;
 A.enrich(st)}
function mark(n){const w=wardOf(n);
 for(const p of box.querySelectorAll('.wd'))p.classList.toggle('on',+p.dataset.ward===n);
 const h=hits.find(x=>x.p.ward===n);
 $('#mapWard').innerHTML=`Ward ${n}, <span lang="hi">${esc(w.name)}</span>${h?'':': no headline names it'}`}

box.addEventListener('click',e=>{
 const b=e.target.closest('[data-place]');if(b){pick(b.dataset.place);return}
 const s=e.target.closest('[data-mapsearch]');if(s){A.startSearch(s.dataset.mapsearch);$('#news').scrollIntoView();return}
 const w=e.target.closest('[data-ward]');if(!w)return;
 const h=hits.find(x=>x.p.ward===+w.dataset.ward);h?pick(h.p.id):mark(+w.dataset.ward)});
document.addEventListener('livable:city',load);
// the map asks the database only when someone scrolls near it
const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();near=true;load()}},{rootMargin:'400px 0px'});
io.observe($('#map'));
})(globalThis);
