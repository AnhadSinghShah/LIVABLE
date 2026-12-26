/* /report/<city>/<yyyy-mm>: one month of complaints made on LIVABLE, for residents, press and RTI use. Every number is read from public_receipts; the ten longest from public_complaints. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const X=window.LIVABLE_CIVIC,box=document.getElementById('mr'),$=id=>document.getElementById(id),{L,esc}=X;
const m=/\/report\/(bhopal|dehradun)\/(\d{4}-(?:0[1-9]|1[0-2]))$/.exec(location.pathname)||[0,new URLSearchParams(location.search).get('city'),new URLSearchParams(location.search).get('month')],city=m[1],month=m[2];
const back=(v,n)=>{const d=new Date(v+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-n);return d.toISOString().slice(0,7)};
const name=(s,i)=>s==='dept'?esc(X.T(X.CH[city].departments[i],'short')):s==='ward'?`${L('Ward','वार्ड')} ${esc(i)}`:s==='zone'?`${L('Zone','ज़ोन')} ${esc(i)}`:`${L('PIN','पिन')} ${esc(i)}`;
const table=(rows,s,cap)=>rows.length?`<section class="pn dkp cv-sheet" tabindex="0" aria-label="${cap}"><h2>${cap}</h2><table class="cv-table"><thead><tr><th scope="col">${{dept:L('Department','विभाग'),ward:L('Ward','वार्ड'),zone:L('Zone','ज़ोन'),pin:L('PIN code','पिन कोड')}[s]}</th><th scope="col">${L('Open','खुली')}</th><th scope="col">${L('New','नई')}</th><th scope="col">${L('Fixed','ठीक')}</th><th scope="col">${L('Median days','मध्यिका दिन')}</th><th scope="col">${L('Past official limit','आधिकारिक सीमा के बाद')}</th><th scope="col">${L('“Done”, but not fixed','“हो गया”, पर नहीं')}</th></tr></thead><tbody>${rows.map(r=>{const n=r.counts;return `<tr><th scope="row">${name(s,r.scope_id)}</th><td>${n.open}</td><td>${n.new}</td><td>${n.fixed}</td><td>${n.median??'–'}</td><td>${n.late_of?`${n.late} / ${n.late_of}`:'–'}</td><td>${n.disputed}</td></tr>`}).join('')}</tbody></table></section>`:'';
// the ward whose open count fell the most since the month before, by fixes and not by age; ties are all named
function better(now,was){const f=now.filter(r=>r.scope==='ward').map(r=>({id:r.scope_id,fell:((was.find(x=>x.scope==='ward'&&x.scope_id===r.scope_id)||{counts:{open:0}}).counts.open)-r.counts.open,open:r.counts.open,fixed:r.counts.fixed})).filter(x=>x.fell>0&&x.fixed>0),top=Math.max(...f.map(x=>x.fell));return f.filter(x=>x.fell===top)}
async function draw(){
 document.documentElement.lang=L('en','hi');
 if(!X.CH[city]||!month||!X.open){$('mrT').textContent=L('No report here','यहाँ कोई रिपोर्ट नहीं है');box.innerHTML=`<p><a class="btn iv" href="/city">${L('Know your city','अपने शहर को जानिए')}</a></p>`;return}
 const title=L(`What’s not working in ${X.cityName(city)}, ${X.month(month+'-01')}`,`${X.cityName(city)} में क्या ठीक नहीं, ${X.month(month+'-01')}`);$('mrT').textContent=title;document.title=title+' · LIVABLE';
 let now,was,open;const last=new Date(Date.parse(back(month,-1)+'-01')-864e5).toISOString().slice(0,10),day=last<X.today()?last:X.today();
 try{[now,was,open]=await Promise.all([X.list({city:'eq.'+city,month:`eq.${month}-01`},'public_receipts'),X.list({city:'eq.'+city,month:`eq.${back(month,1)}-01`,scope:'eq.ward'},'public_receipts'),
   X.list({city:'eq.'+city,made_on:'lte.'+day,or:`(fixed_on.is.null,fixed_on.gt.${day})`,order:'made_on.asc,code.asc',limit:10})])}
 catch(e){box.innerHTML=`<p role="alert">${X.wrong(e)}</p>`;return}
 const all=now.find(r=>r.scope==='city'),by=s=>now.filter(r=>r.scope===s).sort((a,b)=>b.counts.open-a.counts.open||a.scope_id.localeCompare(b.scope_id,undefined,{numeric:true}));
 const bar=`<p class="ar-row cv-noprint">${X.langBtn()}<button type="button" class="btn" id="mrPrint">${L('Print or save as PDF','प्रिंट करें या PDF रखें')}</button><a class="btn" href="${X.wa(`${title}\nhttps://livable.today/report/${city}/${month}`)}" target="_blank" rel="noopener">${L('Share on WhatsApp','WhatsApp पर भेजें')}</a></p>`;
 $('mrL').textContent=L('Complaints made on LIVABLE. Not all complaints in the city, and not the government’s count.','LIVABLE पर दर्ज शिकायतें। शहर की सभी शिकायतें नहीं, और सरकार की गिनती नहीं।');
 if(!all){box.innerHTML=`${bar}<p>${L('No complaints were counted for this month.','इस महीने की कोई शिकायत नहीं गिनी गई।')}</p>`;return}
 const good=better(now,was),place=city==='bhopal'?[['zone',L('By zone','ज़ोन के हिसाब से')],['ward',L('By ward','वार्ड के हिसाब से')]]:[['pin',L('By PIN code','पिन कोड के हिसाब से')]];
 box.innerHTML=`${bar}<section class="pn mint"><p>${all.final?L('Final for the month.','महीने की अंतिम गिनती।'):L('The month is not over. Numbers change every night.','महीना पूरा नहीं हुआ। आंकड़े हर रात बदलते हैं।')} ${L('Counted','गिना:')} ${X.day(all.made_on)}.</p>${X.tiles(all.counts,all.final)}</section>
 ${table(by('dept'),'dept',L('By department','विभाग के हिसाब से'))}
 <section class="pn dkp cv-sheet"><h2>${L('Open the longest','सबसे लंबे समय से खुली')}</h2><ol class="cv-top10">${open.map(c=>`<li><a href="/track/${esc(c.code)}">${X.need(c.need)}</a>, ${X.place(c)}: <b>${X.daysText(X.days(c.made_on,day))}</b> <span class="small">${esc(c.code)}</span></li>`).join('')}</ol></section>
 ${city==='bhopal'?`<section class="pn lav cv-sheet"><h2>${L('Most improved ward','सबसे ज़्यादा सुधरा वार्ड')}</h2><p>${good.length?good.map(g=>L(`Ward ${g.id}: ${g.fell} fewer open than last month, ${g.fixed} fixed, ${g.open} still open.`,`वार्ड ${g.id}: पिछले महीने से ${g.fell} कम खुली, ${g.fixed} ठीक, ${g.open} अब भी खुली।`)).join('<br>'):L('None: no ward had fewer open complaints than the month before.','कोई नहीं: किसी वार्ड में पिछले महीने से कम खुली शिकायतें नहीं हैं।')}</p></section>`:''}
 ${place.map(([s,t])=>table(by(s),s,t)).join('')}
 <section class="cv-sheet"><p class="small">${L('“Fixed” means the person who complained sent a photo and LIVABLE checked it. A place has a row only if someone complained there, so no row does not mean no problem.','“ठीक” का मतलब है कि शिकायत करने वाले ने फ़ोटो भेजी और LIVABLE ने जांची। जहां से शिकायत आई, सिर्फ वही जगह सूची में है; सूची में न होने का मतलब यह नहीं कि समस्या नहीं है।')} ${X.how()}. <a href="/corrections#counts">${L('Changes to past months','पिछले महीनों के बदलाव')}</a>. <a class="cv-noprint" href="/report/${city}/${back(month,1)}">${L('The month before','पिछला महीना')}</a></p><p class="small cv-print">https://livable.today/report/${city}/${month}</p></section>`}
box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='cvLang'){X.flip();draw()}else if(b.id==='mrPrint')print()});
draw();
})();
