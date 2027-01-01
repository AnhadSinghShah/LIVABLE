/* A short reading budget, never a licence to truncate qualifiers or rewrite a source.
   Receives city-scoped, safe-to-display groups. Keep lower ranked reports in More. */
window.LIVABLE_BRIEF = (() => {
 const places = {
  bhopal:/\b(?:bhopal|mp nagar|bairagarh|bittan market|bhojpur road|new market bhopal|habibganj|rani kamlapati)\b|भोपाल|एमपी नगर|बैरागढ़|हबीबगंज|रानी कमलापति/i,
  dehradun:/\b(?:dehradun|doon|rajpur road|prem nagar dehradun|isbt doon|clement town|paltan bazaar|sahastradhara road)\b|देहरादून|दून|राजपुर रोड|सहस्रधारा रोड/i,
  delhi:/\bdelhi\b|दिल्ली/i, mumbai:/\b(?:mumbai|bombay)\b|मुंबई/i,
  bengaluru:/\b(?:bengaluru|bangalore)\b|बेंगलुरु|बेंगलूरु|बेंगलुरू/i,
  lucknow:/\blucknow\b|लखनऊ/i
 };
 const alert=/\b(?:fog|rain|rainfall|storm|heatwave|flood|cold wave|weather|snowfall|thunderstorm)\b.{0,40}\b(?:alerts?|warnings?|advisory)\b|\b(?:alerts?|warnings?|advisory)\b.{0,40}\b(?:fog|rainfall|storm|flood|heatwave)\b|(?:कोहर[ाे]|बारिश|शीतलहर|बाढ़|मौसम|लू|बर्फबारी).{0,40}(?:अलर्ट|चेतावनी)|(?:अलर्ट|चेतावनी).{0,40}(?:कोहर[ाे]|बारिश|शीतलहर|बाढ़|मौसम)/i;
 const service=/\b(?:water supply|power cuts?|outages?|shutdown|road closures?|closed|reopens?|diversions?|diverted|cancelled|resumes?|disrupted|suspended|deadlines?|schools? shut|traffic advisory|new office timings|office hours change)\b|नए समय पर खुलेंगे|दफ्तरों का समय|कटौती|जलापूर्ति|जल प्रदाय|पानी की सप्लाई|रूट डायवर्ट|मार्ग बंद|सड़क बंद|बिजली बंद|आपूर्ति बाधित|स्कूल बंद|अंतिम तिथि|बहाल|यातायात परिवर्तन/i;
 const text=d=>[d.title,d.title_en].filter(Boolean).join(' ');
 const local=(d,city)=>places[city]?.test(text(d));
 const headline=(d,hi)=>!hi && d.language && d.language!=='en' && d.title_en || d.title;
 const topic=d=>d.topics[0];
 function select(groups,city,hi,follows,now){
  const age=d=>(now-Date.parse(d.sort_date))/3600000;
  function score(d){
   const change=service.test(text(d)) && age(d)<12;
   const own=(d.language||'en')===(hi?'hi':'en');
   return (alert.test(text(d))&&age(d)<12?12:change?9:0)
    +window.LIVABLE_RANK(d,city)+(own?2:0)+(age(d)<3?2:age(d)<8?1:0);
  }
  const followed=d=>d.topics.some(t=>follows.has(t));
  const compare=(a,b)=>window.LIVABLE_RANK.compare(a,b)||score(b)-score(a)||followed(b)-followed(a)||age(a)-age(b);
  const ranked=groups.map(group=>{
   const all=group.all.filter(d=>window.LIVABLE_RANK.evidence(d)&&local(d,city)).sort(compare);
   return {all,d:all[0]}
  })
    .filter(o=>o.d).sort((a,b)=>compare(a.d,b.d));
  let words=0;
  const top=[],used=new Set();
  for(const o of ranked){
   const count=headline(o.d,hi).trim().split(/\s+/).length;
   if(top.length && (used.has(topic(o.d))||words+count>55))continue;
   words+=count;top.push(o);used.add(topic(o.d));
   if(top.length===3)break
  }
  return {top,rest:ranked.filter(o=>!top.includes(o)).slice(0,7)}
 }
 return {select,local}
})();
