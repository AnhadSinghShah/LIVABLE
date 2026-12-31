/* Which headlines LIVABLE may put in front of a person without being asked: only stories on a city subject, and none about a crime, an accident, an arrest or a death.
   Such headlines often name people who are only accused. They stay in the news list on /city, where a person searches for them.
   The words are the same as PEOPLE in backend/scripts/snapshot.py, which saves the copy shown before this runs (test_snapshot.py compares them).
   shortcut: a list of words, so a headline that uses none of them can still pass; replace it if stories are ever checked by a person first. */
window.LIVABLE_CALM=(()=>{
const PEOPLE=/\bFIR\b|accident|jihad|\brape|police|arrest|abscond|murder|stabb|theft|robb|\bdies\b|\bdead\b|death|killed|suicide|पुलिस|हादसा|हादसे|दुर्घटना|जिहाद|दुष्कर्म|थाने|थाना|गिरफ्तार|फरार|हत्या|चोरी|लूट|मौत|आत्महत्या|शव|abduct|kidnap|assault|molest|accused|fraud|bribe|terroris|convict|अपहरण|लापता|आरोपी|छेड़छाड़|बलात्कार|धोखाधड़ी|ठगी|घूस|रिश्वत|आतंक|जमानत|पकड़ा|दबोचा/i;
return d=>(d.topics||[]).length>0&&!d.topics.includes('crime_safety')&&!PEOPLE.test(`${d.title} ${d.title_en||''}`)})();
/* Which of them come first: a service that is cut or a road that is closed, a story about something LIVABLE already follows (`match` in reel-cards.js), then public money, city services and weather warnings, then the rest. A holiday or leisure piece is never counted as a city service, whatever its topic.
   A sum of plain rules, so the page can say how it chose. rank() in backend/scripts/snapshot.py is the same for the saved copy; it reads CUT and WARN from here (test_snapshot.py compares the results).
   shortcut: words and topics only, so a big story in unusual words can rank low; replace it if stories are ever weighed by a person. */
window.LIVABLE_RANK=(()=>{
const CIVIC=['air_pollution','water_sanitation','lakes_rivers','trees_forests_wildlife','waste_cleanliness','roads_transport','housing_land_construction','health','power_electricity','civic_governance'],MONEY=/crore|lakh|करोड़|लाख/i,LIGHT=/new year|tourist|picnic|part(?:y|ies) to|horoscope|box office|न्यू ईयर|पर्यटक|पिकनिक|राशिफल|घूमने/i;
// a cut or closure counts only on a story about that service, so "case closed" or "engineer suspended" is not one; a weather warning is common in winter and weighs less
const CUT=/\b(?:outage|power cuts?|no water|no power|(?:water|power|electricity)(?: supply)? (?:to |will )?(?:stops?|be cut|cut|hit|disrupted)|shutdown|closures?|closed|diversions?|diverted|disrupt(?:ed|ion)|cancelled|waterlogging|no.entry|(?:services?|supply|trains?|flights?|buses) (?:suspended|delayed))\b|कटौती|बंद|डायवर्जन|जलभराव|रद्द|ठप/i,SERVICE=['water_sanitation','power_electricity','roads_transport','waste_cleanliness','health'];
const WARN=/\b(?:alert|warning)\b|चेतावनी|अलर्ट/i;
const text=d=>`${d.title} ${d.title_en||''}`,follow=(d,city)=>(window.LIVABLE_REEL_CARDS||[]).find(c=>c.city===city&&c.match&&c.match.test(text(d)));
const rank=(d,city)=>{const s=text(d),on=l=>(d.topics||[]).some(t=>l.includes(t)),light=LIGHT.test(s),civic=!light&&on(CIVIC);
 return (follow(d,city)?4:0)+(civic?2:0)+(civic&&MONEY.test(s)?1:0)+(CUT.test(s)&&on(SERVICE)?5:0)+(!light&&WARN.test(s)&&on(['disaster_weather'])?2:0)};
return Object.assign(rank,{follow})})();
