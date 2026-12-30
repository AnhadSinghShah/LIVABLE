/* LIVABLE: "Who represents <City>". One card per Lok Sabha MP with tabs: overview, Parliament, MP fund, sources.
   Figures come only from frontend/representatives-data.js (official records, copied by hand with the date checked).
   Nothing is estimated. A figure the source does not publish says so. */
'use strict';
(()=>{
const D=window.LIVABLE_REPS;if(!D)return;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDay=v=>{const [y,m,d]=String(v).split('-');return `${+d} ${MON[m-1]} ${y}`};
const crore=v=>`₹${(v/1e7).toFixed(2)} crore`;
const lab=v=>v==='officially_reported'?'<span class="lab officially_reported">Officially reported</span>':v==='no_public_update_found'?'<span class="lab no_public_update_found">No public update found</span>':'';
const src=k=>`<a href="${esc(D.sources[k].url)}" target="_blank" rel="noopener noreferrer">${esc(D.sources[k].name)}</a>`;
const TABS=[['ov','Overview'],['parl','In Parliament'],['fund','MP fund'],['src','Officially reported']];
const info=(id,t,h)=>window.LIVABLE_INFO(id,t,`<span class="p">${h}</span>`);
let city=null,pick=0,tab='ov';
// a refresh keeps the MP and the tab that were open; another city starts afresh
const KEEP='livable-mp',was=()=>{try{return JSON.parse(sessionStorage.getItem(KEEP))||{}}catch(e){return {}}};
addEventListener('pagehide',()=>{try{sessionStorage.setItem(KEEP,JSON.stringify({city,pick,tab}))}catch(e){}});

function card(m){
 const prof=`https://sansad.in/ls/members/biographyM/${m.id}`;
 const body={
  ov:()=>`<dl class="rdl"><div><dt>Seat</dt><dd>${esc(m.seat)}, ${esc(m.state)} (Lok Sabha)</dd></div><div><dt>Party</dt><dd>${esc(m.party)}</dd></div>
    <div><dt>Terms in Lok Sabha</dt><dd>${m.terms}</dd></div>${m.email?`<div><dt>Official email</dt><dd><a href="mailto:${esc(m.email)}">${esc(m.email).replace('@','@<wbr>')}</a></dd></div>`:''}</dl>
   ${m.minister?`<p class="rmin"><b>Minister:</b> ${esc(m.minister)}</p>`:''}
   ${m.roles.length?`<h4>Positions now</h4><ul class="rroles">${m.roles.map(([r,s])=>`<li>${esc(r)} <span class="small">${esc(s)}</span></li>`).join('')}</ul>`:''}
   <p class="small">As listed on <a href="${prof}" target="_blank" rel="noopener noreferrer">this MP's sansad.in profile</a>, last changed there on ${fmtDay(m.recordUpdated)}. ${lab('officially_reported')}</p>`,
  parl:()=>{const p=m.p,t=(n,k,w)=>`<div class="rstat"><b>${nf.format(n)}</b><span>${k}</span>${w?`<em>${w}</em>`:''}</div>`;
   return `<div class="rstats">${t(p.questions,'questions named on','A question asked jointly counts for every MP on it')}${t(p.debates,'debates taken part in')}${t(p.specialMentions,'special mentions','Matters raised in the House')}${t(p.bills,'bills','As sansad.in counts them')}${t(p.assurances,'government assurances','Promises a minister made in reply')}${t(p.committees,'committees')}</div>
   ${m.minister?`<p class="note">Ministers answer questions in Parliament rather than ask them, so a zero here is expected.</p>`:''}
   <p class="small">18th Lok Sabha, from June 2024${p.on?`, read ${fmtDay(p.on)}`:''} ${lab('officially_reported')} ${info('parl','What a count means','A count shows activity, not how good the work was.')}</p>
   ${m.recentQ.length?`<h4>Recent questions</h4><ol class="rq">${m.recentQ.map(([no,s,min,d,j,u])=>`<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a><span class="small">${fmtDay(d)} · Q${no} to ${esc(min)}${j>1?` · asked with ${j-1} other MP${j>2?'s':''}`:''}</span></li>`).join('')}</ol>
    <p class="small"><a href="${prof}" target="_blank" rel="noopener noreferrer">Every question on sansad.in</a></p>`:''}`},
  fund:()=>{const f=m.fund,w=f.works,fs=`<a class="rfs" href="${esc(D.sources.mplads.url)}" target="_blank" rel="noopener noreferrer" title="On the dashboard choose 18th Lok Sabha, then the state, ${esc(f.portalSeat)} and ${esc(f.portalName)}">Source: MPLADS dashboard (MoSPI), read ${fmtDay(w?w.asOf:D.fundChecked)}</a>`;return `<div class="rfund"><div class="rstat rbig"><b>${crore(f.allocated)}</b><span>allocated limit, this Lok Sabha term</span><em>₹${nf.format(f.allocated)} exactly, as the portal shows it</em>${fs}</div>
   ${w?`<ul class="rnot">${[['Works recommended by the MP',w.recommended],['Works sanctioned by the district',w.sanctioned],['Works marked completed',w.completed]].map(([k,[c,a]])=>`<li><span>${k}</span><b>${nf.format(c)}&nbsp;works · ${crore(a).replace(' ','&nbsp;')}${fs}</b></li>`).join('')}<li><span>Money paid for works so far</span><b>${crore(w.paid)}${fs}</b></li></ul>
    <p class="small">As shown on the portal on ${fmtDay(w.asOf)}, for works recommended on or after 1 Apr 2023.</p>`
   :`<ul class="rnot"><li><span>Works and money paid</span><b>${lab('no_public_update_found')}</b></li></ul>`}</div>
   <p class="small">${lab('officially_reported')} ${info('fund','How the MP fund works',`${esc(D.fundNote)}</span><span class="p">Term 4 Jun 2024 to 3 Jun 2029. Under MPLADS an MP recommends works; the district collector sanctions them and pays the agency that builds them. ${esc(D.fundBefore)} The portal lists this MP as “${esc(f.portalName)}”, seat “${esc(f.portalSeat)}”.`)}</p>`},
  src:()=>`<ul class="rsrc"><li>${src('lsMembers')}: <a href="${prof}" target="_blank" rel="noopener noreferrer">profile</a>. Profile, positions, counts and questions.</li><li>${src('mplads')}, filtered to this MP. Allocated limit, works and money paid.</li></ul><p class="small">Checked by LIVABLE on ${fmtDay(D.cities[city].checked||D.checked)}${m.fund.works?`; MP fund works on ${fmtDay(m.fund.works.asOf)}`:''}. Personal phone numbers and home addresses are left out on purpose.</p>`
 }[tab];
 return `<article class="pn rcard" aria-labelledby="rname"><div class="rhead"><div><h3 id="rname">${esc(m.name)}</h3><p class="small">MP for ${esc(m.seat)} · ${esc(m.party)}</p></div></div>
  <div class="rtabs" role="tablist" aria-label="About ${esc(m.name)}">${TABS.map(([k,n])=>`<button type="button" role="tab" id="rt-${k}" aria-controls="rpanel" aria-selected="${k===tab}" tabindex="${k===tab?0:-1}" data-rtab="${k}">${n}</button>`).join('')}</div>
  <div class="rpanel" id="rpanel" role="tabpanel" aria-labelledby="rt-${tab}" tabindex="0">${body()}</div></article>`}

function render(c){
 if(c!==city){const k=city===null?was():{};city=c;pick=k.city===c&&k.pick||0;tab=k.city===c&&TABS.some(([t])=>t===k.tab)?k.tab:'ov'}
 const C=D.cities[c],box=$('#rbody');if(!C||!box)return;
 const ms=C.mps,on=x=>fmtDay(x?.checked||C.checked||D.checked),ck=on(),ext=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
 const lvl=(n,t,role)=>`<h3 class="rlvl"><span class="rn">${n}</span>${t}${role?' '+info('lv'+n,t,role):''}</h3>`;
 const M=C.mla,seats=M.seats||[],row=s=>`<li><span class="rseat">${esc(s.seat)}<span class="small"> · seat ${s.no}</span></span><span class="rwho"><b>${esc(s.name)}</b><span class="small">${esc(s.party)} · ${s.src?ext(D.sources[s.src].url,D.sources[s.src].short):ext(s.url,'ECI result, '+s.elected)}${s.note?`. ${esc(s.note)}`:''}</span></span></li>`;
 const L=C.local,beta=c!=='bhopal'; // a Beta city shows only the levels it has records for; its banner says so
 for(const x of document.querySelectorAll('#reps,[href="#reps"]'))x.classList.toggle('hide',beta&&!ms.length&&!seats.length&&!L);
 box.innerHTML=`${lvl(1,'Parliament: Lok Sabha MP',`${esc(D.roles.mp)}</span><span class="p">${esc(C.note)}`)}
  ${ms.length?`<div class="chips rpick" role="group" aria-label="Choose an MP">${ms.map((m,i)=>`<button type="button" class="chip" data-rpick="${i}" aria-pressed="${i===pick}">${esc(m.seat)}<span class="small"> · ${esc(m.name)}</span></button>`).join('')}</div>${card(ms[pick])}`:''}
  ${beta&&!seats.length?'':`${lvl(2,'State assembly: MLAs',`${esc(D.roles.mla)}</span><span class="p">${esc(M.text)}`)}
  <article class="pn dkp rmla"><div class="pn-h"><span class="pill">Assembly seats</span>${M.status?lab(M.status):'<span class="soon">Not added yet</span>'}</div>
   ${seats.length?'':`<p>${esc(M.text)}</p>`}
   ${seats.length?`<ul class="rseats">${seats.filter(s=>!s.edge).map(row).join('')}</ul>${seats.some(s=>s.edge)?`<p class="small rsub">Partly in the city, mostly outside it</p><ul class="rseats">${seats.filter(s=>s.edge).map(row).join('')}</ul>`:''}<p class="small">Checked by LIVABLE on ${on(M)}.</p>`:''}
   ${M.fund?`<p class="small"><b>MLA area fund:</b> ${lab('no_public_update_found')} ${info('mf','MLA area fund',esc(M.fund))}</p>`:''}
   ${M.questions?`<p class="small"><b>Questions asked:</b> ${lab('no_public_update_found')} ${info('mq','Questions in the assembly',`${esc(M.questions)} ${src(M.src)}. Last checked ${ck}.`)}</p>`:''}</article>`}
  ${beta&&!L?'':`${lvl(3,'City government: mayor and councillors',`${esc(D.roles.local)}${L?`</span><span class="p">${esc(L.wards.text)} ${ext(L.wards.url,L.wards.name)}.`:''}`)}
  <article class="pn dkp rlocal"><div class="pn-h"><span class="pill">Municipal corporation</span>${L?lab(L.status):'<span class="soon">Not added yet</span>'}</div>
   ${L?`<p><b>${esc(L.body)}</b></p><dl class="rdl">${L.people.map((p,i)=>`<div><dt>${esc(p.role)}</dt><dd><b>${esc(p.name)}</b><span class="small"> ${src(p.src)}</span> ${info('lp'+i,p.role,`${esc(p.note)} ${src(p.src)}.`)}</dd></div>`).join('')}</dl>
    ${L.contact?`<p class="small">${esc(L.contact.text)} ${ext(L.contact.url,'Contact page')}.</p>`:''}
    ${L.wards.list?`<p><a class="btn" href="/${c}/councillors">See all ${L.wards.list.length} ward councillors</a></p>`:''}
    <p class="small">Checked by LIVABLE on ${on(L)}.</p>`
   :`<p>The mayor, municipal commissioner and ward councillors for ${esc(c[0].toUpperCase()+c.slice(1))} are not added yet. LIVABLE adds them only from the corporation's or the state's own records.</p>`}</article>`}`}

document.addEventListener('click',e=>{
 const p=e.target.closest('[data-rpick]');if(p){pick=+p.dataset.rpick;tab='ov';render(city);return}
 const t=e.target.closest('[data-rtab]');if(t){tab=t.dataset.rtab;render(city);$(`[data-rtab="${tab}"]`).focus()}});
document.addEventListener('keydown',e=>{const t=e.target.closest&&e.target.closest('[data-rtab]');if(!t||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const i=(TABS.findIndex(([k])=>k===tab)+(e.key==='ArrowRight'?1:TABS.length-1))%TABS.length;tab=TABS[i][0];render(city);$(`[data-rtab="${tab}"]`).focus()});
document.addEventListener('livable:city',e=>render(e.detail.city));
if(window.LIVABLE_APP)render(LIVABLE_APP.city()); // this file arrives after app.js has chosen the city
})();
