/* Hand-researched cards for the reel. Every card here is either:
   - kind 'record': a real public record, checked against the cited page on the date in `checked`, or
   - kind 'sample': a format preview. It contains NO numbers or facts and says so on screen.
   Never add a 'record' without a working source URL, the date the source published it,
   and the date LIVABLE checked it. `next` says whose move it is and `check` is the day LIVABLE looks again: when you
   look, set `checked` to that day and `check` to a new one. check-stat-releases opens an issue when it is due. Never put an allegation in our own words: say who said it. */
'use strict';
window.LIVABLE_REEL_CARDS=[
{
 id:'ngt-ncap-192',kind:'record',city:'bhopal',type:'followup',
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
 kicker:'Budget vs reality',title:'2025-26 closed with the city well short of its ₹700 crore revenue target.',
 body:'The financial year ended on 31 March 2026. The last count found, for 30 March, was ₹536 crore collected of a ₹700 crore own-revenue target, about ₹164 crore short, with property tax at about ₹270 crore of ₹410 crore. After the year closed, The Hitavada reported a lower ₹517 crore, 6% less than its figure for the year before, though part of that count stops at 25 March. LIVABLE found no final or audited total. In April and May 2026, the first two months of the new year, the corporation collected ₹56.82 crore, against ₹53.69 crore a year earlier.',
 facts:[['Collected by 30 Mar 2026','₹536 crore'],['Reported after year end','₹517 crore'],['2026-27 so far, Apr and May','₹56.82 crore'],['2026-27 budget proposed','₹3,938.45 crore']],
 status:'The two papers disagree and no final or audited 2025-26 total was found on 22 Dec 2026. Own revenue is only part of the budget: grants and loans make up the rest.',
 label:'unconfirmed',
 sources:[
  {name:'Free Press Journal (30 March count)',url:'https://www.freepressjournal.in/bhopal/bhopal-news-bhopal-municipal-corporation-falls-nearly-164-crore-short-of-2025-26-revenue-target',published:'2026-03-31'},
  {name:'The Hitavada (after year end)',url:'https://www.thehitavada.com/Encyc/2026/4/3/bmc-records-6-dip-in-revenue-in-fy-2025-26-despite-tax-hike.html',published:'2026-04-03'},
  {name:'Free Press Journal (April and May 2026)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-commissioner-pulls-up-officials-over-poor-revenue-recovery',published:'2026-06-01'},
  {name:'Free Press Journal (2026-27 budget)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-budget-2026-2027-mayor-malti-rail-proposes-budget-of-3938-crore-over-10-more-than-last-year',published:'2026-03-23'}],
 checked:'2026-12-22',topic:'civic_governance'
},
{
 id:'slum-free-21255',kind:'record',city:'bhopal',type:'promise',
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
