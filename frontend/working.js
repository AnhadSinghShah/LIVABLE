/* "What's not working in <city>" on Know your city: open complaints, civic stories from the news, and the counts (docs/complaints.md). Hidden until the form is open. */
'use strict';
(()=>{
const X=window.LIVABLE_CIVIC,sec=document.getElementById('working'),box=document.getElementById('wkBody');if(!X||!sec||!X.open)return;
const {L,esc}=X;let city='',order='days.desc',at='',n=0;
document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'civic.css'}));
const none=()=>`<p class="cv-none">${at?L('Nothing open here on LIVABLE.','यहाँ LIVABLE पर कुछ खुला नहीं है।'):L('No open complaints yet.','अभी कोई खुली शिकायत नहीं है।')} <a class="btn iv" href="/report?city=${city}">${L('Be the first to report a problem here','यहाँ की समस्या सबसे पहले आप बताएं')}</a></p>`;
async function cards(){const me=++n,q={city:'eq.'+city,status:X.OPEN,order:order+',code.asc',limit:9},v=at.trim();if(/^\d{6}$/.test(v))q.pin='eq.'+v;else if(/^\d{1,2}$/.test(v))q.ward='eq.'+v;
 let h;try{const r=await X.list(q);h=r.length?`<ul class="cv-cards">${r.map(X.card).join('')}</ul>`:none()}catch(e){h=`<p class="small">${X.wrong(e)}</p>`}
 if(me===n)document.getElementById('wkCards').innerHTML=h}
async function news(){const c=city,e=document.getElementById('wkNews');let r=[];try{r=await X.rpc('civic_news',{p_city:c})}catch(x){}
 if(c===city&&r&&r.length)e.innerHTML=`<h3>${L('From the news','खबरों से')}</h3><ul class="cv-cards">${r.map(s=>`<li class="pn cv-news"><p><span class="pill">${L('News','खबर')}</span></p><h4 lang="${/[\u0900-\u097f]/.test(s.title)?'hi':'en'}"><a href="${esc(X.safe(s.url))}" target="_blank" rel="noopener">${esc(s.title)}</a></h4>${s.title_en&&s.title_en!==s.title?`<p>${esc(s.title_en)} <small>${L('Machine-translated','मशीनी अनुवाद')}</small></p>`:''}<p class="small">${esc(s.publisher)}, ${X.day(s.published_on)}${s.outlets>1?L(`. ${s.outlets} outlets report it.`,`। ${s.outlets} अख़बारों में।`):''}</p></li>`).join('')}</ul>`}
async function counts(){const c=city,m=X.today().slice(0,7),e=document.getElementById('wkCounts');let r=[];try{r=await X.list({city:'eq.'+c,month:`eq.${m}-01`,scope:'in.(city,dept)'},'public_receipts')}catch(x){}
 if(c!==city||!r.length)return;const all=r.find(x=>x.scope==='city'),d=r.filter(x=>x.scope==='dept');
 e.innerHTML=`<div class="pn mint"><h3>${X.month(m+'-01')}, ${L('so far','अब तक')}</h3>${all?X.tiles(all.counts):''}<ul class="cv-depts">${d.map(x=>`<li><b>${esc(X.T(X.CH[c].departments[x.scope_id],'short'))}</b> ${x.counts?L(`${x.counts.open} open, ${x.counts.fixed} fixed`,`${x.counts.open} खुली, ${x.counts.fixed} ठीक`):X.few()}</li>`).join('')}</ul><p><a class="btn ink" href="/report/${c}/${m}">${L('This month’s full report','इस महीने की पूरी रिपोर्ट')}</a></p><p class="small">${L('Counted','गिना:')} ${X.day(all?all.made_on:'')}.</p>${X.note()}</div>`}
function head(c){sec.lang=L('en','hi');sec.querySelector('.sh').innerHTML=`<div><span class="pill">${L('From residents','लोगों की ओर से')}</span><h2 id="h-working">${L(`What’s not working in ${X.cityName(c)}`,`${X.cityName(c)} में क्या ठीक नहीं है`)}</h2><p>${L('Problems people reported on LIVABLE, counted in days until residents confirm it is fixed.','LIVABLE पर लोगों की बताई समस्याएं। दिन तब तक गिने जाते हैं जब तक नागरिक पुष्टि न करें कि ठीक हो गया।')}</p></div>`;}
function draw(c){city=c;sec.classList.toggle('hide',!X.CH[c]);if(!X.CH[c])return;at='';if(!X.on(c)){head(c);box.innerHTML=`<p>${L('Coming soon: photo complaints open in Bhopal first.','जल्द: फ़ोटो शिकायत पहले भोपाल में खुल रही है।')}</p><div id="wkNews"></div>`;return news()}
 const tab=(o,t)=>`<button type="button" data-o="${o}" aria-pressed="${order===o}">${t}</button>`;
 head(c);box.innerHTML=`<div class="cv-bar"><div class="scope" role="group" aria-label="${L('Order','क्रम')}">${tab('days.desc',L('Longest open','सबसे पुरानी'))}${tab('days.asc',L('Newest','सबसे नई'))}</div><p><label class="sr" for="wkAt">${L('PIN code or ward number','पिन कोड या वार्ड नंबर')}</label><input class="cv-in" id="wkAt" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="${c==='bhopal'?L('PIN or ward','पिन या वार्ड'):L('PIN code','पिन कोड')}"></p><a class="btn iv" href="/report?city=${c}">${L('Report a problem','समस्या की शिकायत करें')}</a></div>
 <div id="wkCards" aria-live="polite"></div><div id="wkCounts"></div><div id="wkNews"></div>`;cards();counts();news()}
box.addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(!b)return;order=b.dataset.o;for(const x of box.querySelectorAll('[data-o]'))x.setAttribute('aria-pressed',x===b);cards()});
box.addEventListener('input',e=>{if(e.target.id!=='wkAt')return;const v=e.target.value.trim();if(!v||/^(\d{1,2}|\d{6})$/.test(v)){at=v;cards()}});
document.addEventListener('livable:city',e=>draw(e.detail.city));
draw((document.querySelector('[data-city][aria-current=true]')||{dataset:{city:'bhopal'}}).dataset.city);
})();
