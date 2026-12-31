/* LIVABLE hero: a light moving layer over each city's painted sky (sky.js), plus pointer and scroll parallax.
   It is decoration, not data. Nothing here is a reading, a forecast or a live view of the city.
   Every city: windows lighting up and going dark on its skyline, traffic lights along the waterfront or road,
   slow clouds, and now and then a plane's blinking lights. On top of that:
   Over a photograph only PHOTO_FX runs. Dehradun also gets light snow in December, January and February.
 bhopal: lake glints, boats and birds · dehradun: valley mist, lights on the hills and birds · delhi: kites and birds
   mumbai: sea glints, boats and gulls · bengaluru: falling blossom and birds
   lucknow: glints on the Gomti, kites and birds
   Runs at most 30 frames a second, only while the hero is on screen and the tab is open, and not at all with
   "reduce motion" on. */
'use strict';
window.LIVABLE_HERO=(()=>{
const RM=matchMedia('(prefers-reduced-motion: reduce)'),FINE=matchMedia('(pointer: fine)');
const THEME={
 bhopal:{glints:46,birds:9,boats:3,lights:80,cars:10,clouds:3},
 dehradun:{mist:7,birds:7,lights:90,cars:6,clouds:3},
 delhi:{kites:8,birds:6,lights:100,cars:16,clouds:2},
 mumbai:{glints:64,birds:6,boats:5,lights:130,cars:18,clouds:3},
 bengaluru:{petals:22,birds:6,lights:100,cars:14,clouds:3},
 lucknow:{glints:34,kites:6,birds:8,lights:90,cars:12,clouds:3}};
// Over a photograph (sky.js PHOTO) the drawn birds, boats and lights would sit in the wrong places, so only these run.
// Dehradun gets a light snowfall in December, January and February: a seasonal touch, not a weather report.
const WINTER=[11,0,1].includes(new Date().getMonth());
const PHOTO_FX={dehradun:WINTER?{snow:46}:{}};
if(WINTER)THEME.dehradun.snow=46; // over the drawn sky too
const rnd=(a,b)=>a+Math.random()*(b-a);
let frame,sky,bot,cv,ctx,W=0,H=0,dpr=1,key='',o={},P=[],raf=0,last=0,t=0,onScreen=true,px=-1e4,py=-1e4,kick=0,mx=0,my=0,tx=0,ty=0,ripples=[],mist=null,skySrc=null,plane=null,planeAt=0;

function mistSprite(){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(128,128,0,128,128,128);
 r.addColorStop(0,'rgba(236,222,210,.55)');r.addColorStop(1,'rgba(236,222,210,0)');g.setTransform(1,0,0,.25,0,0);g.fillStyle=r;g.fillRect(0,0,256,256);return c}

// windows: lit points placed only where the painted sky has a dark building or hill, read from the sky picture
function lights(){P=P.filter(p=>p.k!=='l');const n=(THEME[key]||{}).lights||0;if(!skySrc||!n||!W)return;
 const w=skySrc.width,h=skySrc.height,y0=Math.max(0,Math.round(o.hz/H*h-h*.3)),y1=Math.round(o.hz/H*h)-1;if(y1<=y0)return;
 let d;try{d=skySrc.getContext('2d').getImageData(0,y0,w,y1-y0).data}catch(e){return}
 for(let i=0,got=0;i<n*40&&got<n;i++){const x=Math.random()*w|0,y=Math.random()*(y1-y0)|0,k=(y*w+x)*4;
  if(d[k]*.3+d[k+1]*.59+d[k+2]*.11<55){got++;P.push({k:'l',x:x*W/w,y:(y+y0)*H/h,ph:rnd(0,7),sp:rnd(.4,1.6),on:Math.random()<.8,c:Math.random()<.2?'214,232,255':'255,196,128'})}}}
function newPlane(){const r=Math.random()<.5;plane={x:r?-30*dpr:W+30*dpr,y:rnd(.08,.3)*H,vx:(r?1:-1)*rnd(22,34)*dpr}}
function build(){
 const ph=typeof PHOTO!=='undefined'&&!!PHOTO[key],th=(ph?PHOTO_FX[key]:THEME[key])||{},sc=(typeof SC!=='undefined'&&SC[key])||{hz:.72,sun:[.5,.45]},hz=sc.hz*H,sx=sc.sun[0]*W,s=dpr;
 o={hz,sx,water:!!sc.water&&!ph,photo:ph};P=[];ripples=[];
 for(let i=0;i<(th.snow||0);i++){const z=Math.random();P.push({k:'w',x:rnd(0,W),y:rnd(-H,H),vy:(10+z*22)*s,r:(.7+z*1.7)*s,ph:rnd(0,7),a:.3+z*.5})}
 for(let i=0;i<(th.glints||0);i++){const spread=rnd(-1,1)*rnd(0,1);P.push({k:'g',x:sx+spread*W*.32,y:rnd(hz+3*s,H*.98),w:rnd(6,18)*s,ph:rnd(0,7),sp:rnd(1.2,2.6)})}
 for(let i=0;i<(th.birds||0);i++)P.push({k:'b',x:rnd(0,W),y:rnd(H*.14,hz-H*.12),vx:rnd(14,26)*s*(Math.random()<.5?-1:1),vy:0,sz:rnd(5,8)*s,ph:rnd(0,7)});
 if(th.mist){mist=mist||mistSprite();for(let i=0;i<th.mist;i++)P.push({k:'m',x:rnd(-W*.3,W),y:hz-rnd(H*.02,H*.16),w:rnd(.5,.9)*W,h:rnd(.08,.14)*H,vx:rnd(4,10)*s,a:rnd(.35,.7)})}
 for(let i=0;i<(th.kites||0);i++)P.push({k:'k',ax:rnd(.08,.92)*W,ay:rnd(.12,.42)*H,vx:rnd(-4,4)*s,ph:rnd(0,7),sz:rnd(7,11)*s,ox:0,oy:0});
 for(let i=0;i<(th.petals||0);i++)P.push({k:'p',x:rnd(0,W),y:rnd(-H,H),vy:rnd(16,30)*s,vx:0,r:rnd(2.2,4)*s,ph:rnd(0,7),rot:rnd(0,3)});
 if(th.clouds){mist=mist||mistSprite();for(let i=0;i<th.clouds;i++)P.unshift({k:'m',x:rnd(-W*.4,W),y:rnd(.08,.4)*H,w:rnd(.6,1.1)*W,h:rnd(.12,.22)*H,vx:rnd(3,7)*s,a:rnd(.12,.24)})}
 for(let i=0;i<(th.cars||0);i++){const r=Math.random()<.5;P.push({k:'c',x:rnd(0,W),y:hz-(r?1.5:3)*s,vx:(r?1:-1)*rnd(30,60)*s,c:r?'255,236,200':'255,70,50'})}
 if(o.water)for(let i=0;i<(th.boats||0);i++){const y=rnd(hz+H*.03,hz+(H-hz)*.6),f=(y-hz)/(H-hz);P.push({k:'s',x:rnd(0,W),y,vx:rnd(3,9)*s*(Math.random()<.5?-1:1),z:(5+f*14)*s,ph:rnd(0,7),lit:Math.random()<.6})}
 plane=null;planeAt=t+rnd(2,8);lights()}

function size(force){const w=cv.offsetWidth,h=cv.offsetHeight;if(!w||!h)return;dpr=FINE.matches?Math.min(devicePixelRatio||1,1.5):1; // phones draw at 1x: the layer is soft ambience and 4x fewer pixels keep switches smooth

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
  else if(p.k==='l'){if(Math.random()<dt*.04)p.on=!p.on;const near=Math.hypot(p.x-px,p.y-py)<120*s;if(!p.on&&!near)continue;
   const a=near?1:.45+.4*Math.sin(t*p.sp+p.ph);ctx.fillStyle=`rgba(${p.c},${a.toFixed(2)})`;ctx.fillRect(p.x,p.y,2*s,2*s)}
  else if(p.k==='c'){p.x+=p.vx*dt;if(p.x>W+10*s)p.x=-10*s;else if(p.x<-10*s)p.x=W+10*s;ctx.fillStyle=`rgba(${p.c},.85)`;ctx.fillRect(p.x,p.y,4*s,1.8*s);ctx.fillStyle=`rgba(${p.c},.3)`;ctx.fillRect(p.x-(p.vx>0?10:-4)*s,p.y,10*s,1.8*s)}
  else if(p.k==='s'){p.x+=p.vx*dt;const z=p.z;if(p.x>W+z*2)p.x=-z*2;else if(p.x<-z*2)p.x=W+z*2;const y=p.y+Math.sin(t*1.3+p.ph)*.6*s;
   ctx.fillStyle='rgba(16,11,11,.88)';ctx.beginPath();ctx.moveTo(p.x-z,y);ctx.lineTo(p.x+z,y);ctx.lineTo(p.x+z*.7,y+z*.28);ctx.lineTo(p.x-z*.7,y+z*.28);ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.moveTo(p.x-z*.1,y-z*1.5);ctx.lineTo(p.x-z*.1,y-z*.08);ctx.lineTo(p.x+z*.75,y-z*.08);ctx.closePath();ctx.fill();
   ctx.fillStyle='rgba(16,11,11,.3)';ctx.fillRect(p.x-z*.7,y+z*.4,z*1.4,z*.5);
   if(p.lit&&Math.sin(t*2+p.ph)>-.6){ctx.fillStyle='rgba(255,200,130,.9)';ctx.fillRect(p.x+z*.5,y-z*.35,1.6*s,1.6*s)}}
  else if(p.k==='w'){p.y+=p.vy*dt;p.x+=Math.sin(t*.7+p.ph)*8*s*dt;push(p,'x','y',.4);if(p.y>H+4*s){p.y=-4*s;p.x=rnd(0,W)}
   ctx.fillStyle=`rgba(250,248,244,${p.a.toFixed(2)})`;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.283);ctx.fill()}
  else if(p.k==='p'){p.y+=p.vy*dt;p.vx*=.95;p.x+=(Math.sin(t*.9+p.ph)*10*s+p.vx)*dt;p.rot+=dt*.8;push(p,'x','y',.6);
   if(p.y>H+10*s){p.y=-10*s;p.x=rnd(0,W)}
   ctx.fillStyle='rgba(206,160,226,.8)';ctx.beginPath();ctx.ellipse(p.x,p.y,p.r,p.r*.55,p.rot,0,6.283);ctx.fill()}}
 // now and then a plane crosses, its lights blinking
 if(!plane&&t>planeAt&&!o.photo)newPlane();if(plane){plane.x+=plane.vx*dt;const on=(t*1.2)%1<.12;ctx.fillStyle='rgba(255,250,240,.8)';ctx.fillRect(plane.x,plane.y,1.6*s,1.6*s);
  if(on){ctx.fillStyle='rgba(255,80,60,.95)';ctx.fillRect(plane.x-(plane.vx>0?4:-4)*s,plane.y+s,2*s,2*s)}
  if(plane.x<-40*s||plane.x>W+40*s){plane=null;planeAt=t+rnd(10,25)}}
 // a tap on the water draws a ripple
 ripples=ripples.filter(r=>t-r.t0<1.6);for(const r of ripples){const a=(t-r.t0)/1.6,R=(10+90*a)*s;
  ctx.strokeStyle=`rgba(255,214,170,${(.5*(1-a)).toFixed(3)})`;ctx.lineWidth=1.2*s;ctx.beginPath();ctx.ellipse(r.x,r.y,R,R*.2,0,0,6.283);ctx.stroke()}}

