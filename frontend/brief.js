// Shared by the city preview and the swipe feed. Keep the searchable archive intact.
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
 const title=d=>String(d.title_en||d.title||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
 function group(rows){
  const out=[];
  for(const d of rows){
   const key=title(d).split(' ').filter(w=>w&&w!=='across').sort().join(' ');
   if(!key)continue;
   const url=(d.url||'').split('#')[0];
   const hit=out.find(x=>x.key===key||(url&&x.url===url));
   if(hit){hit.more.push(d.publisher);continue}
   out.push({d,key,url,more:[]});
  }
  return out;
 }
 // Use explicit city names as a ranking signal. Never infer a neighbourhood from a city tag.
 const disruption=/\b(?:outage|power cut|water supply|shutdown|closure|closed|diversion|disruption|cancelled|suspended|warning|alert|waterlogging)\b|कटौती|जलापूर्ति|बंद|डायवर्जन|चेतावनी|जलभराव/i;
 function select(rows,city,follows,now=Date.now()){
  const items=[];
  for(const d of rows){
   if(!recent(d.sort_date,24,now)||!d.title)continue;
   const text=[d.title,d.title_en].join(' ');
   const local=cities[city]?.test(text);
   if(!local&&Object.values(cities).some(re=>re.test(text)))continue;
   const age=(now-Date.parse(d.sort_date))/HOUR;
   const score=(local?24:0)+(disruption.test(text)?6:0)+
    ((d.topics||[]).some(t=>follows.has(t))?4:0)-age;
   items.push({d,score});
  }
  return group(items.sort((a,b)=>b.score-a.score).map(x=>x.d));
 }
 return {recent,measured,hourly,group,select};
})();
