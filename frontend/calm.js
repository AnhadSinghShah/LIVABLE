/* Which headlines LIVABLE may put in front of a person without being asked: only stories on a city subject, and none about a crime, an accident, an arrest or a death.
   Such headlines often name people who are only accused. They stay in the news list on /city, where a person searches for them.
   The words are the same as PEOPLE in backend/scripts/snapshot.py, which saves the copy shown before this runs (test_snapshot.py compares them).
   shortcut: a list of words, so a headline that uses none of them can still pass; replace it if stories are ever checked by a person first. */
window.LIVABLE_CALM=(()=>{
const PEOPLE=/\bFIR\b|accident|jihad|\brape|police|arrest|abscond|murder|stabb|theft|robb|\bdies\b|\bdead\b|death|killed|suicide|पुलिस|हादसा|हादसे|दुर्घटना|जिहाद|दुष्कर्म|थाने|थाना|गिरफ्तार|फरार|हत्या|चोरी|लूट|मौत|आत्महत्या|शव|abduct|kidnap|assault|molest|accused|fraud|bribe|terroris|convict|अपहरण|लापता|आरोपी|छेड़छाड़|बलात्कार|धोखाधड़ी|ठगी|घूस|रिश्वत|आतंक|जमानत|पकड़ा|दबोचा/i;
return d=>(d.topics||[]).length>0&&!d.topics.includes('crime_safety')&&!PEOPLE.test(`${d.title} ${d.title_en||''}`)})();
