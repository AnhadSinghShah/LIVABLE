/* Near Me on the home page: one official contact per category for the chosen city, from nearme-data.js.
   Same entries, labels, sources and dates as nearme.html; nothing is added or ranked here. */
'use strict';
(()=>{
const D=window.LIVABLE_NEARME,box=document.getElementById('nmHome');if(!D||!box)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';
const tel=p=>(p.tel||p.n).replace(/[^\d+]/g,'');
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
function render(city){const C=D.cities[city];
 document.getElementById('nmGo').href=D.cities[city]?`nearme/${encodeURIComponent(city)}`:'nearme.html';
 if(!C){box.innerHTML='<li class="small">LIVABLE has not collected public services for this city yet.</li>';return}
 // the city's own entry first (its district helplines), then 112; first entry with a number in each category
 const all=[...C.services,...D.national];
 const rows=D.cats.map(c=>[c,all.find(s=>s.cat===c.id&&s.phones.length)]).filter(([,s])=>s);
 box.innerHTML=rows.map(([c,s])=>{const p=s.phones[0],u=safe(s.src.url);
  return `<li><span class="nmh-k">${esc(c.name)}</span><span class="nmh-n">${esc(s.name)}</span><a class="nmh-t" href="tel:${esc(tel(p))}" aria-label="Call ${esc(s.name)}, ${esc(p.n)}">${esc(p.n)}</a><span class="small nmh-s"><span class="lab ${esc(s.label)}">${esc(LABELS[s.label]||s.label)}</span> ${u?`<a href="${esc(u)}" target="_blank" rel="noopener">Source</a>`:''} · checked ${day(s.checked)}</span></li>`}).join('')
  ||'<li class="small">No official contact with a number collected for this city yet.</li>'}
let cur='';
document.addEventListener('livable:city',e=>{cur=e.detail.city;render(cur)});
// the search box opens the city's Near Me page with the words already typed
const f=document.getElementById('nmHomeF');
if(f)f.addEventListener('submit',e=>{e.preventDefault();const v=document.getElementById('nmHomeQ').value.trim();
 location.href=(D.cities[cur]?`nearme/${encodeURIComponent(cur)}`:'nearme.html')+(v?`?q=${encodeURIComponent(v)}`:'')});
})();
