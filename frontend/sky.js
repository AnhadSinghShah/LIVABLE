/* LIVABLE sky: a dusk cloudscape over a city skyline, drawn in code. It is an illustration, not a photograph.
   The home page hero uses the licensed photographs in PHOTO instead; the swipe view's intro card still uses the drawing. */
'use strict';
// Hero photographs: real places in each city, from Wikimedia Commons under the licence named, self-hosted in img/city/
// (<city>-1600.webp, -900.webp and a 3:4 crop -tall.webp for phones; resized and re-encoded). Credit and licence are shown under the page, as the licences require.
const PHOTO={bhopal:'img/city/bhopal',dehradun:'img/city/dehradun',delhi:'img/city/delhi',mumbai:'img/city/mumbai',bengaluru:'img/city/bengaluru'};
const PHOTO_CREDIT={
 bhopal:{pos:'44% 50%',what:'Taj-ul-Masajid reflected in the lake at sunset, Bhopal',by:'Sutanu Mandal',lic:'CC BY-SA 4.0',licUrl:'https://creativecommons.org/licenses/by-sa/4.0/',src:'https://commons.wikimedia.org/wiki/File:Taj-ul-masajid_and_lake.jpg',taken:'2016-03-25'},
 dehradun:{edit:'cropped and resized',what:'Evening clouds over Dehradun and the hills beyond',by:'HarshKushwaha7',lic:'CC BY-SA 4.0',licUrl:'https://creativecommons.org/licenses/by-sa/4.0/',src:'https://commons.wikimedia.org/wiki/File:Dehradun_Cloud_View.jpg',taken:'2024-08-28'},
 delhi:{pos:'56% 50%',what:'India Gate at dusk, New Delhi',by:'Levindasari',lic:'CC BY-SA 4.0',licUrl:'https://creativecommons.org/licenses/by-sa/4.0/',src:'https://commons.wikimedia.org/wiki/File:India_Gate_from_a_distance.jpg',taken:'2017-05-16'},
 mumbai:{what:'Marine Drive and Marine Lines at blue hour, Mumbai',by:'Dr Vikramjit Kakati',lic:'CC BY-SA 4.0',licUrl:'https://creativecommons.org/licenses/by-sa/4.0/',src:'https://commons.wikimedia.org/wiki/File:Marine_Lines_Mumbai_2021.jpg',taken:'2021-07-29'},
 bengaluru:{pos:'62% 50%',what:'Vidhana Soudha lit at night, Bengaluru',by:'Sai23ganesh',lic:'CC BY-SA 4.0',licUrl:'https://creativecommons.org/licenses/by-sa/4.0/',src:'https://commons.wikimedia.org/wiki/File:Vidhana_Soudha_in_night_4.jpg',taken:'2018-10-28'}};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const rs=s=>()=>(s=(s*16807)%2147483647)/2147483647;
function fbm(W,H,cells,oct,sd){seed=sd;const out=new Float32Array(W*H);let amp=1,tot=0;
 for(let o=0;o<oct;o++){const cx=cells<<o,cy=Math.max(2,Math.round(cells*H/W))<<o,g=new Float32Array(cx*(cy+1));for(let i=0;i<g.length;i++)g[i]=rnd();
  for(let y=0;y<H;y++){const fy=y/H*cy,iy=fy|0,ty=fy-iy,sy=ty*ty*(3-2*ty);for(let x=0;x<W;x++){const fx=x/W*cx,ix=fx|0,tx=fx-ix,sx=tx*tx*(3-2*tx),i0=ix%cx,i1=(ix+1)%cx;
   const a=g[iy*cx+i0],b=g[iy*cx+i1],c=g[(iy+1)*cx+i0],e=g[(iy+1)*cx+i1];out[y*W+x]+=amp*((a+(b-a)*sx)*(1-sy)+(c+(e-c)*sx)*sy)}}
  tot+=amp;amp*=.5}
 for(let i=0;i<out.length;i++)out[i]/=tot;return out}
