/* All 85 councillors: what is open in each ward, from LIVABLE's own complaints (docs/complaints.md). Adds nothing until the form is open. */
'use strict';
(async()=>{
const X=window.LIVABLE_CIVIC;if(!X||!X.open)return;X.hi=false; // this page is in English
const m=X.today().slice(0,7);let r,c;
try{[r,c]=await Promise.all([X.list({city:'eq.bhopal',scope:'eq.ward',month:`eq.${m}-01`},'public_receipts'),X.list({city:'eq.bhopal',ward:'gte.1',status:X.OPEN,order:'days.desc',limit:500})])}catch(e){return}
const by=new Map(r.map(x=>[x.scope_id,x.counts]));for(const k of c)if(k.ward&&!by.has(String(k.ward)))by.set(String(k.ward),null);
for(const [w,n] of by){const row=document.getElementById('ward-'+w),mine=c.filter(k=>k.ward===+w);if(!row||!(n||mine.length))continue;
 const d=document.createElement('details');d.className='cv-ward';d.innerHTML=`<summary>${n?`${n.open} open, ${n.fixed} fixed this month`:'Problems reported on Fix It'}</summary>${mine.length?`<ul>${mine.slice(0,10).map(k=>`<li><a href="/track/${X.esc(k.code)}">${X.need(k.need)}</a>, ${X.place(k)}: ${X.daysText(k.days)}${k.metoo?`, ${k.metoo} others reported it too`:''}. ${X.waits(k)}.</li>`).join('')}</ul>`:''}<p>${n?`${n.median==null?'No fix confirmed this month.':`Median days to fix: ${n.median}.`} Closed by department, not confirmed: ${n.closed}. No update: ${n.no_update}. ${X.marked(n)}`:`Figures for this ward: ${X.few().toLowerCase()}.`} <a href="/report/bhopal/${m}">Full report</a></p>`;
 row.cells[0].append(d)}
const p=document.createElement('div');p.innerHTML=`Counts under a ward name are complaints made on LIVABLE’s Fix It, counted ${X.day((r[0]||{}).made_on||X.today())}. A ward without one has had no complaint here, which does not mean it has no problem. A councillor does not run the department that fixes it.`;p.insertAdjacentHTML('beforeend',X.note());document.querySelector('.mt-table').before(p);
if(/^#ward-/.test(location.hash)){const e=document.getElementById(location.hash.slice(1));if(e)e.scrollIntoView()}
})();
