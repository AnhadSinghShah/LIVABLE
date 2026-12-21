/* City memory page: renders hand-researched timelines from memory-data.js. No network requests. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const D=window.LIVABLE_MEMORY,box=document.getElementById('mem');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const lab=v=>`<span class="lab ${esc(v)}">${esc(LABELS[v]||v)}</span>`;
const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(Date.UTC(+m[1],m[2]-1,+m[3])):esc(v)};
const safe=u=>/^https:\/\//i.test(u||'')?u:'#';
const src=s=>`<li><a href="${esc(safe(s.url))}" rel="noopener" target="_blank">${esc(s.name)}</a>, published ${day(s.published)}, checked ${day(s.checked)}</li>`;
if(!D||!D.timelines||!D.timelines.length){box.innerHTML='<p class="state">No timeline has been researched yet.</p>';return}
const id=(location.hash.slice(1)||'').split('/')[0];
const T=D.timelines.find(t=>t.id===id)||D.timelines[0];
const byId=Object.fromEntries(T.entries.map(e=>[e.id,e]));
const refs=r=>(r||[]).filter(x=>byId[x]).map(x=>`<a href="#e-${esc(x)}">${esc(byId[x].when)}</a>`).join(', ');
document.getElementById('memTitle').textContent=T.title;
document.title=`${T.title} · City memory · LIVABLE`;
// A span ("1995/2025") sorts by its end; a month without a day sorts at the month's end.
const key=e=>{const k=String(e.event_date).split('/').pop();return k.length===7?k+'-99':k},entries=[...T.entries].sort((a,b)=>key(a).localeCompare(key(b)));
const ago=Math.floor((Date.now()+198e5)/864e5)-Date.parse(D.checked)/864e5; // calendar days in India
box.innerHTML=`
 <p class="lede">${esc(T.lede)}</p>
 <p class="small mem-scope">${esc(T.scope)} Each entry shows when it happened and, separately, when it was reported. Most rest on one newspaper report, so they are labelled Unconfirmed: read them as “reported by”, not as fact. See <a href="methodology.html">how labels work</a>.</p>
 <h2>Timeline</h2>
 <ol class="mem-tl">${entries.map(e=>`
  <li class="mem-e" id="e-${esc(e.id)}">
   <p class="mem-when"><strong>${esc(e.when)}</strong> <span class="small">· reported ${day(e.report_date)}</span> ${lab(e.label)}${e.estimate?' <span class="lab none" title="Worked out from satellite pictures, not measured on the ground">Estimate</span>':''}</p>
   <h3>${esc(e.title)}</h3>
   <p>${esc(e.body)}</p>
   <details><summary>Sources (${e.sources.length})</summary><ul class="small">${e.sources.map(src).join('')}</ul></details>
  </li>`).join('')}
 </ol>
 <h2>Still unresolved</h2>
 <p class="small">Last checked by LIVABLE on ${day(D.checked)}, ${ago===0?'today':ago===1?'yesterday':`${ago} days ago`}.</p>
 <ul class="mem-open">${(T.open||[]).map(o=>`<li><p><strong>${esc(o.title)}</strong> ${lab(o.label)}</p><p>${esc(o.body)} <span class="small">See ${refs(o.refs)}.</span></p></li>`).join('')}</ul>
 <h2>Questions you can ask</h2>
 <p>${esc(T.how_to_ask)}</p>
 <ul class="small">${(T.how_to_ask_sources||[]).map(src).join('')}</ul>
 <ol class="mem-q">${(T.questions||[]).map(q=>`<li><p class="small">To: ${esc(q.to)}</p><p>${esc(q.ask)}</p><p class="small">Background: ${refs(q.refs)}${q.care?` · ${esc(q.care)}`:''}</p></li>`).join('')}</ol>
 <p class="small">These are drafts, not claims. If you file one and get an answer, LIVABLE would like to add it to this record; see <a href="corrections.html">Corrections</a> for how to reach us.</p>`;
})();