function loop(now){raf=0;if(!running())return;raf=requestAnimationFrame(loop);
 const dt=Math.min(.1,(now-(last||now))/1000);if(last&&now-last<32)return;last=now;t+=dt;
 tx+=(mx-tx)*.06;ty+=(my-ty)*.06;place();draw(dt)}
const running=()=>onScreen&&!document.hidden&&!RM.matches&&!!key;
function wake(){if(running()&&!raf){last=0;raf=requestAnimationFrame(loop)}if(RM.matches&&ctx)ctx.clearRect(0,0,W,H)}

// parallax: the sky follows the mouse a little, and scrolls slower than the page
// fh (the hero's height) is measured on resize only, and styles are written only when they change,
// so a frame never forces the browser to lay out the page again
let sy=0,fh=0,lastS='',lastB='';
function place(){if(!fh)fh=frame.offsetHeight;const y=Math.max(0,Math.min(sy,fh));
 const S=RM.matches?'':`translate3d(${(-tx*14).toFixed(1)}px,${(y*.35-ty*10).toFixed(1)}px,0)`,B=RM.matches||!y?'':(y*.15).toFixed(1);
 if(S!==lastS)sky.style.transform=lastS=S;
 if(B!==lastB){lastB=B;bot.style.transform=B?`translate3d(0,${B}px,0)`:'';bot.style.opacity=B?Math.max(0,1-y/(fh*.7)).toFixed(3):''}}

