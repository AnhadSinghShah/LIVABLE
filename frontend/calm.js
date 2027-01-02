/* Which headlines LIVABLE may put in front of a person without being asked: only stories on a city subject, and none about a crime, an accident, an arrest or a death.
   Such headlines often name people who are only accused. They stay in the news list on /city, where a person searches for them.
   The words are the same as PEOPLE in backend/scripts/snapshot.py, which saves the copy shown before this runs (test_snapshot.py compares them).
   shortcut: a list of words, so a headline that uses none of them can still pass; replace it if stories are ever checked by a person first. */
window.LIVABLE_CALM=(()=>{
const PEOPLE=/\bFIR\b|accident|jihad|\brape|police|arrest|abscond|murder|stabb|theft|robb|\bdies\b|\bdead\b|death|killed|suicide|पुलिस|हादसा|हादसे|दुर्घटना|जिहाद|दुष्कर्म|थाने|थाना|गिरफ्तार|फरार|हत्या|चोरी|लूट|मौत|आत्महत्या|शव|abduct|kidnap|assault|molest|accused|fraud|bribe|terroris|convict|अपहरण|लापता|आरोपी|छेड़छाड़|बलात्कार|धोखाधड़ी|ठगी|घूस|रिश्वत|आतंक|जमानत|पकड़ा|दबोचा/i;
return d=>(d.topics||[]).length>0&&!d.topics.includes('crime_safety')&&!PEOPLE.test(`${d.title} ${d.title_en||''}`)})();
/* Which of them come first: a story about something LIVABLE already follows (`match` in reel-cards.js), then public money and city services, then the rest. A holiday or leisure piece is never counted as a city service, whatever its topic.
   A sum of plain rules, so the page can say how it chose. rank() in backend/scripts/snapshot.py is the same for the saved copy (test_snapshot.py compares them).
   shortcut: words and topics only, so a big story in unusual words can rank low; replace it if stories are ever weighed by a person. */
window.LIVABLE_RANK=(()=>{
const CIVIC=['air_pollution','water_sanitation','lakes_rivers','trees_forests_wildlife','waste_cleanliness','roads_transport','housing_land_construction','health','power_electricity','civic_governance'],MONEY=/crore|lakh|करोड़|लाख/i,LIGHT=/new year|tourist|picnic|part(?:y|ies) to|horoscope|box office|न्यू ईयर|पर्यटक|पिकनिक|राशिफल|घूमने/i;
const text=d=>`${d.title} ${d.title_en||''}`,follow=(d,city)=>(window.LIVABLE_REEL_CARDS||[]).find(c=>c.city===city&&c.match&&c.match.test(text(d)));
const rank=(d,city)=>{const civic=!LIGHT.test(text(d))&&(d.topics||[]).some(t=>CIVIC.includes(t));return (follow(d,city)?4:0)+(civic?2:0)+(civic&&MONEY.test(text(d))?1:0)};
// A service cut, a closed road or a weather warning from the last 12 hours leads whatever its label: a person has to act on it today, and the label stays beside it.
// A cut counts only on a story about that service, so "case closed" or "engineer suspended" is not one. pick_stories() in snapshot.py reads these patterns from here.
const CUT=/\b(?:outages?|power cuts?|no water|no power|(?:water|power|electricity)(?: supply)? (?:to |will )?(?:stops?|be cut|cut|hit|disrupted|suspended)|shutdown|closures?|closed|diversions?|diverted|disrupt(?:ed|ion)|cancelled|waterlogging|no.entry|(?:services?|supply|trains?|flights?|buses) (?:suspended|delayed))\b|कटौती|बंद|डायवर्जन|डायवर्ट|जलभराव|रद्द|ठप|बाधित/i,SERVICE=['water_sanitation','power_electricity','roads_transport','waste_cleanliness','health'];
const ALERT=/\b(?:fog|rain|rainfall|storm|heatwave|flood|cold wave|weather|snowfall|thunderstorm)\b.{0,40}\b(?:alerts?|warnings?|advisory)\b|\b(?:alerts?|warnings?|advisory)\b.{0,40}\b(?:fog|rainfall|storm|flood|heatwave)\b|(?:कोहर[ाे]|बारिश|शीतलहर|बाढ़|मौसम|लू|बर्फबारी).{0,40}(?:अलर्ट|चेतावनी)|(?:अलर्ट|चेतावनी).{0,40}(?:कोहर[ाे]|बारिश|शीतलहर|बाढ़|मौसम)/i;
const urgent=(d,now=Date.now())=>{const age=now-Date.parse(d.sort_date),s=text(d);return age>=0&&age<432e5&&!LIGHT.test(s)&&(ALERT.test(s)||CUT.test(s)&&(d.topics||[]).some(t=>SERVICE.includes(t)))};
// Source labels come from the record. Among the other stories no amount of popularity or freshness
// can increase this tier. Unknown and disputed labels stay out of automatic picks.
const tiers=new Map([['verified',4],['officially_reported',3],['independently_reported',2],['unconfirmed',1]]);
const evidence=d=>tiers.get(d.verification)||0;
const compare=(a,b)=>evidence(b)-evidence(a);
return Object.assign(rank,{follow,evidence,compare,urgent})})();