function skyPath(W,H,sd){seed=sd;let d='',x=-10;
 while(x<W+20){const r=rnd();let w=24+rnd()*52;const h=H*(.16+rnd()*.4);
  if(r<.07){const bw=w*1.5,bh=h*.5,dr=bw*.3,cx=x+bw/2,top=H-bh;d+=`M${x} ${H}V${top}H${x+bw}V${H}Z M${cx-dr} ${top}A${dr} ${dr*1.15} 0 0 1 ${cx+dr} ${top}Z M${cx-.8} ${top-dr*1.15+1}v-9h1.6v9Z`;
   for(const mx of [x-2,x+bw-4]){const mh=Math.min(H*.96,bh+dr*2.6);d+=`M${mx} ${H}V${H-mh}h6V${H}Z M${mx-1.5} ${H-mh}a4.5 5.5 0 0 1 9 0Z M${mx+2.4} ${H-mh-5}v-6h1.2v6Z`}w=bw+6}
  else if(r<.12){const bw=w*1.1,bh=h*.32,sh=Math.min(H*.6,h*.9),t=H-bh;d+=`M${x} ${H}V${t}H${x+bw}V${H}Z M${x+bw*.14} ${t}C${x+bw*.14} ${t-sh*.55} ${x+bw*.4} ${t-sh*.86} ${x+bw/2} ${t-sh}C${x+bw*.6} ${t-sh*.86} ${x+bw*.86} ${t-sh*.55} ${x+bw*.86} ${t}Z`;w=bw}
  else if(r<.16){const tw=w*.75,th=Math.min(H*.85,h*1.1);d+=`M${x+tw*.18} ${H}L${x+tw*.34} ${H-th*.62}h2.4L${x+tw*.26} ${H}Z M${x+tw*.82} ${H}L${x+tw*.66} ${H-th*.62}h-2.4L${x+tw*.74} ${H}Z M${x} ${H-th*.6}V${H-th}h${tw}V${H-th*.6}Z`;w=tw}
  else if(r<.19){const th=H*(.62+rnd()*.3);d+=`M${x} ${H}L${x+5} ${H-th}h2L${x+12} ${H}Z`;w=14}
  else{d+=`M${x} ${H}V${H-h}`;if(rnd()<.3){const s=w*.3;d+=`H${x+s}V${H-h-H*.05}H${x+w-s}V${H-h}`}d+=`H${x+w}V${H}Z`}
  x+=w+rnd()*5}
 return d}
const SC={
 bhopal:{seed:7,sun:[.8,.46],hz:.72,cloud:1.05,haze:.7,water:true,cityH:.075},
 dehradun:{seed:12,sun:[.24,.44],hz:.74,cloud:.95,haze:.8,hills:true,water:false,cityH:.07},
 delhi:{seed:19,sun:[.66,.5],hz:.76,cloud:.8,haze:1.2,water:false,cityH:.08},
 mumbai:{seed:27,sun:[.3,.48],hz:.7,cloud:1,haze:.8,water:true,cityH:.11},
 bengaluru:{seed:31,sun:[.74,.42],hz:.75,cloud:1.1,haze:.6,water:false,cityH:.09}};
