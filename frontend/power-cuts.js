/* Planned power cuts in Bhopal: the newspapers' own headlines, sorted by the day of the cut. */
'use strict';
(()=>{
const MONTHS='january february march april may june july august september october november december'.split(' ');
const ist=v=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date(v)); // 2026-12-24
// The day the power goes, as YYYY-MM-DD, only when the headline says it: "December 24", or आज (today). '' for any other headline.
function cutDay(title,published){
 if(!/^bhopal power cut/i.test(title||'')||!published)return '';
 const pub=ist(published);
 if(/आज/.test(title))return pub;
 const m=/^bhopal power cut\D*?\b([a-z]+) (\d{1,2})\b/i.exec(title),mon=m?MONTHS.indexOf(m[1].toLowerCase()):-1;
 if(mon<0)return '';
 const y=+pub.slice(0,4)+(mon===0&&pub.slice(5,7)==='12'?1:0);
 return `${y}-${String(mon+1).padStart(2,'0')}-${m[2].padStart(2,'0')}`}
globalThis.cutDay=cutDay;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nice=d=>new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(d));
const at=v=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(new Date(v));
const item=r=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener" lang="${r.language==='hi'?'hi':'en'}">${esc(r.title)}</a><p class="ar-by">${esc(r.publisher)}, published ${at(r.published_at)}</p></li>`;
const list=rows=>`<ul class="ar-news">${rows.map(item).join('')}</ul>`;
// The lists as the page shows them. functions/bhopal/power-cuts.js writes them into the page before it is sent, so that a search engine and a phone without JavaScript see them too.
globalThis.cuts={
 query:now=>({q:'"power cut"',city:'Bhopal',date_from:ist(now-8*864e5),lim:50}),
 show(found,now){
  const rows=found.map(d=>({...d,day:cutDay(d.title,d.published_at)})).filter(d=>d.day&&/^https?:/i.test(d.url));
  const today=ist(now),next=ist(now+864e5),on=d=>rows.filter(r=>r.day===d),old=rows.filter(r=>r.day<today).sort((a,b)=>a.day<b.day?1:-1);
  return {today,any:on(today).length>0,html:`<h2 data-day="${today}">Today, ${nice(today)}</h2>${on(today).length?list(on(today)):'<p>LIVABLE has not found a list for today. That does not mean there are no cuts.</p>'}
   <h2>Tomorrow, ${nice(next)}</h2>${on(next).length?list(on(next)):'<p>No list yet. Newspapers usually print it in the evening.</p>'}
   ${old.length?`<details><summary>Last few days</summary>${list(old)}</details>`:''}`}}};
if(typeof document==='undefined'||!document.getElementById('cuts'))return; // Around loads this file only for cutDay()
const CFG=window.LIVABLE_CONFIG||{},box=document.getElementById('cuts');
if(box.querySelector(`[data-day="${ist(Date.now())}"]`))return; // already in the page; a copy saved on another day is read again
(async()=>{
 try{
  const u=new URL(CFG.readUrl+'/rest/v1/rpc/search_documents');
  for(const [k,v] of Object.entries(cuts.query(Date.now())))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{apikey:CFG.supabaseAnonKey},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(r.status);
  box.innerHTML=cuts.show(await r.json(),Date.now()).html;
 }catch(e){box.innerHTML='<p>Could not load the lists just now. If your power is off, call <a href="tel:1912">1912</a>.</p>'}
})();
})();
