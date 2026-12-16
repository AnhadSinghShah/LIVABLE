/* Hand-researched cards for the reel. Every card here is either:
   - kind 'record': a real public record, checked against the cited page on the date in `checked`, or
   - kind 'sample': a format preview. It contains NO numbers or facts and says so on screen.
   Never add a 'record' without a working source URL, the date the source published it,
   and the date LIVABLE checked it. Never put an allegation in our own words: say who said it. */
'use strict';
window.LIVABLE_REEL_CARDS=[
{
 id:'ngt-ncap-192',kind:'record',city:'bhopal',type:'followup',
 kicker:'Follow-up',title:'₹192 crore for cleaner air. A tribunal asked where it went.',
 body:'In May 2026 the National Green Tribunal\'s Bhopal bench asked the Bhopal Municipal Corporation and the state pollution board to account for ₹192 crore received under the National Clean Air Programme. The petitioner, Bhopal Citizens Forum, says money went to things like vertical gardens. The paper reported that the corporation had not filed its 2025-26 pollution data and that the board\'s action plan was never placed on record.',
 facts:[['Amount','₹192 crore (NCAP)'],['Who asked','NGT Central Zone Bench'],['Case','Bhopal Citizens Forum vs State of MP'],['Last report found','21 May 2026']],
 status:'LIVABLE has not yet checked for a hearing after May 2026. That check comes next.',
 label:'independently_reported',
 sources:[{name:'Free Press Journal',url:'https://www.freepressjournal.in/bhopal/national-green-tribunal-central-zone-bench-in-bhopal-questions-bmc-and-mppcb-use-of-192-crore-ncap-funds',published:'2026-05-21'}],
 checked:'2026-12-15',topic:'air_pollution'
},
{
 id:'bmc-budget-vs-collection',kind:'record',city:'bhopal',type:'money',
 kicker:'Budget vs reality',title:'With one day left in the year, the city was ₹164 crore short of its revenue target.',
 body:'On 30 March 2026, one day before the year closed, the corporation had collected ₹536 crore of its ₹700 crore own-revenue target. Property tax was the biggest gap: about ₹270 crore of ₹410 crore. A week earlier the mayor proposed a 2026-27 budget of ₹3,938 crore, about 10% more than the year before.',
 facts:[['2026-27 budget proposed','₹3,938.45 crore'],['2025-26 own-revenue target','₹700 crore'],['Collected by 30 Mar 2026','₹536 crore'],['Property tax','≈₹270 cr of ₹410 cr']],
 status:'Own revenue is only part of the budget: grants and loans make up the rest. Final year-end figures not yet found.',
 label:'independently_reported',
 sources:[
  {name:'Free Press Journal (budget)',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-budget-2026-2027-mayor-malti-rail-proposes-budget-of-3938-crore-over-10-more-than-last-year',published:'2026-03-23'},
  {name:'Free Press Journal (collection)',url:'https://www.freepressjournal.in/bhopal/bhopal-news-bhopal-municipal-corporation-falls-nearly-164-crore-short-of-2025-26-revenue-target',published:'2026-03-30'}],
 checked:'2026-12-15',topic:'civic_governance'
},
{
 id:'slum-free-21255',kind:'record',city:'bhopal',type:'promise',
 kicker:'Promise to track',title:'21,255 homes for slum families, after a 10-year legal hold-up.',
 body:'Nai Dunia reported on 15 December 2026 that Bhopal\'s slum-free housing plan is free of the legal obstacle that stalled it for ten years, and that 21,255 homes for economically weaker families will be built. An announcement is not a home. LIVABLE will track it: tenders, construction, handovers.',
 facts:[['Promised','21,255 EWS homes'],['Stalled for','10 years (as reported)'],['Reported','15 Dec 2026'],['Homes handed over','No public record yet']],
 status:'Started tracking 15 Dec 2026. Next check: tender notices.',
 label:'independently_reported',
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
