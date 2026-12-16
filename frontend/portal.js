/* The door into "Swipe through today": the door opens, a portal rewinds a clock 24 hours, then the swipe view opens.
   Decoration only. Without this file, with reduced motion, or on a ctrl/cmd click, the door is a plain link. */
'use strict';
(()=>{
const door=document.getElementById('tdReel');if(!door)return;
const still=matchMedia('(prefers-reduced-motion: reduce)');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const ROMAN=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
const at=(deg,r)=>{const a=(deg-90)*Math.PI/180;return [100+r*Math.cos(a),100+r*Math.sin(a)].map(v=>v.toFixed(1))};
const face=()=>{let s='';for(let i=0;i<24;i++){const [x,y]=at(i*15+7.5,99);s+=`<circle class="c-orn" cx="${x}" cy="${y}" r="3"/>`}
 s+='<circle class="c-ring" cx="100" cy="100" r="94"/><circle class="c-in" cx="100" cy="100" r="62"/><circle class="c-in" cx="100" cy="100" r="30"/>';
 for(let i=0;i<60;i++){const [x1,y1]=at(i*6,i%5?86:80),[x2,y2]=at(i*6,90);s+=`<line class="c-tk" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`}
 ROMAN.forEach((n,i)=>{const [x,y]=at(i*30,71);s+=`<text x="${x}" y="${y}">${n}</text>`});
 return `<svg class="fbk-clock" viewBox="-4 -4 208 208" aria-hidden="true">${s}<path class="c-h" d="M97 104l1-44-6-4 8-10 8 10-6 4 1 44z"/><path class="c-m" d="M98.5 106l.5-80 1-6 1 6 .5 80z"/><circle class="c-hub" cx="100" cy="100" r="5"/></svg>`};
let busy=false,ov=null,left=false;
const go=href=>{if(left)return;left=true;location.assign(href)};
// Hands start at the real time and turn back a full day: slow at first, then a blur of hours, like a montage.
function rewind(ms){return new Promise(done=>{
 const h=ov.querySelector('.c-h'),m=ov.querySelector('.c-m'),lab=ov.querySelector('.fbk-t').firstChild,d=new Date();
 const H=(d.getHours()%12+d.getMinutes()/60)*30,M=d.getMinutes()*6,t0=performance.now();let last=0;
 const f=now=>{if(!ov)return done();const t=Math.min(1,(now-t0)/ms),hrs=24*t*t*t;
  h.setAttribute('transform',`rotate(${H-hrs*30} 100 100)`);m.setAttribute('transform',`rotate(${M-hrs*360} 100 100)`);
  const k=Math.floor(hrs);if(k!==last){last=k;lab.nodeValue=`${k} hour${k>1?'s':''} back`;ov.classList.add('blink');setTimeout(()=>ov&&ov.classList.remove('blink'),45)}
  t<1?requestAnimationFrame(f):done()};requestAnimationFrame(f)})}
door.addEventListener('click',async e=>{
 if(still.matches||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();if(busy)return;busy=true;left=false;
 const href=door.href.split('#')[0]+'#flashback',g=door.querySelector('.gate').getBoundingClientRect();
 door.classList.add('open');
 ov=document.createElement('div');ov.className='fbk';
 ov.style.setProperty('--x',`${g.left+g.width/2}px`);ov.style.setProperty('--y',`${g.top+g.height*.75}px`);
 ov.innerHTML=`<div class="fbk-swirl"></div>${face()}<p class="fbk-t" aria-hidden="true">Now<small>Rewinding the day · tap to skip</small></p><div class="fbk-w"></div>`;
 ov.addEventListener('click',()=>go(href));
 document.body.append(ov);
 await wait(600);if(!ov)return;ov.classList.add('in');
 await wait(450);await rewind(2700);if(!ov)return;
 ov.querySelector('.fbk-t').firstChild.nodeValue='24 hours back';ov.classList.add('out');
 await wait(480);go(href)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&ov)go(door.href.split('#')[0]+'#flashback')});
// Back button: the browser may restore this page mid-animation, so put the door back.
addEventListener('pageshow',e=>{if(!e.persisted)return;if(ov)ov.remove();ov=null;busy=false;door.classList.remove('open')});
})();
