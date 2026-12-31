// Which readings and stories are fresh, about this city and worth showing first. Shared by Today on /city and the card view; the searchable archive is not touched.
// pick_stories() in backend/scripts/snapshot.py does the same for the saved copy (test_city_brief.py compares them).
window.LIVABLE_BRIEF=(()=>{
 const HOUR=3600000;
 const cities={bhopal:/\bbhopal\b|भोपाल/i,dehradun:/\b(?:dehra ?dun|doon)\b|देहरादून|दून/i,
  delhi:/\bdelhi\b|दिल्ली/i,mumbai:/\b(?:mumbai|bombay)\b|मुंबई/i,
  bengaluru:/\b(?:bengaluru|bangalore)\b|बेंगलुरु|बेंगलूरु|बेंगलुरू/i,lucknow:/\blucknow\b|लखनऊ/i};
 function recent(value,hours,now=Date.now()){
  const age=now-Date.parse(value);
  return age>=0&&age<=hours*HOUR;
 }
 function measured(r,hours=Infinity,now=Date.now()){
  return r.is_measured!==false&&Number.isFinite(r.value)&&r.value>=0&&recent(r.measured_at,hours,now);
 }
 // A repeated station sample must not turn a sparse series into a 24h verdict.
 function hourly(rows,now=Date.now()){
  const slots=new Map();
  for(const r of rows){
   if(!measured(r,24,now))continue;
   const t=Date.parse(r.measured_at);
   const key=JSON.stringify([r.station_name,r.pollutant,Math.floor((t+19800000)/HOUR)]);
   if(!slots.has(key)||Date.parse(slots.get(key).measured_at)<t)slots.set(key,r);
  }
  return [...slots.values()];
 }
 // One row per event, and never two events in one row: the same address, or one headline holds every word of the other and adds no number.
 // Half the words in common is not enough: it once joined a hunger strike and a death at the same protest.
 const words=d=>new Set(String(d.title_en||d.title||'').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]);
 const same=(a,b)=>{if(a.size>b.size)[a,b]=[b,a];
  return [...a].every(w=>b.has(w))&&(a.size===b.size||a.size>=5&&![...b].some(w=>!a.has(w)&&/\p{N}/u.test(w)))};
 function group(rows){
  const out=[];
  for(const d of rows){
   const w=words(d),url=(d.url||'').split('#')[0];
   if(!w.size)continue;
   const hit=out.find(x=>(url&&x.url===url)||same(x.w,w));
   if(hit){hit.more.push(d.publisher);hit.all.push(d);continue}
   out.push({d,w,url,more:[],all:[d]});
  }
  return out;
 }
 const text=d=>`${d.title} ${d.title_en||''}`;
 // The last 24 hours; no story whose headline names only another city; the reader's own language where a paper wrote in it.
 // Stories that name the city come before those that do not, then LIVABLE_RANK (calm.js) with followed topics first, then the newest.
 function select(rows,city,follows,lang='en',now=Date.now()){
  const local=d=>cities[city].test(text(d)),own=d=>(d.language||'en')===lang;
  const near=rows.filter(d=>d.title&&recent(d.sort_date,24,now)&&(local(d)||!Object.values(cities).some(re=>re.test(text(d)))));
  // in Hindi a headline that can be read matters more than its subject
  const score=d=>((d.topics||[]).some(t=>follows.has(t))?8:0)+window.LIVABLE_RANK(d,city)+(own(d)?lang==='hi'?5:.5:0);
  return group(near).map(o=>{const d=o.all.find(own)||o.d;return {d,all:o.all,more:o.more,local:local(d),score:score(d)}})
   .sort((a,b)=>b.local-a.local||b.score-a.score||Date.parse(b.d.sort_date)-Date.parse(a.d.sort_date));
 }
 // Three subjects, not one subject or one sum of money three times. A story that does not name the city is used only when too few do.
 const sums=d=>text(d).match(/\d[\d,]*\d(?= ?(?:crore|lakh|करोड़|लाख))/gi)||[];
 function lead(items){
  const top=[],rest=[],t=d=>(d.topics||[])[0];
  for(const o of items)(top.length<3&&(o.local||!items[0].local)&&!top.some(x=>t(x.d)===t(o.d)||sums(x.d).some(f=>sums(o.d).includes(f)))?top:rest).push(o);
  while(top.length<3&&rest.length)top.push(rest.shift());
  return {top,rest};
 }
 return {recent,measured,hourly,group,select,lead};
})();
