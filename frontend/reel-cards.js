/* Hand-researched cards for the reel. Every card here is either:
   - kind 'record': a real public record, checked against the cited page on the date in `checked`, or
   - kind 'sample': a format preview. It contains NO numbers or facts and says so on screen.
   Never add a 'record' without a working source URL, the date the source published it,
   and the date LIVABLE checked it. `next` says whose move it is and `check` is the day LIVABLE looks again: when you
   look, set `checked` to that day and `check` to a new one. check-stat-releases opens an issue when it is due. Never put an allegation in our own words: say who said it.
   `match` is a figure so particular that a headline with it is about this record; Today then says LIVABLE follows it. */
'use strict';
window.LIVABLE_REEL_CARDS=[
{
 id:'ngt-ncap-192',kind:'record',city:'bhopal',type:'followup',
 match:/\b283(\.05)? ?(crore|करोड़)/i,index:['₹79 crore','Clean-air money received, not spent'],
 kicker:'Follow-up',title:'₹283 crore for cleaner air, ₹79 crore of it unspent. A tribunal wants to know what was done.',
 body:'On 18 December 2026 the Bhopal Municipal Corporation told the National Green Tribunal it had received ₹283.05 crore for clean air between 2019-20 and 2025-26 and spent ₹203.66 crore, or 72%. The bench asked for a further action-taken report within two weeks. In May the same bench had asked the corporation and the state pollution board to account for ₹192 crore received under the National Clean Air Programme alone; the new total also counts 15th Finance Commission grants, so the two figures are not the same thing.',
 facts:[['Received, 2019-20 to 2025-26','₹283.05 crore'],['Spent','₹203.66 crore (72%)'],['Who asked','NGT Central Zone Bench'],['Petitioners','Bhopal Citizens Forum and Rashid Noor Khan']],
 next:{who:'Bhopal Municipal Corporation',what:'Action-taken report, asked for within two weeks of 18 Dec',hearing:'2027-01-20',check:'2027-01-02'},
 status:'LIVABLE has not seen the tribunal’s written order. The dates come from the two reports.',
 label:'independently_reported',
 sources:[
  {name:'Free Press Journal',url:'https://www.freepressjournal.in/bhopal/bhopal-utilises-only-72-of-283-crore-clean-air-funds-ngt-seeks-action-taken-report-within-two-weeks',published:'2026-12-20'},
  {name:'Ground Report',url:'https://www.groundreport.in/latest/ngt-gives-bhopal-two-weeks-to-report-on-clean-air-spending/',published:'2026-12-19'},
  {name:'Free Press Journal (May hearing)',url:'https://www.freepressjournal.in/bhopal/national-green-tribunal-central-zone-bench-in-bhopal-questions-bmc-and-mppcb-use-of-192-crore-ncap-funds',published:'2026-05-21'}],
 checked:'2026-12-22',topic:'air_pollution'
},
{
 id:'bmc-budget-vs-collection',kind:'record',city:'bhopal',type:'money',
 index:['₹25 to 29 crore','City dues paid on 12 Dec, two figures'],
 kicker:'City taxes',title:'₹25 to ₹29 crore of city dues paid in one day. Latest total for the year found: ₹71 crore, to 26 July.',
 body:'At the National Lok Adalat on 12 December 2026, people cleared old property and water tax with part of the surcharge waived. Vistaar News, citing the Bhopal Municipal Corporation, put the day at ₹25 crore, above its earlier record of ₹19 crore. Two days later Mediasaheb, citing the state urban development department, gave ₹29.41 crore. For the year as a whole, the latest count found runs from 1 April to 26 July 2026: ₹71.40 crore, against ₹60.43 crore in the same months of 2025, as the Free Press Journal reported from the corporation’s records. An earlier count, for April and May, was ₹56.82 crore. The year before, 2025-26, closed well short of its ₹700 crore own-revenue target: ₹536 crore by 30 March in one paper, ₹517 crore after the year ended in another.',
 facts:[['12 Dec 2026, state’s figure','₹29.41 crore'],['12 Dec 2026, city’s figure','₹25 crore'],['2026-27, 1 Apr to 26 Jul','₹71.40 crore'],['2026-27, Apr and May','₹56.82 crore'],['2025-26, by 30 Mar 2026','₹536 crore of a ₹700 crore target'],['2025-26, reported after year end','₹517 crore'],['2026-27 budget proposed','₹3,938.45 crore']],
 status:'The sources disagree on the day and on 2025-26, and no final or audited 2025-26 total was found. Own revenue is only part of the budget: grants and loans make up the rest.',
 label:'unconfirmed',
 sources:[
  {name:'Mediasaheb (state figures, Hindi)',url:'https://mediasaheb.com/urban-local-bodies-collected-revenue-amounting-to-rs-257-07-crore-during-the-national-lok-adalat/',published:'2026-12-14'},
  {name:'Vistaar News (city figures, Hindi)',url:'https://vistaarnews.com/madhya-pradesh/bhopal/bhopal-bmc-breaks-revenue-record-in-lok-adalat-collects-25-crore-in-one-day/',published:'2026-12-13'},
  {name:'Free Press Journal (30 March count)',url:'https://www.freepressjournal.in/bhopal/bhopal-news-bhopal-municipal-corporation-falls-nearly-164-crore-short-of-2025-26-revenue-target',published:'2026-03-31'},
  {name:'The Hitavada (after year end)',url:'https://www.thehitavada.com/Encyc/2026/4/3/bmc-records-6-dip-in-revenue-in-fy-2025-26-despite-tax-hike.html',published:'2026-04-03'},
  {name:'Free Press Journal (1 April to 26 July 2026)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-tax-collection-rises-by-11-crore-after-action-against-tax-frauds',published:'2026-07-29'},
  {name:'Free Press Journal (April and May 2026)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-commissioner-pulls-up-officials-over-poor-revenue-recovery',published:'2026-06-01'},
  {name:'Free Press Journal (2026-27 budget)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-budget-2026-2027-mayor-malti-rail-proposes-budget-of-3938-crore-over-10-more-than-last-year',published:'2026-03-23'}],
 checked:'2026-12-29',topic:'civic_governance'
},
{
 id:'slum-free-21255',kind:'record',city:'bhopal',type:'promise',match:/\b21,?255\b/i,
 kicker:'Promise to track',title:'21,255 homes for slum families, after a 10-year legal hold-up.',
 body:'Nai Dunia reported on 15 December 2026 that Bhopal\'s slum-free housing plan is free of the legal obstacle that stalled it for ten years, and that 21,255 homes for economically weaker families will be built. An announcement is not a home. LIVABLE will track it: tenders, construction, handovers.',
 facts:[['Promised','21,255 EWS homes'],['Stalled for','10 years (as reported)'],['Reported','15 Dec 2026'],['Homes handed over','No public record yet']],
 next:{who:'Bhopal Municipal Corporation',what:'Tender notices for the homes',check:'2027-01-15'},
 status:'Started tracking 15 Dec 2026.',
 label:'unconfirmed',
 sources:[{name:'Nai Dunia (Hindi)',url:'https://www.naidunia.com/madhya-pradesh/bhopal-bhopal-to-become-slum-free-the-project-is-now-free-from-the-legal-hurdles-that-had-stalled-it-for-10-years-8483822',published:'2026-12-15'}],
 checked:'2026-12-15',topic:'housing_land_construction'
},
{
 id:'sample-ward',kind:'sample',city:'*',type:'ward',
 kicker:'Coming: your ward',title:'What changed in your ward this month',
 body:'One card per ward: complaints filed and closed on the city\'s grievance portal, roads dug up, tenders awarded, air at the nearest station. You pick your ward once; the feed starts with it.',
 facts:[['Complaints filed','—'],['Closed','—'],['Tenders awarded','—']],
 status:'Needs ward boundaries and the complaint portal. Not built yet.'
},
{
 id:'sample-promise-clock',kind:'sample',city:'*',type:'promise',
 kicker:'Coming: promise clock',title:'Days since it was promised',
 body:'Every announcement gets a running clock and a status that only changes with evidence: Announced, Tendered, Work started, Finished, or No public update found.',
 facts:[['Announced','—'],['Days since','—'],['Status','—']],
 status:'The slum-housing card above is the first one being tracked.'
}
];
