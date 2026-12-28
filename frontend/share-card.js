/* A picture for a WhatsApp or Instagram Story, 1080 by 1920, drawn on the phone from public words only: never a photo, a typed line or a name.
   LIVABLE_CARD({kick,title,big,rows,note,label,url,file,text}) answers 'shared', 'saved' (no share sheet here, so it is downloaded) or 'closed'.
   A website cannot post to a Story itself: the phone's share sheet opens, and the person picks WhatsApp or Instagram there. The address is drawn on
   the picture because Instagram drops the text that comes with it. */
'use strict';
(()=>{
// words into lines no wider than max; a word longer than a line is cut
function wrap(width,text,max){
 const out=[];let line='';
 for(let w of String(text).split(/\s+/).filter(Boolean)){
  if(line&&width(`${line} ${w}`)<=max){line+=' '+w;continue}
  if(line)out.push(line);
  while(width(w)>max&&w.length>1){let n=w.length;while(n>1&&width(w.slice(0,n))>max)n--;out.push(w.slice(0,n));w=w.slice(n)}
  line=w}
 return line?[...out,line]:out}
if(typeof document==='undefined'){globalThis.wrapWords=wrap;return}
const W=1080,H=1920,M=96,INK='#0b0b0a',IV='#ece6d9',MUT='#a29c90',BLUSH='#f1bdb4',FONT='"Inter Tight",system-ui,sans-serif';
async function draw(o){
 await Promise.all([500,600].map(w=>document.fonts.load(`${w} 60px "Inter Tight"`).catch(()=>{})));
 const c=Object.assign(document.createElement('canvas'),{width:W,height:H}),g=c.getContext('2d'),font=(s,w=500)=>{g.font=`${w} ${s}px ${FONT}`},width=t=>g.measureText(t).width;
 g.fillStyle=INK;g.fillRect(0,0,W,H);g.textBaseline='alphabetic';
 // a paragraph, made smaller until it fits its number of lines; returns where the next thing starts
 const put=(t,y,size,most,colour,weight)=>{let l;for(let s=size;;s-=4){font(s,weight);l=wrap(width,t,W-2*M);size=s;if(l.length<=most||s<=40)break}
  if(l.length>most){l=l.slice(0,most);l[most-1]=l[most-1].replace(/.$/u,'…')}
  g.fillStyle=colour;for(const x of l){y+=size*1.12;g.fillText(x,M,y)}return y};
 // Instagram and WhatsApp cover about 250 px at the top and the bottom
 font(58,600);g.fillStyle=IV;g.fillText('LIVABLE',M,300);const w=width('LIVABLE');g.fillStyle=BLUSH;g.fillText('*',M+w+4,300);
 let y=put(o.kick||'',330,38,2,MUT)+36;
 y=put(o.title,y,112,6,IV)+40;
 if(o.big)y=put(o.big,y,150,1,BLUSH)+30;
 for(const [k,v] of o.rows||[]){if(y>1380)break;g.fillStyle='#34322d';g.fillRect(M,y+14,W-2*M,2);y=put(k,y+24,32,1,MUT);y=put(v,y,44,2,IV)+14}
 const foot=1500;g.fillStyle=IV;g.fillRect(M,foot,W-2*M,3);
 let f=put(o.label||'',foot+10,34,2,MUT);f=put(o.note||'',f+6,38,2,IV);put(o.url.replace('https://',''),f+4,42,1,BLUSH,600);
 return c}
window.LIVABLE_CARD=async o=>{
 const c=await draw(o),blob=await new Promise(r=>c.toBlob(r,'image/png')),file=new File([blob],`${o.file||'livable'}.png`,{type:'image/png'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],text:o.text||o.url});return 'shared'}
  catch(e){if(e.name==='AbortError')return 'closed'}} // anything else (the tap was too long ago, or it is blocked): save it instead
 const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:file.name});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);return 'saved'};
})();
