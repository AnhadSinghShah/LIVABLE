/* Figures for the "<City> in numbers" section. Researched by hand.
   Rules (do not break them):
   - Every number has a source in D.sources with a working URL, the date the source published it and the
     date LIVABLE checked it. Copy numbers exactly as the source prints them. Never estimate or fill gaps.
   - kind says where a number comes from:
       fir      registered by police (FIRs), from a government or police publication
       official other official statements
       press    a figure printed by a newspaper (we did not see the underlying police document)
         audit    found by a government auditor (CAG) in a published audit report
   Water figures (group:'water') change daily or yearly; every one carries the date it describes, not only the date it was printed.
   The "In the news" row (stories LIVABLE collected) and the "Alleged or unconfirmed" row are built by numbers.js.
   - Sexual violence: totals only. Never a name, place, age or any detail that could identify a survivor
     (Section 72 BNS, formerly Section 228A IPC).
   - Do not compare figures with different definitions as if they were the same. Say so in a note.
   - "label" is one of LIVABLE's seven verification labels.
   Each source carries the date it was last checked. crimeNews lists the main words of the daily news count (db/migrations/0039_crime_news_days.sql). */
'use strict';
window.LIVABLE_CITY_NUMBERS={
newsSince:'2026-12-14', // first day LIVABLE's news collection ran
compareYear:2024,
waterNote:'How much water the city has stored, and how much is lost or misused before it reaches homes. Levels change every day, so each figure says which day it describes.',

metrics:[
 {id:'murder',name:'Murders',unit:'cases',
  crimeNews:'murder or हत्या',
  explain:'Murder cases registered by police. One case can have more than one victim.'},
 {id:'rape',name:'Rapes',unit:'cases',
  crimeNews:'rape, दुष्कर्म or बलात्कार',
  explain:'Rape cases registered by police. Different publications count these differently, so the numbers below do not all match. Each line says what it counts.',
  care:'LIVABLE shows totals only. It never shows a headline, place or anything else that could identify a survivor, as Indian law requires (Section 72, Bharatiya Nyaya Sanhita).'},
 {id:'kidnap',name:'Kidnappings and abductions',unit:'cases',
  crimeNews:'kidnapping, abduction or अपहरण',
  explain:'Kidnapping and abduction cases registered by police. Under Indian law, taking a minor away from their guardian is kidnapping even if the minor agreed, and missing-child cases are often registered this way. So this is a count of cases, not of people taken by strangers.'},
 {id:'theft',name:'Thefts',unit:'cases',
  crimeNews:'theft, thieves, stolen or चोरी',
  explain:'Theft cases registered by police. Many small thefts are never reported.'},
 {id:'trees',name:'Tree cover lost',unit:'hectares',tone:'env',
  rows:['satellite','official','news'],
  newsQuery:'"tree felling" or "trees felled" or "cutting of trees" or "पेड़ों की कटाई" or "पेड़ काटे"',newsWords:'trees being cut (or पेड़ों की कटाई)',
  explain:'Land where trees taller than 5 metres were cleared or died, as seen from satellites. 1 hectare is about the size of a football ground and a half. Satellites cannot see scattered street and garden trees, so this misses most tree cutting inside cities.'},
 {id:'storage',group:'water',name:'Water in the lakes and dams',unit:'',tone:'env',
  rows:['official','press','news'],rowNames:{official:'Readings published by the water department',press:'Readings printed by newspapers'},
  rowEmpty:{official:'None that LIVABLE could reach. Several official water sites refuse connections from outside India, so LIVABLE cannot yet read them automatically.'},
  newsQuery:'"water level" or "water stock" or "water cut" or "water supply" or जलस्तर or पेयजल or "पानी कटौती" or "जल आपूर्ति"',newsWords:'water levels, water stock, water cuts or water supply (or जलस्तर, पेयजल, पानी कटौती)',
  newsCaveat:'This counts stories, not litres. A water cut can be in many stories.',
  explain:'How much water is held in the lakes and dams a city drinks from. Levels rise in the monsoon and fall until the next one, so a reading only means something with its date. Each reading below is the water department\'s figure as it was published or printed.'},
 {id:'waterloss',group:'water',name:'Water lost or misused',unit:'',tone:'env',
  rows:['audit','official','press','news','alleged'],rowNames:{press:'Figures printed by newspapers',alleged:'Theft and tanker rackets'},
  rowEmpty:{alleged:'Water theft through illegal connections and tanker rackets are often alleged, but nobody publishes a count of proven cases. LIVABLE does not estimate one and names no one.'},
  newsQuery:'leakage or leakages or "water theft" or "illegal connection" or "illegal connections" or "water wastage" or "पानी चोरी" or "पानी की बर्बादी" or लीकेज',newsWords:'leaks, water theft, illegal connections or wastage (or पानी चोरी, लीकेज)',
  newsCaveat:'This counts stories, not leaks. One burst pipe can be in many stories, and most leaks are never in the news.',
  explain:'Water that is treated and sent out but never reaches a paying tap: lost through leaking pipes, drawn through illegal connections, or given out without a meter. Water boards call this non-revenue or unaccounted-for water. Cities measure it in different ways, so these figures should not be used to rank cities.'}
],

sources:{
 ncrb24:{name:'NCRB, Crime in India 2024, Volume I (city tables 1B.1, 1C.4, 2B.1, 2D.1 and the city-wise theft table)',url:'https://www.ncrb.mha.gov.in/uploads/files/11CrimeinIndia2024-VolumeI.pdf',published:'2026-05-06',checked:'2026-12-16',
  note:'National Crime Records Bureau, Ministry of Home Affairs. Covers 19 cities of 20 lakh people or more (2011 census). Counts each case once, under its most serious crime. Rates use 2011 census population, so they overstate crime per person in cities that have grown since.'},
 mumpol:{name:'Mumbai Police, monthly crime statistics (comparative statement of IPC/BNS crime)',url:'https://mumbaipolice.gov.in/CrimeStatistics',published:'2026-11',checked:'2026-12-16',
  note:'One PDF per month. Latest read: October 2026. Monthly figures are as each month\'s report first gave them; the police later adjust year-to-date totals slightly.'},
 mumpolOct26:{name:'Mumbai Police, crime statistics for October 2026',url:'https://mumbaipolice.gov.in/files/Cstat/114.pdf',published:'2026-11',checked:'2026-12-16',note:'Publication date not printed on the report; listed on the police site after October 2026.'},
 mumpolDec24:{name:'Mumbai Police, crime statistics for December 2024',url:'https://mumbaipolice.gov.in/files/Cstat/91.pdf',published:'2025-01',checked:'2026-12-16',note:'Publication date not printed on the report.'},
 delpol25:{name:'India TV News, “Delhi crime report 2025”, citing Delhi Police figures',url:'https://www.indiatvnews.com/delhi/delhi-crime-report-2025-murder-rape-robbery-cases-drop-sharply-police-claim-improved-law-and-order-check-details-here-2026-01-21-1026792',published:'2026-01-21',checked:'2026-12-16',note:'Date taken from the article address; the page shows none. LIVABLE has not yet seen the Delhi Police document itself.'},
 fpjBpl25:{name:'Free Press Journal, “Bhopal sees 49 murders in 2025”',url:'https://www.freepressjournal.in/bhopal/bhopal-news-soaked-in-blood-bhopal-sees-49-murders-in-2025',published:'2025-12-24',checked:'2026-12-16',note:'Covers Bhopal district, 1 January to mid-December 2025. The paper quotes senior police officers but names no police document.'},
 fpjBpl26:{name:'Free Press Journal, “In comparison to the past two years, crimes surge early this year”',url:'https://www.freepressjournal.in/bhopal/bhopal-news-in-comparison-to-the-past-two-years-crimes-surge-early-this-year',published:'2026-03-20',checked:'2026-12-16',note:'Says the figures are from police records. Covers January and February of 2024, 2025 and 2026.'},
 ncrbDist:{name:'NCRB, Crime in India, district-wise IPC crimes, 2018 to 2022 (additional tables)',url:'https://www.ncrb.mha.gov.in/crime-in-india-additional-table.html?year=2022&category=District+Wise+Reports',published:null,checked:'2026-12-22',
  note:'National Crime Records Bureau, Ministry of Home Affairs. One spreadsheet per year; choose the year on the page. 2022 is the latest year with a district table there. Counts each case once, under its most serious crime. Railway police cases are listed separately and are not included here.'},
 fpjBplNov26:{name:'Free Press Journal, “Bhopal crime rate surges 22% in 2026 with over 15,600 cases”',url:'https://www.freepressjournal.in/bhopal/bhopal-crime-rate-surges-22-in-2026-with-over-15600-cases-attempt-to-murder-cases-more-than-triple',published:'2026-12-19',checked:'2026-12-29',note:'Says the figures are from police records, for January to November. It does not say whether rural police stations are included. LIVABLE has not seen the police document.'},
 cwcKolar:{name:'Central Water Commission, weekly bulletin on 178 reservoirs, 17 December 2026 (page 14, Kolar Dam)',url:'https://rsms.cwc.gov.in/admin/storage/bulletins/bulletin-17-12-2026-135.pdf',published:'2026-12-17',checked:'2026-12-22',note:'A new bulletin comes out every Thursday at rsms.cwc.gov.in. The site may not open from outside India.'},
 gfw:{name:'Global Forest Watch, tree cover loss by district, India (University of Maryland and WRI, data version 2026-04-27)',url:'https://gfw2-data.s3.amazonaws.com/country-pages/country_stats/download/2025/IND.xlsx',published:'2026-04-27',checked:'2026-12-16',
  note:'Satellite-based (Landsat, 30-metre squares), at 30% canopy density. A computer model classifies each square, so these are modelled from images, not counted on the ground. "Loss" includes felling, fire, storms and disease; it is not the same as deforestation. Methods improved around 2011–2015, so early and recent years are not fully comparable. District boundaries are GADM\'s.'},
 cagDJB:{name:'Comptroller and Auditor General of India, press release on the Performance Audit of the Functioning of Delhi Jal Board (Report No. 3 of 2025)',url:'https://cag.gov.in/uploads/PressRelease/PR-Press-Release-on-Report-No-3-of-2025-069c383c1c5b4d3-75064279.pdf',published:'2026-03-24',checked:'2026-12-16',
  note:'The report was laid before the Delhi Legislative Assembly on 23 March 2026. It covers 2017-18 to 2021-22. The auditors note that Delhi Jal Board had no flow meters at treatment plants, reservoirs and borewells, so its own volumes could not be measured accurately.'},
 ncrb24lko:{name:'NCRB, Crime in India 2024, Volume I, Table 1B.4 (IPC/BNS crimes, head-wise and city-wise), row 14: Lucknow',url:'https://www.ncrb.mha.gov.in/uploads/files/11CrimeinIndia2024-VolumeI.pdf',published:'2026-05-06',checked:'2026-12-19'},
 fpjMum1210:{name:'Free Press Journal, “Mumbai water crisis deepens: evaporation losses double to 400 million litres daily; city\'s 7 lakes at 70 per cent capacity”',url:'https://www.freepressjournal.in/mumbai/mumbai-water-crisis-deepens-evaporation-losses-double-to-400-million-litres-daily-citys-7-lakes-at-70-per-cent-capacity',published:'2026-12-10',checked:'2026-12-16',note:'Quotes a senior official of the Brihanmumbai Municipal Corporation; names no document.'},
 fpjMum1129:{name:'Free Press Journal, “Mumbai water crisis looms as seven lakes\' stock drops to 74.48%”',url:'https://www.freepressjournal.in/mumbai/mumbai-water-crisis-looms-as-seven-lakes-stock-drops-to-7448-1328-percentage-points-below-last-year',published:'2026-11-29',checked:'2026-12-16'},
 fpjMum1112:{name:'Free Press Journal, “Mumbai on verge of water crisis? City\'s 7 lakes record lowest water stock in 8 years”',url:'https://www.freepressjournal.in/mumbai/mumbai-on-verge-of-water-crisis-citys-7-lakes-record-lowest-water-stock-in-8-years-bmc-audit-finds-near-doubling-of-evaporation-losses-mumbai-news',published:'2026-11-12',checked:'2026-12-16',note:'The paper takes the 3 November figures from a report by the Marathi news site SaamTV, so these are second-hand.'},
 fpjMum1205:{name:'Free Press Journal, “BMC plans restrictions on drinking water use for vehicle washing, road concretisation”',url:'https://www.freepressjournal.in/mumbai/mumbai-water-crisis-bmc-plans-restrictions-on-drinking-water-use-for-vehicle-washing-road-concretisation',published:'2026-12-06',checked:'2026-12-16'},
 fpjBpl0905:{name:'Free Press Journal, “Bhopal\'s Upper Lake reaches full tank level amid heavy rains; Bhadbhada dam gate opens”',url:'https://www.freepressjournal.in/bhopal/bhopals-upper-lake-reaches-full-tank-level-amid-heavy-rains-bhadbhada-dam-gate-opens-on-krishna-janmashtami',published:'2026-09-05',checked:'2026-12-16'},
 fpjBpl0518:{name:'Free Press Journal, “Bhopal Municipal Corporation shifts to surface water supply as groundwater levels drop”',url:'https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-shifts-to-surface-water-supply-as-groundwater-levels-drop',published:'2026-05-18',checked:'2026-12-16',note:'Figures attributed to the corporation\'s water works officials.'},
 fpjBpl0310:{name:'Free Press Journal, “Capital top on MP\'s water pipeline leak list”',url:'https://www.freepressjournal.in/bhopal/bhopal-news-capital-top-on-mps-water-pipeline-leak-list',published:'2026-03-10',checked:'2026-12-16',note:'Reports a survey by Madhya Pradesh\'s Urban Administration Department. LIVABLE has not seen the survey itself.'},
 fpjBpl1201:{name:'Free Press Journal, “NGT imposes ₹16 crore monthly environmental compensation on Bhopal Municipal Corporation for untreated sewage discharge into Lower Lake”',url:'https://www.freepressjournal.in/bhopal/ngt-imposes-16-crore-monthly-environmental-compensation-on-bhopal-municipal-corporation-for-untreated-sewage-discharge-into-lower-lake',published:'2026-12-01',checked:'2026-12-16',note:'Reports an order of the National Green Tribunal, Central Zone Bench, of 30 November 2026. LIVABLE has not yet read the order itself.'},
 dhKRS1206:{name:'Deccan Herald, “Mysuru faces water worries ahead of next monsoon with dipping water level in dams”',url:'https://www.deccanherald.com/india/karnataka/mysuru/mysuru-faces-water-worries-ahead-of-next-monsoon-with-dipping-water-level-in-dams-4244124',published:'2026-12-06',checked:'2026-12-16'},
 dhKar1208:{name:'Deccan Herald, “Tough summer ahead in Karnataka as dams are at just 33% of capacity”',url:'https://www.deccanherald.com/india/karnataka/tough-summer-ahead-in-karnataka-as-dams-are-at-just-33-of-capacity-4245790',published:'2026-12-08',checked:'2026-12-16',note:'Quotes the Superintending Engineer of the KRS reservoir project.'},
 dhUfw0810:{name:'Deccan Herald, “BWSSB to tap startups to tackle Bengaluru\'s high water leakage”',url:'https://www.deccanherald.com/india/karnataka/bengaluru/bwssb-to-tap-startups-to-tackle-bengalurus-high-water-leakage-4105195',published:'2026-08-10',checked:'2026-12-16',note:'The paper gives the figure without naming the year it covers or a document.'},
 pibSS25:{name:'Press Information Bureau, Ministry of Housing and Urban Affairs, Swachh Survekshan 2024-25 results',url:'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2145461',published:'2025-07-17',checked:'2026-12-16'}
},

cities:{
 bhopal:{name:'Bhopal',
  note:'Bhopal is not one of the 19 cities in the government\'s yearly crime book (NCRB). The latest official figures for Bhopal are in NCRB\'s separate district tables, which stop at 2022. Newer figures here are what newspapers printed from police records.',
  metrics:{
   murder:{rows:[
    {kind:'press',headline:true,value:42,unit:'murders',unitShort:'murders',periodShort:'Jan–Nov 2026',period:'Jan–Nov 2026 (the paper gives 39 for 2025)',label:'unconfirmed',src:'fpjBplNov26',note:'Free Press Journal, citing police records. Another report in the same paper counted 49 murders in Bhopal district in 2025; the two do not say why they differ.'},
    {kind:'fir',headline:false,value:54,unit:'murders',period:'2022 (Jan–Dec), Bhopal Police Commissionerate',label:'officially_reported',src:'ncrbDist',note:'Bhopal Rural police, counted separately, registered 13.'},
    {kind:'press',headline:false,value:49,unit:'murders',unitShort:'murders',periodShort:'2025',period:'2025, Bhopal district (1 Jan to mid-Dec)',label:'unconfirmed',src:'fpjBpl25',note:'Free Press Journal, citing senior police officers.'},
    {kind:'press',value:7,unit:'murders',period:'Jan–Feb 2026 (6 in Jan–Feb 2025, 6 in Jan–Feb 2024)',label:'unconfirmed',src:'fpjBpl26',note:'Free Press Journal, citing police records.'}],
    charts:[{title:'Police records in a newspaper, Jan–Nov',label:'unconfirmed',src:'fpjBplNov26',points:[['2024',32],['2025',39],['2026',42]],note:'Free Press Journal, 19 Dec 2026.'}],
    yearly:{src:'ncrbDist',points:[['2018',68],['2019',63],['2020',67],['2021',65],['2022',67]],note:'Cases registered in Bhopal district. In 2022 NCRB split the district in two, so that bar adds the Commissionerate (54) and Bhopal Rural (13).'},
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   rape:{rows:[
    {kind:'press',headline:true,value:379,unit:'cases',unitShort:'cases',periodShort:'Jan–Nov 2026',period:'Jan–Nov 2026 (342 in 2025, 287 in 2024)',label:'unconfirmed',src:'fpjBplNov26',note:'Free Press Journal, citing police records.'},
    {kind:'fir',headline:false,value:248,unit:'cases',period:'2022 (Jan–Dec), Bhopal Police Commissionerate',label:'officially_reported',src:'ncrbDist',note:'Bhopal Rural police, counted separately, registered 17.'},
    {kind:'press',headline:false,value:51,unit:'cases',unitShort:'cases',periodShort:'Jan–Feb 2026',period:'Jan–Feb 2026 (57 in Jan–Feb 2025, 48 in Jan–Feb 2024)',label:'unconfirmed',src:'fpjBpl26',note:'Free Press Journal, citing police records.'}],
    charts:[{title:'Police records in a newspaper, Jan–Nov',label:'unconfirmed',src:'fpjBplNov26',points:[['2024',287],['2025',342],['2026',379]],note:'Free Press Journal, 19 Dec 2026.'}],
    yearly:{src:'ncrbDist',points:[['2018',356],['2019',178],['2020',120],['2021',240],['2022',265]],note:'Cases registered in Bhopal district. In 2022 NCRB split the district in two, so that bar adds the Commissionerate (248) and Bhopal Rural (17). The table counts cases under Section 376 IPC; it does not explain the drop after 2018.'},
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   kidnap:{rows:[
    {kind:'press',headline:true,value:922,unit:'cases',unitShort:'cases',periodShort:'Jan–Nov 2026',period:'Jan–Nov 2026 (593 in 2025)',label:'unconfirmed',src:'fpjBplNov26',note:'Free Press Journal, citing police records. Police told the paper that part of the rise is because missing-person complaints are now registered as kidnapping, so the two years are not directly comparable.'},
    {kind:'fir',headline:false,value:570,unit:'cases',period:'2022 (Jan–Dec), Bhopal Police Commissionerate',label:'officially_reported',src:'ncrbDist',note:'Bhopal Rural police, counted separately, registered 68.'}],
    charts:[{title:'Police records in a newspaper, Jan–Nov',label:'unconfirmed',src:'fpjBplNov26',points:[['2024',662],['2025',593],['2026',922]],note:'Free Press Journal, 19 Dec 2026. Police told the paper that missing-person complaints are now registered as kidnapping, which is part of the rise.'}],
    yearly:{src:'ncrbDist',points:[['2018',551],['2019',670],['2020',386],['2021',553],['2022',638]],note:'Cases registered in Bhopal district. In 2022 NCRB split the district in two, so that bar adds the Commissionerate (570) and Bhopal Rural (68).'},
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   theft:{rows:[
    {kind:'press',headline:true,value:495,unit:'thefts',unitShort:'thefts',periodShort:'Jan–Nov 2026',period:'Jan–Nov 2026 (432 in 2025, 480 in 2024)',label:'unconfirmed',src:'fpjBplNov26',note:'Free Press Journal, citing police records. Vehicle thefts are counted separately: 1,736 in 2026 and 1,678 in 2025.'},
    {kind:'fir',headline:false,value:2213,unit:'thefts',period:'2022 (Jan–Dec), Bhopal Police Commissionerate',label:'officially_reported',src:'ncrbDist',note:'Bhopal Rural police, counted separately, registered 202. Includes vehicle theft: 1,575 of the 2,213.'},
    {kind:'press',headline:false,value:80,unit:'thefts',unitShort:'thefts',periodShort:'Jan–Feb 2026',period:'Jan–Feb 2026 (71 in 2025, 115 in 2024, same months)',label:'unconfirmed',src:'fpjBpl26',note:'Free Press Journal, citing police records. Vehicle thefts are counted separately: 268 in Jan–Feb 2026 and 348 in Jan–Feb 2025.'}],
    charts:[{title:'Police records in a newspaper, Jan–Nov',label:'unconfirmed',src:'fpjBplNov26',points:[['2024',480],['2025',432],['2026',495]],note:'Free Press Journal, 19 Dec 2026. Vehicle thefts are not included. The paper does not say outright that the 2024 and 2025 theft figures stop in November.'}],
    yearly:{src:'ncrbDist',points:[['2018',3462],['2019',2979],['2020',1555],['2021',1944],['2022',2415]],note:'Cases registered in Bhopal district. In 2022 NCRB split the district in two, so that bar adds the Commissionerate (2,213) and Bhopal Rural (202). Includes vehicle theft.'},
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   trees:{why:'Satellites cannot see city trees here',rows:[
    {kind:'satellite',headline:false,value:0,unit:'hectares',period:'every year 2016–2025, Bhopal district',label:'independently_reported',src:'gfw',note:'This zero does not mean no trees were cut. Bhopal district had only about 411 hectares of dense tree cover in 2000 by this measure, and street and garden trees are too scattered for the satellite to see.'}],
    monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{rows:[
    {kind:'official',headline:true,value:'72.18%',unit:'of usable storage',unitShort:'full, Kolar dam',periodShort:'17 Dec 2026',period:'Kolar dam on 17 Dec 2026 (81.86% a year earlier; 63.89% is normal for the date)',label:'officially_reported',src:'cwcKolar',note:'0.195 of 0.270 billion cubic metres. Kolar dam is one of the four sources Bhopal drinks from.'},
    {kind:'official',headline:false,value:'458.44',unit:'metres',period:'water level at Kolar dam on 17 Dec 2026; full level is 462.20 metres',label:'officially_reported',src:'cwcKolar'},
    {kind:'press',headline:false,value:'1,666.8',unit:'feet',period:'Upper Lake (Bada Talab) on 4 Sep 2026, when it reached its full tank level and a Bhadbhada dam gate was opened',label:'unconfirmed',src:'fpjBpl0905',note:'This is the latest Upper Lake level LIVABLE found. No newer reading was published that we could find (searched again on 22 Dec 2026).'},
    {kind:'press',headline:false,value:514,unit:'million litres a day',period:'supply capacity of the city\'s four sources (Narmada river, Kolar dam, Kerwa dam, Upper Lake), against about 450 used, May 2026',label:'unconfirmed',src:'fpjBpl0518',note:'Figures from the Bhopal Municipal Corporation\'s water works, as printed. In May 2026 the corporation said the city would be supplied from these surface sources alone, after E. coli was found in a well in Khanugaon.'}],
    charts:[{title:'Kolar dam: share of usable storage filled, mid-December (%)',src:'cwcKolar',points:[['Normal',63.89],['2025',81.86],['2026',72.18]],note:'As printed in the Central Water Commission bulletin of 17 December 2026. Normal is the bulletin\'s “normal storage” figure for the date.'}]},
   waterloss:{rows:[
    {kind:'press',value:'7,000+',unit:'pipeline leaks found',unitShort:'pipeline leaks found',periodShort:'state survey, early 2026',period:'in Bhopal, in a state Urban Administration Department survey of 16 city corporations (62,528 leaks in all), reported March 2026',label:'unconfirmed',src:'fpjBpl0310',note:'Bhopal had the most leaks of any city in the survey. By 10 March 2026 the corporation said it had repaired 2,457. Leaking pipes also let sewage into drinking water.'},
    {kind:'press',headline:false,value:8,unit:'million litres a day of untreated sewage',period:'flowing into the Lower Lake through two drains, according to a National Green Tribunal order of 30 Nov 2026',label:'unconfirmed',src:'fpjBpl1201',note:'The tribunal set environmental compensation of ₹16 crore a month on the Bhopal Municipal Corporation until the sewage is stopped, as reported. LIVABLE has not yet read the order itself.'}],
    chartWhy:'No yearly figures for water lost in Bhopal have been published that LIVABLE found.'}
  },
  good:[
   {title:'One of India\'s top clean cities',body:'In the government\'s 2024-25 cleanliness survey (Swachh Survekshan), Bhopal was named with Ahmedabad and Lucknow as the top clean cities among those not in the separate "Super Swachh League".',label:'officially_reported',src:'pibSS25'}
  ]},

 dehradun:{name:'Dehradun',
  note:'Dehradun is not one of the 19 cities in the government\'s yearly crime book (NCRB), and LIVABLE has not yet found published police figures for the city. So the crime numbers are empty rather than guessed.',
  metrics:{
   murder:{why:'Not in the national city tables; no police figures found yet',monthlyWhy:'No monthly figures found.'},
   rape:{why:'Not in the national city tables; no police figures found yet',monthlyWhy:'No monthly figures found.'},
   kidnap:{why:'Not in the national city tables; no police figures found yet',monthlyWhy:'No monthly figures found.'},
   theft:{why:'Not in the national city tables; no police figures found yet',monthlyWhy:'No monthly figures found.'},
   trees:{rows:[
    {kind:'satellite',value:39,unit:'hectares',unitShort:'hectares',periodShort:'2025',period:'2025, Dehradun district',label:'independently_reported',src:'gfw',note:'724 hectares in total from 2001 to 2025. Of the loss since 2016, the satellite model attributes 145 ha mainly to logging, 126 ha to settlements and infrastructure, 69 ha to farming, 31 ha to mining and similar uses, 16 ha to other natural causes and 4 ha to wildfire.'}],
    yearly:{src:'gfw',points:[[2016,27],[2017,156],[2018,18],[2019,7],[2020,6],[2021,23],[2022,27],[2023,74],[2024,34],[2025,39]],note:'Hectares per year, Dehradun district, from satellite. Year-to-year swings are large, so a single year says little.'},
    monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{why:'No public reading found yet',chartWhy:'No published readings found.'},
   waterloss:{why:'No public figure found yet',chartWhy:'No published figures found.'}
  },
  good:[
   {title:'About half the district is under trees',body:'Satellite data put dense tree cover at about 150,800 hectares in 2010, roughly half of Dehradun district\'s 306,700 hectares.',label:'independently_reported',src:'gfw'}
  ]},

 lucknow:{name:'Lucknow',
  note:'Lucknow is one of the 19 cities in the government\'s yearly crime book (NCRB). LIVABLE has read two of its rows so far, murder and rape for 2024; the rest of its city figures are not added yet, and no water or tree figure has been checked for Lucknow.',
  metrics:{
   murder:{rows:[
    {kind:'fir',headline:true,value:97,unit:'cases',unitShort:'cases',periodShort:'2024',period:'2024 (Jan–Dec), Lucknow city: 52 registered under the old penal code (IPC) and 45 under the new one (BNS), 98 victims',label:'officially_reported',src:'ncrb24lko',note:'3.3 per lakh people (2011 census population of 29.01 lakh, as NCRB uses).'}],
    rate:{2024:3.3},
    monthlyWhy:'No monthly figures found yet.'},
   rape:{rows:[
    {kind:'fir',headline:true,value:161,unit:'cases',unitShort:'cases',periodShort:'2024',period:'2024 (Jan–Dec), Lucknow city: 91 under IPC and 70 under BNS, 162 victims',label:'officially_reported',src:'ncrb24lko',note:'NCRB counts a case only under its most serious crime, and most rapes of children fall under the child-protection law (POCSO), which it counts separately.'}],
    monthlyWhy:'No monthly figures found yet.'},
   kidnap:{why:'In the national city tables; LIVABLE has not read this row yet',monthlyWhy:'No monthly figures found yet.'},
   theft:{why:'In the national city tables; LIVABLE has not read this row yet',monthlyWhy:'No monthly figures found yet.'},
   trees:{why:'Not checked for Lucknow yet',monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{why:'No public reading checked yet',chartWhy:'No published readings found.'},
   waterloss:{why:'No public figure checked yet',chartWhy:'No published figures found.'}
  },
  good:[
   {title:'One of India\'s top clean cities',body:'In the government\'s 2024-25 cleanliness survey (Swachh Survekshan), Lucknow was named with Ahmedabad and Bhopal as the top clean cities among those not in the separate "Super Swachh League".',label:'officially_reported',src:'pibSS25'}
  ]},
 delhi:{name:'Delhi',
  metrics:{
   murder:{rows:[
    {kind:'fir',value:504,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'3.1 per lakh people (2011 census population).'},
    {kind:'press',value:491,unit:'cases',period:'2025 (Delhi Police figure, 504 in 2024)',label:'unconfirmed',src:'delpol25'}],
    yearly:{src:'ncrb24',points:[[2022,501],[2023,503],[2024,504]],note:'NCRB, Delhi City.'},rate:{2024:3.1},
    monthlyWhy:'Delhi Police publish some periodic figures, but LIVABLE has not added them yet.'},
   rape:{rows:[
    {kind:'fir',value:1058,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'NCRB counts a case only under its most serious crime, and most rapes of children fall under the child-protection law (POCSO), which it counts separately. This is one reason its figure is lower than the police figure below.'},
    {kind:'press',value:1901,unit:'cases',period:'2025 (Delhi Police figure, 2,076 in 2024)',label:'unconfirmed',src:'delpol25',note:'A different count from NCRB\'s; the two should not be compared directly.'}],
    monthlyWhy:'Delhi Police publish some periodic figures, but LIVABLE has not added them yet.'},
   kidnap:{rows:[
    {kind:'fir',value:5580,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'34.2 per lakh people.'}],
    yearly:{src:'ncrb24',points:[[2022,5585],[2023,5681],[2024,5580]],note:'NCRB, Delhi City.'},rate:{2024:34.2},
    monthlyWhy:'No monthly figures added yet.'},
   theft:{rows:[
    {kind:'fir',value:180973,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'1,109.6 per lakh people. Includes vehicle theft. NCRB itself warns that cities should not be compared on crime figures alone.'}],
    rate:{2024:1109.6},
    monthlyWhy:'No monthly figures added yet.'},
   trees:{why:'Satellites cannot see city trees here',rows:[
    {kind:'satellite',headline:false,value:0,unit:'hectares',period:'every year 2016–2025, all of Delhi (the dataset lists Delhi as one district)',label:'independently_reported',src:'gfw',note:'This zero does not mean no trees were cut. Street, park and garden trees are too scattered for the satellite to see.'}],
    monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{why:'No lake or dam level published that LIVABLE found',rows:[
    {kind:'official',kindName:'Found by government auditors (CAG)',headline:false,value:24,unit:'per cent short',period:'raw water available against what Delhi needed, 2021-22 (22% short in 2017-18)',label:'officially_reported',src:'cagDJB',note:'This is a shortfall, not a stored amount: LIVABLE has not found a published daily storage figure for Delhi. The auditors found the shortfall of treated drinking water grew from 24.2% to 25.79% over the same years.'}],
    chartWhy:'No dated level readings to chart.'},
   waterloss:{rows:[
    {kind:'audit',value:'51–53',unit:'% of water supplied earned no revenue',unitShort:'% of water supplied earns no money',periodShort:'2017–2022',period:'each day on average, 2017-18 to 2021-22, Delhi Jal Board (non-revenue water)',label:'officially_reported',src:'cagDJB',note:'The auditors put the lost revenue at ₹4,988 crore. In 2021-22 the board billed only 371 million gallons a day, 40% of the drinking water it produced, and only 244 of those were billed from meter readings.'},
    {kind:'audit',headline:false,value:21,unit:'% lost in transmission',period:'2021-22, up from 16% in 2017-18',label:'officially_reported',src:'cagDJB'},
    {kind:'audit',headline:false,value:212.59,unit:'million gallons a day of sewage',period:'from 1,080 unauthorised colonies, dumped untreated into storm water drains',label:'officially_reported',src:'cagDJB',note:'Treated water released by 25 sewage plants into the Yamuna did not meet the pollution board\'s norms, the auditors found.'}],
    charts:[{title:'Transmission loss, start and end of the audit',src:'cagDJB',points:[['2017-18',16],['2021-22',21]],note:'Per cent of water lost in transmission, Delhi Jal Board. Only these two years are given in the summary.'}]}
  },
  good:[
   {title:'Fewer murders in 2025',body:'Delhi Police figures reported in January 2026 showed 491 murders in 2025, down from 504 in 2024.',label:'unconfirmed',src:'delpol25'}
  ]},

 mumbai:{name:'Mumbai',
  metrics:{
   murder:{rows:[
    {kind:'fir',value:107,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'0.6 per lakh people.'},
    {kind:'fir',headline:false,value:121,unit:'cases',period:'Jan–Oct 2026, Mumbai Police (107 in Jan–Oct 2025)',label:'officially_reported',src:'mumpolOct26'}],
    yearly:{src:'ncrb24',points:[[2022,135],[2023,124],[2024,107]],note:'NCRB, Mumbai.'},rate:{2024:0.6},
    monthly:{src:'mumpol',points:[['2025-01',9],['2025-02',10],['2025-03',15],['2025-04',12],['2025-05',16],['2025-06',6],['2025-07',6],['2025-08',6],['2025-09',11],['2025-10',9],['2025-11',9],['2025-12',7],['2026-01',8],['2026-02',10],['2026-03',20],['2026-04',16],['2026-05',16],['2026-06',7],['2026-07',9],['2026-08',16],['2026-09',10],['2026-10',6]],note:'Murder cases registered each month, Mumbai Police. Monthly counts are small, so they swing a lot from month to month.'}},
   rape:{rows:[
    {kind:'fir',value:411,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'NCRB counts a case only under its most serious crime, and most rapes of children are counted under the child-protection law (POCSO) instead. This is one reason it is lower than the police figure below.'},
    {kind:'fir',headline:false,value:1051,unit:'cases',period:'2024 (Jan–Dec), Mumbai Police',label:'officially_reported',src:'mumpolDec24',note:'The police count includes cases also registered under POCSO. Same year as the NCRB figure above, counted differently.'},
    {kind:'fir',headline:false,value:731,unit:'cases',period:'Jan–Oct 2026, Mumbai Police',label:'officially_reported',src:'mumpolOct26',note:'Since early 2026 the police list sexual offences under Section 69 of the new criminal law separately (300 cases in Jan–Oct 2026), so 2026 is not directly comparable with 2025.'}],
    monthly:{src:'mumpol',points:[['2026-02',66],['2026-03',61],['2026-04',78],['2026-05',64],['2026-06',79],['2026-07',64],['2026-08',59],['2026-09',54],['2026-10',66]],note:'Rape cases registered each month, Mumbai Police, from February 2026, when the police began listing Section 69 cases separately. Earlier months counted them together, so they are left out rather than mixed in.'}},
   kidnap:{rows:[
    {kind:'fir',value:1854,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'10.1 per lakh people.'}],
    yearly:{src:'ncrb24',points:[[2022,1754],[2023,1798],[2024,1854]],note:'NCRB, Mumbai.'},rate:{2024:10.1},
    monthlyWhy:'Mumbai Police monthly reports give kidnapping figures only for women and girls, not for everyone, so they are not shown as a total here.'},
   theft:{rows:[
    {kind:'fir',value:10854,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'59.0 per lakh people. Includes vehicle theft.'},
    {kind:'fir',headline:false,value:5586,unit:'thefts',period:'Jan–Oct 2026, Mumbai Police, not counting vehicles (6,855 in Jan–Oct 2025)',label:'officially_reported',src:'mumpolOct26',note:'Vehicle thefts are listed separately by the police: 2,220 in Jan–Oct 2026.'}],
    rate:{2024:59.0},
    monthly:{src:'mumpol',points:[['2025-01',493],['2025-02',438],['2025-03',465],['2025-04',498],['2025-05',1141],['2025-06',872],['2025-07',736],['2025-08',707],['2025-09',708],['2025-10',795],['2025-11',618],['2025-12',590],['2026-01',496],['2026-02',547],['2026-03',577],['2026-04',577],['2026-05',705],['2026-06',568],['2026-07',489],['2026-08',518],['2026-09',539],['2026-10',578]],note:'Thefts registered each month, Mumbai Police, not counting vehicle thefts (listed separately).'}},
   trees:{why:'Satellites cannot see city trees here',rows:[
    {kind:'satellite',headline:false,value:0,unit:'hectares',period:'every year 2016–2025, Mumbai City and Mumbai Suburban districts',label:'independently_reported',src:'gfw',note:'This zero does not mean no trees were cut. Street, park and garden trees are too scattered for the satellite to see.'}],
    monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{rows:[
    {kind:'press',value:70,unit:'% full',unitShort:'% full',periodShort:'10 Dec 2026',period:'Mumbai\'s seven lakes together on 10 Dec 2026 (10.17 lakh million litres), against a yearly need of 14.47 lakh million litres',label:'unconfirmed',src:'fpjMum1210',note:'The Brihanmumbai Municipal Corporation expects this to last until 10 June 2027, or 5 September 2027 with the 10% water cut in force since 15 May 2026 and reserve water from Bhatsa and Upper Vaitarna, according to the paper.'},
    {kind:'press',headline:false,value:74.48,unit:'% full',period:'29 Nov 2026 (87.76% on the same day in 2025)',label:'unconfirmed',src:'fpjMum1129'}],
    charts:[
     {title:'Recent readings',x:'day',src:'fpjMum1112',points:[['2026-11-03',84.35],['2026-11-29',74.48],['2026-12-10',70]],note:'Per cent of the seven lakes\' combined capacity, as printed by Free Press Journal (3 Nov from SaamTV via FPJ; 29 Nov and 10 Dec from FPJ). Not every day is shown, only days LIVABLE has a printed figure for.'},
     {title:'On 3 November, year by year',src:'fpjMum1112',points:[['2018',79.63],['2023',89.46],['2024',93.75],['2025',95.67],['2026',84.35]],note:'Per cent full on the same date each year, as printed. 2019 to 2022 were not given. 2026 was the lowest for this date since 2018.'}]},
   waterloss:{rows:[
    {kind:'press',value:34,unit:'% of daily supply lost',unitShort:'% lost to theft and leaks',periodShort:'Dec 2026',period:'"nearly 34 per cent" (1,400 million litres a day) of Mumbai\'s water lost to theft and pipeline leaks, as printed on 10 Dec 2026',label:'unconfirmed',src:'fpjMum1210',note:'The paper does not say where the figure comes from or which year it measures.'},
    {kind:'press',headline:false,value:400,unit:'million litres a day lost to evaporation',period:'from the lakes, a civic estimate printed in Dec 2026 (about 200 a year earlier)',label:'unconfirmed',src:'fpjMum1210',note:'Evaporation is a loss, not misuse, but it affects how long the stock lasts.'},
    {kind:'press',headline:false,value:null,unit:'',period:'A Maharashtra government resolution of 30 Nov 2026 bars drinking water for construction, road concreting, gardening and vehicle washing; the corporation is drafting a circular on car washing in housing societies.',label:'unconfirmed',src:'fpjMum1205',note:'As reported. LIVABLE has not yet read the resolution itself.'}],
    chartWhy:'No yearly figures for water lost in Mumbai have been published that LIVABLE found.'}
  },
  good:[
   {title:'Third-lowest murder rate of India\'s 19 big cities',body:'In 2024 Mumbai registered 0.6 murders per lakh people. Only Kolkata (0.4) and Kozhikode (0.5) were lower. Rates use 2011 census population.',label:'officially_reported',src:'ncrb24'},
   {title:'Fewer murders, three years running',body:'Registered murder cases fell from 135 in 2022 to 124 in 2023 and 107 in 2024.',label:'officially_reported',src:'ncrb24'}
  ]},

 bengaluru:{name:'Bengaluru',
  metrics:{
   murder:{rows:[
    {kind:'fir',value:176,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'2.1 per lakh people.'}],
    yearly:{src:'ncrb24',points:[[2022,173],[2023,206],[2024,176]],note:'NCRB, Bengaluru.'},rate:{2024:2.1},
    monthlyWhy:'Bengaluru City Police publish monthly crime reviews, but LIVABLE has not added them yet.'},
   rape:{rows:[
    {kind:'fir',value:168,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'NCRB counts a case only under its most serious crime, and most rapes of children are counted under the child-protection law (POCSO) instead.'}],
    monthlyWhy:'Bengaluru City Police publish monthly crime reviews, but LIVABLE has not added them yet.'},
   kidnap:{rows:[
    {kind:'fir',value:1215,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'14.3 per lakh people.'}],
    yearly:{src:'ncrb24',points:[[2022,946],[2023,1158],[2024,1215]],note:'NCRB, Bengaluru.'},rate:{2024:14.3},
    monthlyWhy:'Not added yet.'},
   theft:{rows:[
    {kind:'fir',value:9229,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'108.6 per lakh people. Includes vehicle theft.'}],
    rate:{2024:108.6},
    monthlyWhy:'Bengaluru City Police publish monthly crime reviews, but LIVABLE has not added them yet.'},
   trees:{why:'Satellites cannot see city trees here',rows:[
    {kind:'satellite',headline:false,value:0,unit:'hectares',period:'every year 2016–2025, Bangalore district',label:'independently_reported',src:'gfw',note:'This zero does not mean no trees were cut. Street, park and garden trees are too scattered for the satellite to see.'}],
    monthlyWhy:'Satellite tree loss is published once a year.'},
   storage:{rows:[
    {kind:'press',value:90.4,unit:'feet',unitShort:'feet at KRS dam (full: 124.80)',periodShort:'4 Dec 2026',period:'Krishnaraja Sagar (KRS) dam on 4 Dec 2026, against a maximum of 124.80 feet; 16.178 of 49.452 tmc ft stored, of which 7.799 tmc ft usable',label:'unconfirmed',src:'dhKRS1206',note:'KRS supplies Bengaluru, Mysuru and Mandya.'},
    {kind:'press',headline:false,value:35.0,unit:'tmc ft',period:'stored in the four Cauvery basin dams (KRS, Kabini, Hemavati, Harangi) on 7 Dec 2026',label:'unconfirmed',src:'dhKar1208',note:'The KRS superintending engineer told the paper Bengaluru needs about 2.5 tmc ft a month for drinking, and that about 30% of that comes from groundwater in the city.'}],
    chartWhy:'Not enough dated readings for a chart yet.'},
   waterloss:{rows:[
    {kind:'press',value:32.84,unit:'% unaccounted for',unitShort:'% unaccounted for',periodShort:'reported Aug 2026',period:'of the water Bengaluru gets, lost to leaks or drawn illegally (unaccounted-for water), as reported in Aug 2026; 48.45% in 2015-16',label:'unconfirmed',src:'dhUfw0810',note:'The board is adding meters by district to find where water is lost, and says it is cutting illegal connections.'}],
    chartWhy:'Only two years are given (48.45% in 2015-16 and 32.84% now), and the second is not tied to a stated year, so no chart.'}
  },
  good:[
   {title:'Fewer murders in 2024',body:'Registered murder cases fell from 206 in 2023 to 176 in 2024.',label:'officially_reported',src:'ncrb24'}
  ]}
}
};
