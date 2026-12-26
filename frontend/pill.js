/* On every page: "Fix It: my complaints", when this phone has sent any, and the "← Around" pill where there is one. About the pill: the next page opened so fast that nobody saw the press animation (styles.css, reel.css), so it waits for it.
   A click for a new tab, or a device set to less motion, opens at once. Without this script the link still works. */
'use strict';
document.addEventListener('click',e=>{
 const a=e.target.closest('.toaround');
 if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 e.preventDefault();if(a.classList.contains('go'))return;
 a.classList.add('go');setTimeout(()=>{location.href=a.href},450)});
addEventListener('pageshow',()=>{for(const a of document.querySelectorAll('.toaround'))a.classList.remove('go')}); // back button: ready to press again
// complaints sent from this phone (civic.js keeps them); nothing is asked of the database until the page is opened
try{const n=JSON.parse(localStorage.getItem('livable-mine')||'[]').length;
 if(n&&!/^\/(track|admin)/.test(location.pathname)){const a=document.createElement('a'),hi=localStorage.getItem('livable-lang')==='hi'||document.documentElement.lang==='hi';
  a.className='mycp';a.href='/track';a.lang=hi?'hi':'en';a.textContent=`Fix It: ${hi?'मेरी शिकायतें':'my complaints'} (${n})`;document.body.append(a)}}catch(e){}
