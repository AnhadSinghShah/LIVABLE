/* Public connection settings for LIVABLE's database.
   The anon key is meant to be public: it can only call LIVABLE's read-only
   functions (search_documents, latest_air_quality, air_quality_series).
   It must never be replaced with the service_role key. If supabaseUrl changes,
   change connect-src in every HTML file's Content-Security-Policy to the new host.
   Leave both empty and the site shows "not connected yet" instead of any data. */
window.LIVABLE_CONFIG={
 supabaseUrl:'https://zmpjzdvcmwggvpdovdzw.supabase.co',
 supabaseAnonKey:'sb_publishable_WBhp8ZDYloyJBWSKtMhkDg_7TAcFRi6',
 pushKey:'', // the public half of the Web Push key pair; empty hides "Tell me when it changes"
 turnstileKey:'0x4AAAAAAHEE6_l12lh1BV0m', // Cloudflare Turnstile's public site key for Fix It; its secret is in Supabase's vault only (docs/security.md)
 reportCities:['bhopal'], // where the complaint form is offered once open; other cities say "Coming soon"
 correctionsEmail:'complaints@livable.today', // read by LIVABLE's owner (Cloudflare Email Routing)
 reportOpen:true // false closes the complaint form and its counts again; docs/complaints.md lists what must be ready first
};
// News, air and archive reads go through functions/rest/v1/rpc/[fn].js, which keeps each answer for 5 minutes. Anywhere but the live site they go straight to the database.
LIVABLE_CONFIG.readUrl=typeof location==='object'&&/(^|\.)livable\.(today|pages\.dev)$/.test(location.hostname)?location.origin:LIVABLE_CONFIG.supabaseUrl;

/* One is added to a day's total when a page is opened, a form is started or a case is shared: what, and the kind of site the person came from. Nothing about the person or the phone is sent or kept (docs/security.md).
   A browser that asks not to be tracked is not counted. */
window.LIVABLE_TALLY=(what,source)=>{try{
 if(typeof document!=='object'||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||/^(localhost|127\.)/.test(location.hostname))return;
 const once='livable-t-'+what+(source||'');if(sessionStorage.getItem(once))return;sessionStorage.setItem(once,'1');
 const FROM={wa:'whatsapp',ig:'instagram',fb:'facebook',x:'x'},r=document.referrer?new URL(document.referrer).hostname:'';
 let s=sessionStorage.getItem('livable-from');if(!s){s=FROM[new URLSearchParams(location.search).get('from')]||(!r?'direct':/(^|\.)google\./.test(r)?'google':/instagram/.test(r)?'instagram':/facebook|(^|\.)fb\./.test(r)?'facebook':/whatsapp/.test(r)?'whatsapp':/^(t\.co|x\.com|twitter\.com)$/.test(r)?'x':r===location.hostname?'site':'other');sessionStorage.setItem('livable-from',s)}
 fetch(LIVABLE_CONFIG.supabaseUrl+'/rest/v1/rpc/fixit_tally',{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:LIVABLE_CONFIG.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify({p_what:what,p_source:source||s})}).catch(()=>{})}catch(e){}};

/* On every page. SAY puts the menus and cards that carry both languages (data-hi, data-en) into one of them.
   INFO is the small ⓘ and the longer text behind it: a sheet on phones, a card on wider screens (styles.css). The browser opens it, no script needed; html must be safe already. */
window.LIVABLE_SAY=hi=>{for(const e of document.querySelectorAll('[data-hi],[data-en]')){const d=e.dataset;if(!d.hi)d.hi=e.textContent;if(!d.en)d.en=e.textContent;e.textContent=hi?d.hi:d.en;e.lang=hi?'hi':'en'}
 const b=document.getElementById('hdLang');if(b){b.textContent=hi?'English':'हिंदी';b.lang=hi?'en':'hi'}
 // the three features keep the language
 for(const a of document.querySelectorAll('.nav a:not([aria-current]),.mn .fts a')){const p=a.pathname;a.href=p==='/'||p==='/hi/'?(hi?'/hi/':'/'):p+(hi?'?hi=1':'')}};
// The language switch in the header: a page's own script turns the page (its hidden button), other pages open their twin. The choice stays in this browser.
if(typeof document==='object'&&document.addEventListener)document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('#hdLang');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const own=document.getElementById('arLang')||document.getElementById('cvLang'),hi=a.lang==='hi';
 if(own){e.preventDefault();own.click();return}
 try{hi?localStorage.setItem('livable-lang','hi'):localStorage.removeItem('livable-lang')}catch(x){}
 if('flip' in a.dataset){e.preventDefault();LIVABLE_SAY(hi)}});
window.LIVABLE_INFO=(id,title,html,hi)=>`<button type="button" class="inf" popovertarget="i-${id}" aria-label="${hi?'और जानें':'More'}: ${title}">ⓘ</button><span class="info" id="i-${id}" popover><b>${title}</b>${html}<button type="button" class="x" popovertarget="i-${id}" popovertargetaction="hide" aria-label="${hi?'बंद करें':'Close'}">×</button></span>`;

/* When a script does not fit its page (an old copy of one of them, or a file that did not arrive), the parts still saying "Loading…" say so and offer a reload.
   It is here because every page with something to load runs this file first. */
if(typeof addEventListener==='function')(()=>{
 let hi=document.documentElement.lang==='hi',set=false;try{hi=hi||localStorage.getItem('livable-lang')==='hi'}catch(e){}
 const ours=u=>!!u&&new URL(u,location.href).origin===location.origin;
 const fresh=async b=>{b.disabled=true;
  try{for(const k of await caches.keys())await caches.delete(k);
   await Promise.all([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x=>x.src||x.href).filter(ours).map(u=>fetch(u,{cache:'reload'})))}catch(e){}
  location.reload()};
 const tell=()=>{for(const el of document.querySelectorAll('.jsl')){if(el.closest('.kick')){el.textContent='';continue} // the reel's small line above its heading
  const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=hi?'रीफ़्रेश करें':'Refresh';b.addEventListener('click',()=>fresh(b));
  el.setAttribute('role','alert');el.replaceChildren(hi?'इस पेज को रीफ़्रेश करना होगा। ':'This page needs a refresh. ',b)}};
 // a part that is only slow draws over the message when it arrives
 const wait=()=>{if(set)return;set=true;LIVABLE_TALLY('broken');const go=()=>setTimeout(tell,1500);document.readyState==='complete'?go():addEventListener('load',go)};
 addEventListener('error',e=>{if(e.target===window?ours(e.filename):e.target.tagName==='SCRIPT'&&ours(e.target.src))wait()},true);
 addEventListener('unhandledrejection',e=>{const r=e.reason;if((r instanceof TypeError||r instanceof ReferenceError)&&!/fetch|load|network/i.test(r.message))wait()});
 // What is below the first screen (script type="later") is fetched once the page is on the screen. A link to a section there lands on it again when it has been drawn.
 let moved=false;for(const e of ['wheel','touchstart','keydown'])addEventListener(e,()=>{moved=true},{once:true,passive:true});
 const later=()=>{for(const s of document.querySelectorAll('script[type=later]')){const n=document.createElement('script');n.src=s.src;
  n.onload=()=>{const to=location.hash&&document.getElementById(location.hash.slice(1));if(to&&!moved)to.scrollIntoView({behavior:'instant'})};document.body.append(n)}};
 addEventListener('DOMContentLoaded',()=>requestAnimationFrame(()=>setTimeout(later)));
})();