let R=rs(1);
function scene(cv,o){
 const W=cv.width,H=cv.height,ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),d=img.data;
 const n=fbm(W,H,3,5,o.seed),hz=Math.round(o.hz*H),sx=o.sun[0]*W,sy=o.sun[1]*H,D=new Float32Array(W*H);
 for(let y=0;y<hz;y++){const t=y/hz,band=Math.min(1,t/.42)*(1-Math.max(0,(t-.86)/.14));
  for(let x=0;x<W;x++){const i=y*W+x,side=1-Math.abs(x/W-o.sun[0])*.35,th=.7-.24*band*o.cloud*side;D[i]=Math.max(0,Math.min(1,(n[i]-th)*7.5))}}
 R=rs(o.seed*7+1);
 for(let y=0;y<hz;y++){const t=y/hz;
  const k1=Math.min(1,t/.6),k2=Math.max(0,(t-.6)/.4);
  const sr=18+(70-18)*k1+(226-70)*k2*k2,sg=27+(76-27)*k1+(150-76)*k2*k2,sb=42+(96-42)*k1+(104-96)*k2*k2;
  for(let x=0;x<W;x++){const i=y*W+x,dx=x-sx,dy=(y-sy)*1.25,ds=Math.sqrt(dx*dx+dy*dy)/W,gl=Math.exp(-ds*7),gb=Math.exp(-ds*2.2)*.22;
   let r=sr+255*gl*.95+240*gb,g=sg+190*gl*.95+150*gb,b=sb+130*gl*.95+90*gb;
   const den=D[i];
   if(den>0){const len=Math.hypot(sx-x,sy-y)||1,ox=Math.round((sx-x)/len*6),oy=Math.round((sy-y)/len*6),xx=Math.min(W-1,Math.max(0,x+ox)),yy=Math.min(hz-1,Math.max(0,y+oy));
    let l=Math.max(0,Math.min(1,(n[i]-n[yy*W+xx])*7+.3+gl*.9));l=l*l*(3-2*l);
    const base=(.55+.45*(1-t))*(.8+.5*(n[i]-.5));
    const cr=(46+20*base)+(255-(46+20*base))*l,cg=(44+14*base)+(198-(44+14*base))*l,cb=(54+10*base)+(150-(54+10*base))*l;
    const a=Math.pow(den,.75);r+=(cr-r)*a;g+=(cg-g)*a;b+=(cb-b)*a}
   const hzf=Math.exp(-(hz-y)/(H*.05))*o.haze;r+=(205-r)*hzf*.55;g+=(140-g)*hzf*.55;b+=(98-b)*hzf*.55;
   const k=i*4;d[k]=r;d[k+1]=g;d[k+2]=b;d[k+3]=255}}
 for(let y=hz;y<H;y++){const f=(y-hz)/(H-hz);
  for(let x=0;x<W;x++){const k=(y*W+x)*4;
   if(o.water){const ry=Math.max(0,hz-1-Math.round((y-hz)*1.15)),ox=Math.round(Math.sin(y*.85+x*.015)*(1+f*6)),xx=Math.min(W-1,Math.max(0,x+ox)),j=(ry*W+xx)*4,m=.5-.28*f;
    d[k]=d[j]*m+8;d[k+1]=d[j+1]*m+7;d[k+2]=d[j+2]*m+8}
   else{d[k]=36-24*f;d[k+1]=28-19*f;d[k+2]=26-17*f}
   d[k+3]=255}}
 for(let i=0;i<d.length;i+=4){const q=(R()-.5)*16;d[i]+=q;d[i+1]+=q;d[i+2]+=q}
 ctx.putImageData(img,0,0);
 if(o.hills){for(const [k,c,amp] of [[0,'rgba(120,88,82,.75)',.2],[1,'rgba(64,48,46,.9)',.13]]){const r2=rs(o.seed+k*9);const ph=[r2()*6,r2()*6,r2()*6];ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,hz);
   for(let x=0;x<=W;x+=3){const u=x/W;ctx.lineTo(x,hz-H*amp*(.55+.25*Math.sin(u*5+ph[0])+.12*Math.sin(u*13+ph[1])+.05*Math.sin(u*31+ph[2])))}ctx.lineTo(W,hz);ctx.fill()}}
 const near=new Path2D(skyPath(1600,220,o.seed*3+5)),far=new Path2D(skyPath(1600,220,o.seed*5+2));
 const ch=H*o.cityH;
 ctx.save();ctx.translate(-W*.02,hz);ctx.scale(W*1.04/1600,ch*1.25/220);ctx.translate(0,-220);ctx.fillStyle='rgba(98,66,58,.85)';ctx.fill(far);ctx.restore();
 ctx.save();ctx.translate(-W*.03,hz+1);ctx.scale(W*1.06/1600,ch/220);ctx.translate(0,-220);ctx.fillStyle='#15100f';ctx.fill(near);ctx.restore();
 const L=rs(o.seed+3);ctx.fillStyle='rgba(255,190,130,.85)';const sxk=W*1.06/1600,syk=ch/220;
 for(let i=0;i<Math.round(W/5);i++){const px=L()*1600,py=220-L()*200;if(ctx.isPointInPath(near,px,py)){const X=-W*.03+px*sxk,Y=hz+1-(220-py)*syk;if(Y<hz-2)ctx.fillRect(X,Y,Math.max(1,W/700),Math.max(1,W/600))}}
 if(o.water){ctx.save();ctx.globalAlpha=.28;ctx.translate(-W*.03,hz+1);ctx.scale(W*1.06/1600,-ch*.8/220);ctx.translate(0,-220);ctx.fillStyle='#0d0a0a';ctx.fill(near);ctx.restore();
  ctx.fillStyle='rgba(255,200,150,.35)';ctx.fillRect(0,hz,W,1)}
}
const skySize=(r,maxW)=>{const w=Math.min(maxW,Math.max(320,Math.round(r.width*.6)));return [w,Math.max(200,Math.round(w*(r.height||w*.6)/(r.width||1)))]};
function drawSky(cv,key,maxW,r=cv&&cv.getBoundingClientRect()){if(!cv)return;[cv.width,cv.height]=skySize(r,maxW);scene(cv,SC[key])}
// Pages call paintSky. The drawing runs in sky-worker.js where the browser allows it, so the page never
// freezes while a sky is painted; older browsers draw it on the page as before. Each sky is drawn once per size.
const SKYC={},skyP={};let skyW=null,skyN=0;
function skyWorker(){if(skyW===null){skyW=false;if(typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined')try{
 skyW=new Worker('sky-worker.js');skyW.onmessage=e=>{const p=skyP[e.data.id];delete skyP[e.data.id];if(p)e.data.bmp?p.ok(e.data.bmp):p.no(e.data.err)};
 skyW.onerror=()=>{skyW=false;for(const id in skyP){skyP[id].no('worker');delete skyP[id]}}}catch(e){skyW=false}}return skyW}
function skyBitmap(key,w,h){const k=key+':'+w+'x'+h;
 return SKYC[k]||(SKYC[k]=new Promise((ok,no)=>{const wk=skyWorker();if(!wk)return no('no worker');const id=++skyN;skyP[id]={ok,no};wk.postMessage({key,w,h,id})})
  .catch(()=>{const c=document.createElement('canvas');c.width=w;c.height=h;scene(c,SC[key]);return c}))}
function paintSky(cv,key,maxW,r=cv.getBoundingClientRect(),still=()=>true){const [w,h]=skySize(r,maxW);
 return skyBitmap(key,w,h).then(src=>{if(!still())return cv;cv.width=w;cv.height=h;cv.getContext('2d').drawImage(src,0,0);cv.classList.add('lit');return cv})}
// Pre-draws other cities' skies, only when that costs the page nothing (in the worker).
function warmSkies(keys,maxW,r){if(skyWorker()){const [w,h]=skySize(r,maxW);for(const k of keys)skyBitmap(k,w,h)}}
