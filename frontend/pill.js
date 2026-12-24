/* The "← Around" pill, on every page that has it: the next page opened so fast that nobody saw the press animation (styles.css, reel.css), so it waits for it.
   A click for a new tab, or a device set to less motion, opens at once. Without this script the link still works. */
'use strict';
document.addEventListener('click',e=>{
 const a=e.target.closest('.toaround');
 if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 e.preventDefault();if(a.classList.contains('go'))return;
 a.classList.add('go');setTimeout(()=>{location.href=a.href},450)});
addEventListener('pageshow',()=>{for(const a of document.querySelectorAll('.toaround'))a.classList.remove('go')}); // back button: ready to press again