function init(f,s,c,b){frame=f;sky=s;cv=c;bot=b;ctx=cv.getContext('2d');
 new IntersectionObserver(es=>{onScreen=es[es.length-1].isIntersecting;wake()}).observe(frame);
 document.addEventListener('visibilitychange',wake);RM.addEventListener&&RM.addEventListener('change',()=>{place();wake()});
 let sq=0;addEventListener('scroll',()=>{sy=scrollY;if(!sq)sq=requestAnimationFrame(()=>{sq=0;place()})},{passive:true});
 let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{fh=0;size();place()},200)});
 const at=e=>{const r=cv.getBoundingClientRect();px=(e.clientX-r.left)*W/r.width;py=(e.clientY-r.top)*H/r.height};
 frame.addEventListener('pointermove',e=>{at(e);if(FINE.matches&&e.pointerType==='mouse'){const r=frame.getBoundingClientRect();mx=(e.clientX-r.left)/r.width*2-1;my=(e.clientY-r.top)/r.height*2-1}},{passive:true});
 frame.addEventListener('pointerleave',()=>{px=py=-1e4;mx=my=0});
 frame.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;at(e);kick=1;if(o.water&&py>o.hz)ripples.push({x:px,y:py,t0:t})},{passive:true});
 sy=scrollY;place()}
function set(k){key=k;if(cv)size(true);wake()}
// called once the city's sky is on the page, so windows can be placed on its buildings
function skyReady(src){skySrc=src;lights()}
return {init,set,place,skyReady};
})();
