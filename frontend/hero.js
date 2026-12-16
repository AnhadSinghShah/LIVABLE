/* LIVABLE hero: a light moving layer over each city's painted sky (sky.js), plus pointer and scroll parallax.
   It is decoration, not data. Nothing here is a reading, a forecast or a live view of the city.
   bhopal: lake glints and birds · dehradun: valley mist and birds · delhi: kites
   mumbai: sea glints and gulls · bengaluru: falling blossom
   Runs at most 30 frames a second, only while the hero is on screen and the tab is open, and not at all with
   "reduce motion" on. */
'use strict';
window.LIVABLE_HERO=(()=>{
const RM=matchMedia('(prefers-reduced-motion: reduce)'),FINE=matchMedia('(pointer: fine)');
const THEME={bhopal:{glints:46,birds:6},dehradun:{mist:5,birds:4},delhi:{kites:5},mumbai:{glints:64,birds:4},bengaluru:{petals:20}};
const rnd=(a,b)=>a+Math.random()*(b-a);
let frame,sky,bot,cv,ctx,W=0,H=0,dpr=1,key='',o={},P=[],raf=0,last=0,t=0,onScreen=true,px=-1e4,py=-1e4,kick=0,mx=0,my=0,tx=0,ty=0,ripples=[],mist=null;

function mistSprite(){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(128,32,0,128,32,128);
 r.addColorStop(0,'rgba(236,222,210,.55)');r.addColorStop(1,'rgba(236,222,210,0)');g.setTransform(1,0,0,.25,0,24);g.fillStyle=r;g.fillRect(0,0,256,256);return c}

function build(){
 const th=THEME[key]||{},sc=(typeof SC!=='undefined'&&SC[key])||{hz:.72,sun:[.5,.45]},hz=sc.hz*H,sx=sc.sun[0]*W,s=dpr;
 o={hz,sx,water:!!sc.water};P=[];ripples=[];
 for(let i=0;i<(th.glints||0);i++){const spread=rnd(-1,1)*rnd(0,1);P.push({k:'g',x:sx+spread*W*.32,y:rnd(hz+3*s,H*.98),w:rnd(6,18)*s,ph:rnd(0,7),sp:rnd(1.2,2.6)})}
 for(let i=0;i<(th.birds||0);i++)P.push({k:'b',x:rnd(0,W),y:rnd(H*.14,hz-H*.12),vx:rnd(14,26)*s*(Math.random()<.5?-1:1),vy:0,sz:rnd(5,8)*s,ph:rnd(0,7)});
 if(th.mist){mist=mist||mistSprite();for(let i=0;i<th.mist;i++)P.push({k:'m',x:rnd(-W*.3,W),y:hz-rnd(H*.02,H*.16),w:rnd(.5,.9)*W,h:rnd(.08,.14)*H,vx:rnd(4,10)*s,a:rnd(.35,.7)})}
 for(let i=0;i<(th.kites||0);i++)P.push({k:'k',ax:rnd(.08,.92)*W,ay:rnd(.12,.42)*H,vx:rnd(-4,4)*s,ph:rnd(0,7),sz:rnd(7,11)*s,ox:0,oy:0});
 for(let i=0;i<(th.petals||0);i++)P.push({k:'p',x:rnd(0,W),y:rnd(-H,H),vy:rnd(16,30)*s,vx:0,r:rnd(2.2,4)*s,ph:rnd(0,7),rot:rnd(0,3)})}

function size(force){const w=cv.offsetWidth,h=cv.offsetHeight;if(!w||!h)return;dpr=Math.min(devicePixelRatio||1,2);
 if(force||cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);W=cv.width;H=cv.height;build()}}

// birds, petals and kites move away from the pointer; a click or tap pushes harder
function push(p,ox='x',oy='y',f=1){const dx=p[ox]-px,dy=p[oy]-py,R=(110+kick*160)*dpr,d=Math.hypot(dx,dy);if(d>R||d<1)return;const k=(1-d/R)*(1+kick*3)*f;p[ox]+=dx/d*k*6*dpr;p[oy]+=dy/d*k*6*dpr}

function draw(dt){
 ctx.clearRect(0,0,W,H);const s=dpr;kick=Math.max(0,kick-dt*1.5);
 for(const p of P){
  if(p.k==='g'){let a=Math.pow(Math.max(0,Math.sin(t*p.sp+p.ph)),4)*(1-Math.min(1,Math.abs(p.x-o.sx)/(W*.34)))*.85;
   const d=Math.hypot(p.x-px,p.y-py);if(d<150*s)a=Math.min(1,a*(1+(1-d/(150*s))*2.5)+.08*(1-d/(150*s)));
   if(a>.02){ctx.fillStyle=`rgba(255,212,160,${a.toFixed(3)})`;ctx.fillRect(p.x-p.w/2,p.y,p.w,Math.max(1,s))}}
  else if(p.k==='b'){p.x+=p.vx*dt;p.y+=Math.sin(t*.6+p.ph)*4*s*dt;push(p);
   if(p.vx>0&&p.x>W+20*s)p.x=-20*s;else if(p.vx<0&&p.x<-20*s)p.x=W+20*s;p.y=Math.max(H*.06,Math.min(o.hz-6*s,p.y));
   const f=Math.sin(t*7+p.ph),tip=-p.sz*.5*f,z=p.sz;
   ctx.strokeStyle='rgba(24,16,16,.78)';ctx.lineWidth=1.3*s;ctx.beginPath();ctx.moveTo(p.x-z,p.y+tip);ctx.quadraticCurveTo(p.x-z*.45,p.y-z*.2,p.x,p.y);ctx.quadraticCurveTo(p.x+z*.45,p.y-z*.2,p.x+z,p.y+tip);ctx.stroke()}
  else if(p.k==='m'){p.x+=p.vx*dt;if(p.x>W)p.x=-p.w;ctx.globalAlpha=p.a;ctx.drawImage(mist,p.x,p.y-p.h/2,p.w,p.h);ctx.globalAlpha=1}
  else if(p.k==='k'){p.ax+=p.vx*dt;if(p.ax>W+30*s)p.ax=-30*s;if(p.ax<-30*s)p.ax=W+30*s;p.ox*=.94;p.oy*=.94;
   const k0={x:p.ax+p.ox,y:p.ay+p.oy};push(k0);p.ox=k0.x-p.ax;p.oy=k0.y-p.ay;
   const x=k0.x+Math.sin(t*.7+p.ph)*12*s,y=k0.y+Math.sin(t*1.1+p.ph)*6*s,r=Math.sin(t*.9+p.ph)*.25,z=p.sz;
   ctx.strokeStyle='rgba(30,20,20,.22)';ctx.lineWidth=s;ctx.beginPath();ctx.moveTo(x,y+z);ctx.quadraticCurveTo(x-H*.05,y+(o.hz-y)*.6,x-H*.12,o.hz);ctx.stroke();
   ctx.save();ctx.translate(x,y);ctx.rotate(r);ctx.fillStyle='rgba(28,18,20,.85)';ctx.beginPath();ctx.moveTo(0,-z);ctx.lineTo(z*.8,0);ctx.lineTo(0,z);ctx.lineTo(-z*.8,0);ctx.closePath();ctx.fill();
   ctx.strokeStyle='rgba(28,18,20,.6)';ctx.beginPath();ctx.moveTo(0,z);ctx.quadraticCurveTo(z*.6*Math.sin(t*3+p.ph),z*1.8,0,z*2.6);ctx.stroke();ctx.restore()}
  else if(p.k==='p'){p.y+=p.vy*dt;p.vx*=.95;p.x+=(Math.sin(t*.9+p.ph)*10*s+p.vx)*dt;p.rot+=dt*.8;push(p,'x','y',.6);
   if(p.y>H+10*s){p.y=-10*s;p.x=rnd(0,W)}
   ctx.fillStyle='rgba(206,160,226,.8)';ctx.beginPath();ctx.ellipse(p.x,p.y,p.r,p.r*.55,p.rot,0,6.283);ctx.fill()}}
 // a tap on the water draws a ripple
 ripples=ripples.filter(r=>t-r.t0<1.6);for(const r of ripples){const a=(t-r.t0)/1.6,R=(10+90*a)*s;
  ctx.strokeStyle=`rgba(255,214,170,${(.5*(1-a)).toFixed(3)})`;ctx.lineWidth=1.2*s;ctx.beginPath();ctx.ellipse(r.x,r.y,R,R*.2,0,0,6.283);ctx.stroke()}}

function loop(now){raf=0;if(!running())return;raf=requestAnimationFrame(loop);
 const dt=Math.min(.1,(now-(last||now))/1000);if(last&&now-last<32)return;last=now;t+=dt;
 tx+=(mx-tx)*.06;ty+=(my-ty)*.06;place();draw(dt)}
const running=()=>onScreen&&!document.hidden&&!RM.matches&&!!key;
function wake(){if(running()&&!raf){last=0;raf=requestAnimationFrame(loop)}if(RM.matches&&ctx)ctx.clearRect(0,0,W,H)}

// parallax: the sky follows the mouse a little, and scrolls slower than the page
function place(){const y=Math.max(0,Math.min(scrollY,frame.offsetHeight));if(RM.matches){sky.style.transform='';bot.style.transform='';bot.style.opacity='';return}
 sky.style.transform=`translate3d(${(-tx*14).toFixed(1)}px,${(y*.35-ty*10).toFixed(1)}px,0)`;
 bot.style.transform=y?`translate3d(0,${(y*.15).toFixed(1)}px,0)`:'';bot.style.opacity=y?String(Math.max(0,1-y/(frame.offsetHeight*.7)).toFixed(3)):''}

function init(f,s,c,b){frame=f;sky=s;cv=c;bot=b;ctx=cv.getContext('2d');
 new IntersectionObserver(es=>{onScreen=es[es.length-1].isIntersecting;wake()}).observe(frame);
 document.addEventListener('visibilitychange',wake);RM.addEventListener&&RM.addEventListener('change',()=>{place();wake()});
 let sq=0;addEventListener('scroll',()=>{if(!sq)sq=requestAnimationFrame(()=>{sq=0;place()})},{passive:true});
 let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{size();place()},200)});
 const at=e=>{const r=cv.getBoundingClientRect();px=(e.clientX-r.left)*W/r.width;py=(e.clientY-r.top)*H/r.height};
 frame.addEventListener('pointermove',e=>{at(e);if(FINE.matches&&e.pointerType==='mouse'){const r=frame.getBoundingClientRect();mx=(e.clientX-r.left)/r.width*2-1;my=(e.clientY-r.top)/r.height*2-1}},{passive:true});
 frame.addEventListener('pointerleave',()=>{px=py=-1e4;mx=my=0});
 frame.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;at(e);kick=1;if(o.water&&py>o.hz)ripples.push({x:px,y:py,t0:t})},{passive:true});
 place()}
function set(k){key=k;if(cv)size(true);wake()}
return {init,set,place};
})();
