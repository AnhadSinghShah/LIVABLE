/* On every page: "My reports", when this phone keeps any, and the "Around" pill where there is one. About the pill: the next page opened so fast that nobody saw the press animation (styles.css, reel.css), so it waits for it.
   A click for a new tab, or a device set to less motion, opens at once. Without this script the link still works. */
'use strict';
document.addEventListener('click',e=>{
 const a=e.target.closest('.toaround');
 if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 e.preventDefault();if(a.classList.contains('go'))return;
 a.classList.add('go');setTimeout(()=>{location.href=a.href},450)});
// ← Back: the page before, when it was one of ours, at the place it was left; otherwise the link's own address
document.addEventListener('click',e=>{const a=e.target.closest('.bk a');if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(history.length>1&&document.referrer.startsWith(location.origin+'/')){e.preventDefault();history.back()}});
addEventListener('pageshow',()=>{for(const a of document.querySelectorAll('.toaround'))a.classList.remove('go')}); // back button: ready to press again
// the way to what this phone keeps: complaint numbers saved after a call (nearme.js) and cases made here (civic.js). Nothing is asked of the database until the page is opened.
window.LIVABLE_COUNT=()=>{try{const had=document.querySelector('.mycp');if(had)had.remove();const n=['livable-complaints','livable-mine'].reduce((a,k)=>a+JSON.parse(localStorage.getItem(k)||'[]').length,0);
 if(n&&!/^\/(track|admin)/.test(location.pathname)){const a=document.createElement('a'),hi=localStorage.getItem('livable-lang')==='hi'||document.documentElement.lang==='hi';
  a.className='mycp';a.href='/track'+(hi?'?hi=1':'');a.lang=hi?'hi':'en';a.textContent=`${hi?'मेरी शिकायतें':'My reports'} (${n})`;document.body.append(a)}}catch(e){}};LIVABLE_COUNT();
