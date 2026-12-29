/* What is open in each ward, from LIVABLE's own complaints (docs/complaints.md): on the list of all 85 councillors, and on one ward's or PIN code's page. Adds nothing until the form is open. */
'use strict';
(async()=>{
const X=window.LIVABLE_CIVIC;if(!X||!X.open)return;X.hi=document.documentElement.lang==='hi';const L=(en,h)=>X.hi?h:en; // the page's language, whatever was chosen before
const m=X.today().slice(0,7);let r,c;
const line=k=>`<li><a href="/track/${X.esc(k.code)}">${X.need(k.need)}</a>, ${X.place(k)}: ${X.daysText(k.days)}${k.metoo?L(`, ${k.metoo} others reported it too`,`, ${k.metoo} और लोगों ने भी बताया`):''}${L('.','।')} ${X.waits(k)}${L('.','।')}</li>`;
const area=document.getElementById('areaOpen');
if(area){ // bhopal/ward/<n> or bhopal/pin/<pin>
 if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{}); // this page and Around's numbers then open without a network
 const d=document.getElementById('main').dataset,key=d.ward?'ward':'pin',most=50;
 try{c=await X.list({city:'eq.bhopal',[key]:'eq.'+d[key],status:X.OPEN,order:'days.desc',limit:most})}catch(e){return} // the count written into the page, with its date, stays
 area.innerHTML=`${c.length?`<p>${L(`${c.length===most?`The ${most} oldest`:c.length} open now.`,`${c.length===most?`सबसे पुरानी ${most}`:c.length} अभी खुली।`)}</p><ul>${c.map(line).join('')}</ul>`:`<p>${L('Nobody has an open report here on Fix It. That does not mean there is no problem.','यहां से Fix It पर कोई शिकायत खुली नहीं है। इसका मतलब यह नहीं कि समस्या नहीं है।')}</p>`}<p><a class="btn" href="/report">${L('Report a problem','शिकायत करें')}</a></p>${X.note()}`;return}
try{[r,c]=await Promise.all([X.list({city:'eq.bhopal',scope:'eq.ward',month:`eq.${m}-01`},'public_receipts'),X.list({city:'eq.bhopal',ward:'gte.1',status:X.OPEN,order:'days.desc',limit:500})])}catch(e){return}
const by=new Map(r.map(x=>[x.scope_id,x.counts]));for(const k of c)if(k.ward&&!by.has(String(k.ward)))by.set(String(k.ward),null);
for(const [w,n] of by){const row=document.getElementById('ward-'+w),mine=c.filter(k=>k.ward===+w);if(!row||!(n||mine.length))continue;
 const d=document.createElement('details');d.className='cv-ward';d.innerHTML=`<summary>${n?`${n.open} open, ${n.fixed} fixed this month`:'Problems reported on Fix It'}</summary>${mine.length?`<ul>${mine.slice(0,10).map(line).join('')}</ul>`:''}<p>${n?`${n.median==null?'No fix confirmed this month.':`Median days to fix: ${n.median}.`} Closed by department, not confirmed: ${n.closed}. No update: ${n.no_update}. ${X.marked(n)}`:`Figures for this ward: ${X.few().toLowerCase()}.`} <a href="/report/bhopal/${m}">Full report</a></p>`;
 row.cells[0].append(d)}
const p=document.createElement('div');p.innerHTML=`Counts under a ward name are complaints made on LIVABLE’s Fix It, counted ${X.day((r[0]||{}).made_on||X.today())}. A ward without one has had no complaint here, which does not mean it has no problem. A councillor does not run the department that fixes it.`;p.insertAdjacentHTML('beforeend',X.note());document.querySelector('.mt-table').before(p);
if(/^#ward-/.test(location.hash)){const e=document.getElementById(location.hash.slice(1));if(e)e.scrollIntoView()}
})();
