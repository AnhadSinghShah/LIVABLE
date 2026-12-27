/* The photo checks of the complaint form, done on the phone before anything is sent (docs/complaints.md). Arithmetic on brightness first; then Cloudflare's AI says whether it shows the problem (functions/photo-check.js).
   Pure functions take a grey picture {g: brightness 0-255, w, h}, so tests can run them without a browser (backend/tests/test_report_form.py). */
'use strict';
(root=>{
const grey=d=>{const g=new Float32Array(d.width*d.height);for(let i=0;i<g.length;i++)g[i]=.299*d.data[4*i]+.587*d.data[4*i+1]+.114*d.data[4*i+2];return {g,w:d.width,h:d.height}};
const variance=v=>{let s=0,q=0;for(const x of v){s+=x;q+=x*x}const m=s/v.length;return q/v.length-m*m};
// Edges in the picture: the variance of its Laplacian. The sharpest ninth decides, so a clear subject before a blurry background passes.
function sharp({g,w,h}){let best=0;
 for(let r=0;r<3;r++)for(let c=0;c<3;c++){const v=[];
  for(let y=Math.max(1,Math.floor(h*r/3));y<Math.min(h-1,Math.floor(h*(r+1)/3));y++)for(let x=Math.max(1,Math.floor(w*c/3));x<Math.min(w-1,Math.floor(w*(c+1)/3));x++){const i=y*w+x;v.push(4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w])}
  if(v.length)best=Math.max(best,variance(v))}
 // a dark street has faint edges even when it is sharp, so the picture is judged as if its brightest part were white
 const top=Math.max(20,Float32Array.from(g).sort()[Math.floor(g.length*.99)]);return best*(255/top)**2}
// shortcut: LIMIT was set on five crops of LIVABLE's own Bhopal photograph, sharp (555 and up, even at a tenth of the light) and blurred (45 and down), not on real complaints; look at it again after the first 50 photos.
const LIMIT=60,blurry=p=>sharp(p)<LIMIT;
// dHash: shrink to 9 by 8 squares, then 64 marks, "is this square darker than the one to its right?". Resizing or saving again changes few of them.
function look({g,w,h}){const s=[];
 for(let r=0;r<8;r++)for(let c=0;c<9;c++){let t=0,n=0;for(let y=Math.floor(h*r/8);y<Math.floor(h*(r+1)/8);y++)for(let x=Math.floor(w*c/9);x<Math.floor(w*(c+1)/9);x++){t+=g[y*w+x];n++}s.push(t/n)}
 let hex='';for(let r=0;r<8;r++)for(let k=0;k<2;k++){let b=0;for(let c=0;c<4;c++)b=b*2+(s[r*9+k*4+c]<s[r*9+k*4+c+1]?1:0);hex+=b.toString(16)}
 return hex}
const apart=(a,b)=>{let n=0;for(let i=0;i<16;i++)for(let x=parseInt(a[i],16)^parseInt(b[i],16);x;x>>=1)n+=x&1;return n},same=(a,b)=>apart(a,b)<=5; // 5: the database uses the same limit (0032)
// What a camera or a browser writes beside the picture (place, time, phone model) sits in the APP1 to APP15 and comment parts of a JPEG, before the picture.
// Drawing on a canvas already leaves the camera's behind; some browsers add small ones of their own, so all are cut. Null when it is not a JPEG. APP14 stays: it only says how colours are kept.
function strip(b){if(b[0]!==255||b[1]!==216)return null;const out=[b.subarray(0,2)];
 for(let i=2;i+4<b.length;){const m=b[i+1],end=i+2+b[i+2]*256+b[i+3];if(b[i]!==255)return null;if(m===218){out.push(b.subarray(i));return out}
  if(!(m>=225&&m<=239&&m!==238||m===254))out.push(b.subarray(i,end));i=end}
 return null}
const draw=(bmp,most)=>{const k=Math.min(1,most/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*k));c.height=Math.max(1,Math.round(bmp.height*k));
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,c.width,c.height);return c};
// A chosen file -> {blob, look, canvas}. Drawing it on a canvas and saving that leaves the camera's notes behind. Throws 'unreadable', 'small' or 'blurry'.
async function prepare(file){let bmp;
 try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>createImageBitmap(file))}catch(e){throw new Error('unreadable')}
 if(Math.min(bmp.width,bmp.height)<300)throw new Error('small');
 const small=draw(bmp,500),p=grey(small.getContext('2d').getImageData(0,0,small.width,small.height));
 if(blurry(p))throw new Error('blurry');
 const made=await new Promise(ok=>draw(bmp,1600).toBlob(ok,'image/jpeg',.8)),parts=made&&strip(new Uint8Array(await made.arrayBuffer()));
 if(!parts)throw new Error('unreadable');
 return {blob:new Blob(parts,{type:'image/jpeg'}),look:look(p),canvas:small}}
// Does the photo show this kind of problem ('photo') or a place ('place')? 'yes', 'unsure', 'no', or null when nobody could look: then it passes, and the owner decides.
async function belongs(s,need,shot){try{const b=await new Promise(ok=>s.canvas.toBlob(ok,'image/jpeg',.75));
 return (await (await fetch(`/photo-check?need=${need}&shot=${shot}`,{method:'POST',credentials:'omit',headers:{'Content-Type':'image/jpeg'},body:b,signal:AbortSignal.timeout(12000)})).json()).match}catch(e){return null}}
root.LIVABLE_PHOTO={belongs,sharp,blurry,look,apart,same,strip,prepare,LIMIT};
})(typeof window==='undefined'?globalThis:window);
