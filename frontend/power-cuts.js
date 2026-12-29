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
const nice=(d,hi)=>new Intl.DateTimeFormat(hi?'hi-IN':'en-IN',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(d));
const at=(v,hi)=>new Intl.DateTimeFormat(hi?'hi-IN':'en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(new Date(v));
const item=(r,hi)=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener" lang="${r.language==='hi'?'hi':'en'}">${esc(r.title)}</a><p class="ar-by">${esc(r.publisher)}, ${hi?'छपी':'published'} ${at(r.published_at,hi)}</p></li>`;
const list=(rows,hi)=>`<ul class="ar-news">${rows.map(r=>item(r,hi)).join('')}</ul>`;
// The lists as the page shows them. functions/bhopal/power-cuts.js writes them into the page before it is sent, so that a search engine and a phone without JavaScript see them too.
globalThis.cuts={
 query:now=>({q:'"power cut"',city:'Bhopal',date_from:ist(now-8*864e5),lim:50}),
 show(found,now,hi){
  const L=(en,h)=>hi?h:en,rows=found.map(d=>({...d,day:cutDay(d.title,d.published_at)})).filter(d=>d.day&&/^https?:/i.test(d.url));
  const today=ist(now),next=ist(now+864e5),on=d=>rows.filter(r=>r.day===d),old=rows.filter(r=>r.day<today).sort((a,b)=>a.day<b.day?1:-1);
  return {today,any:on(today).length>0,html:`<h2 data-day="${today}">${L('Today','आज')}, ${nice(today,hi)}</h2>${on(today).length?list(on(today),hi):`<p>${L('LIVABLE has not found a list for today. That does not mean there are no cuts.','LIVABLE को आज की कोई सूची नहीं मिली। इसका मतलब यह नहीं कि कटौती नहीं होगी।')}</p>`}
   <h2>${L('Tomorrow','कल')}, ${nice(next,hi)}</h2>${on(next).length?list(on(next),hi):`<p>${L('No list yet. Newspapers usually print it in the evening.','अभी सूची नहीं आई। अखबार इसे आम तौर पर शाम को छापते हैं।')}</p>`}
   ${old.length?`<details><summary>${L('Last few days','पिछले कुछ दिन')}</summary>${list(old,hi)}</details>`:''}`}}};
if(typeof document==='undefined'||!document.getElementById('cuts'))return; // Around loads this file only for cutDay()
const CFG=window.LIVABLE_CONFIG||{},box=document.getElementById('cuts'),HI=document.documentElement.lang==='hi';
if(box.querySelector(`[data-day="${ist(Date.now())}"]`))return; // already in the page; a copy saved on another day is read again
(async()=>{
 try{
  const u=new URL(CFG.readUrl+'/rest/v1/rpc/search_documents');
  for(const [k,v] of Object.entries(cuts.query(Date.now())))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{apikey:CFG.supabaseAnonKey},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(r.status);
  box.innerHTML=cuts.show(await r.json(),Date.now(),HI).html;
 }catch(e){box.innerHTML=HI?'<p>सूची अभी नहीं खुल पाई। बिजली बंद है तो <a href="tel:1912">1912</a> पर कॉल करें।</p>':'<p>Could not load the lists just now. If your power is off, call <a href="tel:1912">1912</a>.</p>'}
})();
})();
