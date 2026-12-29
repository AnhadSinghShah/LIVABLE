/* Corrections page: lists public_corrections() from LIVABLE's database. No sample data. */
'use strict';
document.documentElement.classList.add('js');
(()=>{
const CFG=window.LIVABLE_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABELS={verified:'Verified',officially_reported:'Officially reported',independently_reported:'Independently reported',citizen_submitted:'Citizen submitted',unconfirmed:'Unconfirmed',disputed:'Disputed',no_public_update_found:'No public update found'};
const nice=v=>LABELS[v]||v||'none';
const fmt=v=>{const d=new Date(v);return isNaN(d)?'':new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}).format(d)};
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null;
const PAGE=50;let off=0,people=false;
async function rpc(fn,params){
 if(!(CFG.supabaseUrl&&CFG.supabaseAnonKey))throw Object.assign(new Error('not configured'),{status:0});
 const u=new URL(`${CFG.readUrl}/rest/v1/rpc/${fn}`);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:Object.assign({apikey:CFG.supabaseAnonKey,Accept:'application/json'},/^eyJ/.test(CFG.supabaseAnonKey)?{Authorization:'Bearer '+CFG.supabaseAnonKey}:{})});
 if(!r.ok)throw Object.assign(new Error('HTTP '+r.status),{status:r.status});return r.json()}
async function load(more){
 const box=$('#corr'),btn=$('#corrMore');if(!more){off=0;box.innerHTML='<li class="state ld" aria-label="Loading"></li>'}
 let rows;
 try{rows=await rpc('public_corrections',{lim:PAGE,off,people_only:people})}
 catch(e){box.innerHTML=`<li class="state">${e.status===0?'LIVABLE is not connected to its database yet.':e.status===404?'The corrections log is built but not yet published to the website.':'Could not load the corrections log just now.'}</li>`;btn.classList.add('hide');return}
 if(!more)box.innerHTML='';
 if(!rows.length&&!more){box.innerHTML=`<li class="state">${people?'No corrections by a person yet.':'No changes recorded yet.'}</li>`;btn.classList.add('hide');return}
 box.insertAdjacentHTML('beforeend',rows.map(r=>{const url=safeUrl(r.url);
  return `<li class="it"><h3>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>`:esc(r.title)}</h3>
  <p class="ex">${esc(r.what)}: ${r.what==='Verification label'?`${esc(nice(r.old_value))} → <b>${esc(nice(r.new_value))}</b>`:`${esc(r.old_value||'')} → ${esc(r.new_value||'')}`}</p>
  <div class="meta"><time datetime="${esc(r.changed_at)}">${esc(fmt(r.changed_at))}</time><span>${esc(r.publisher||'')}</span><span>${r.changed_by==='person'?'Corrected by a person':'Automatic re-check'}</span></div>
  ${r.reason?`<p class="small">${esc(r.reason)}</p>`:''}</li>`}).join(''));
 off+=rows.length;btn.classList.toggle('hide',off>=(rows[0]?.total_count??0))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-who]');if(!b)return;people=b.dataset.who==='person';
 for(const x of document.querySelectorAll('[data-who]'))x.setAttribute('aria-pressed',x===b);load(false)});
$('#corrMore').addEventListener('click',()=>load(true));
load(false);
// the form: ?page= is filled in when somebody comes from a page that has a mistake
const form=$('#corForm');form.page.value=(new URLSearchParams(location.search).get('page')||'').slice(0,200);
form.addEventListener('submit',async e=>{e.preventDefault();const b=form.querySelector('button'),say=t=>{$('#corSay').textContent=t};b.disabled=true;say('Sending…');
 try{const r=await fetch(CFG.supabaseUrl+'/rest/v1/rpc/correction_new',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),headers:{apikey:CFG.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify({p_page:form.page.value.trim(),p_what:form.what.value.trim(),p_reply:form.reply.value.trim()||null})});
  if(!r.ok)throw new Error((await r.json()).message);form.reset();say('Sent. Thank you. LIVABLE reads every one.')}
 catch(x){say(x.message==='busy'?'Too many from this connection today. Please write to complaints@livable.today instead.':x.message==='bad_form'?'Please fill in the page and what is wrong.':'It could not be sent. Try again, or write to complaints@livable.today.')}
 b.disabled=false});
// finished months of complaint counts that came out different (public_receipt_changes); the part stays hidden while there are none
const SAY={open:'open',new:'new',fixed:'fixed',median:'median days to fix',late_of:'official limits ended',late:'not fixed within the limit',closed:'closed by department, not confirmed',no_update:'no update',marked:'marked closed by department',reopened:'later reported still open',longest:'longest open, days'},PLACE={city:'whole city',dept:'department',zone:'zone',ward:'ward',pin:'PIN'};
if(CFG.supabaseUrl)fetch(CFG.supabaseUrl+'/rest/v1/public_receipt_changes?order=id.desc&limit=100',{headers:{apikey:CFG.supabaseAnonKey}}).then(r=>r.ok?r.json():[]).then(rows=>{if(!rows.length)return;
 $('#cnt').innerHTML=rows.map(r=>`<li class="it"><h3><a href="/report/${esc(r.city)}/${esc(r.month.slice(0,7))}">${esc(r.city[0].toUpperCase()+r.city.slice(1))}, ${esc(r.month.slice(0,7))}, ${esc(PLACE[r.scope])} ${esc(r.scope_id.toUpperCase())}</a></h3><p class="ex">${Object.keys(r.became).map(k=>`${esc(SAY[k]||k)}: ${esc(r.was[k]??'none')} → <b>${esc(r.became[k]??'none')}</b>`).join('; ')}</p><div class="meta"><time>${esc(r.on_day)}</time></div></li>`).join('');$('#counts').hidden=false}).catch(()=>{});
})();
