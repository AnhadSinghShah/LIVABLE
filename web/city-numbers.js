/* Figures for the "<City> in numbers" section. Researched by hand.
   Rules (do not break them):
   - Every number has a source in D.sources with a working URL, the date the source published it and the
     date LIVABLE checked it. Copy numbers exactly as the source prints them. Never estimate or fill gaps.
   - kind says where a number comes from:
       fir      registered by police (FIRs), from a government or police publication
       official other official statements
       press    a figure printed by a newspaper (we did not see the underlying police document)
     The "In the news" row (stories LIVABLE collected) and the "Alleged or unconfirmed" row are built by numbers.js.
   - Sexual violence: totals only. Never a name, place, age or any detail that could identify a survivor
     (Section 72 BNS, formerly Section 228A IPC).
   - Do not compare figures with different definitions as if they were the same. Say so in a note.
   - "label" is one of LIVABLE's seven verification labels.
   Checked against the sources on 2026-12-16. */
'use strict';
window.LIVABLE_CITY_NUMBERS={
checked:'2026-12-16',
newsSince:'2026-12-14', // first day LIVABLE's news collection ran
compareYear:2024,

metrics:[
 {id:'murder',name:'Murders',unit:'cases',
  newsQuery:'murder or murdered or हत्या or हत्याकांड',newsWords:'murder (or हत्या)',
  explain:'Murder cases registered by police. One case can have more than one victim.'},
 {id:'rape',name:'Rapes',unit:'cases',
  newsQuery:null,newsNote:'LIVABLE keeps news stories about sexual violence out of its public search to protect survivors, so they are not counted here.',
  explain:'Rape cases registered by police. Different publications count these differently, so the numbers below do not all match. Each line says what it counts.',
  care:'LIVABLE shows totals only. It never shows anything that could identify a survivor, as Indian law requires (Section 72, Bharatiya Nyaya Sanhita).'},
 {id:'kidnap',name:'Kidnappings and abductions',unit:'cases',
  newsQuery:'kidnap or kidnapped or kidnapping or abducted or abduction or अपहरण',newsWords:'kidnapping or abduction (or अपहरण)',
  explain:'Kidnapping and abduction cases registered by police. Under Indian law, taking a minor away from their guardian is kidnapping even if the minor agreed, and missing-child cases are often registered this way. So this is a count of cases, not of people taken by strangers.'},
 {id:'theft',name:'Thefts',unit:'cases',
  newsQuery:'theft or thieves or stolen or चोरी',newsWords:'theft, thieves or stolen (or चोरी)',
  explain:'Theft cases registered by police. Many small thefts are never reported.'},
 {id:'trees',name:'Tree cover lost',unit:'hectares',tone:'env',
  rows:['satellite','official','news'],
  newsQuery:'"tree felling" or "trees felled" or "cutting of trees" or "पेड़ों की कटाई" or "पेड़ काटे"',newsWords:'trees being cut (or पेड़ों की कटाई)',
  explain:'Land where trees taller than 5 metres were cleared or died, as seen from satellites. 1 hectare is about the size of a football ground and a half. Satellites cannot see scattered street and garden trees, so this misses most tree cutting inside cities.'}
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
 gfw:{name:'Global Forest Watch, tree cover loss by district, India (University of Maryland and WRI, data version 2026-04-27)',url:'https://gfw2-data.s3.amazonaws.com/country-pages/country_stats/download/2025/IND.xlsx',published:'2026-04-27',checked:'2026-12-16',
  note:'Satellite-based (Landsat, 30-metre squares), at 30% canopy density. A computer model classifies each square, so these are modelled from images, not counted on the ground. "Loss" includes felling, fire, storms and disease; it is not the same as deforestation. Methods improved around 2011–2015, so early and recent years are not fully comparable. District boundaries are GADM\'s.'},
 pibSS25:{name:'Press Information Bureau, Ministry of Housing and Urban Affairs, Swachh Survekshan 2024-25 results',url:'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2145461',published:'2025-07-17',checked:'2026-12-16'}
},

cities:{
 bhopal:{name:'Bhopal',
  note:'Bhopal is not one of the 19 cities in the government\'s yearly crime book (NCRB), and its police do not publish monthly figures that LIVABLE has found. The figures here are what newspapers printed. LIVABLE is looking for official district figures.',
  metrics:{
   murder:{rows:[
    {kind:'press',headline:true,value:49,unit:'murders',unitShort:'murders',periodShort:'2025',period:'2025, Bhopal district (1 Jan to mid-Dec)',label:'independently_reported',src:'fpjBpl25',note:'Free Press Journal, citing senior police officers.'},
    {kind:'press',value:7,unit:'murders',period:'Jan–Feb 2026 (6 in Jan–Feb 2025, 6 in Jan–Feb 2024)',label:'independently_reported',src:'fpjBpl26',note:'Free Press Journal, citing police records.'}],
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   rape:{rows:[
    {kind:'press',headline:true,value:51,unit:'cases',unitShort:'cases',periodShort:'Jan–Feb 2026',period:'Jan–Feb 2026 (57 in Jan–Feb 2025, 48 in Jan–Feb 2024)',label:'independently_reported',src:'fpjBpl26',note:'Free Press Journal, citing police records.'}],
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   kidnap:{why:'No police or newspaper figure found yet',monthlyWhy:'No monthly figures found.'},
   theft:{rows:[
    {kind:'press',headline:true,value:80,unit:'thefts',unitShort:'thefts',periodShort:'Jan–Feb 2026',period:'Jan–Feb 2026 (71 in 2025, 115 in 2024, same months)',label:'independently_reported',src:'fpjBpl26',note:'Free Press Journal, citing police records. Vehicle thefts are counted separately: 268 in Jan–Feb 2026 and 348 in Jan–Feb 2025.'}],
    monthlyWhy:'Bhopal police do not publish monthly figures that LIVABLE has found.'},
   trees:{why:'Satellites cannot see city trees here',rows:[
    {kind:'satellite',headline:false,value:0,unit:'hectares',period:'every year 2016–2025, Bhopal district',label:'independently_reported',src:'gfw',note:'This zero does not mean no trees were cut. Bhopal district had only about 411 hectares of dense tree cover in 2000 by this measure, and street and garden trees are too scattered for the satellite to see.'}],
    monthlyWhy:'Satellite tree loss is published once a year.'}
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
    monthlyWhy:'Satellite tree loss is published once a year.'}
  },
  good:[
   {title:'About half the district is under trees',body:'Satellite data put dense tree cover at about 150,800 hectares in 2010, roughly half of Dehradun district\'s 306,700 hectares.',label:'independently_reported',src:'gfw'}
  ]},

 delhi:{name:'Delhi',
  metrics:{
   murder:{rows:[
    {kind:'fir',value:504,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'3.1 per lakh people (2011 census population).'},
    {kind:'press',value:491,unit:'cases',period:'2025 (Delhi Police figure, 504 in 2024)',label:'independently_reported',src:'delpol25'}],
    yearly:{src:'ncrb24',points:[[2022,501],[2023,503],[2024,504]],note:'NCRB, Delhi City.'},rate:{2024:3.1},
    monthlyWhy:'Delhi Police publish some periodic figures, but LIVABLE has not added them yet.'},
   rape:{rows:[
    {kind:'fir',value:1058,unit:'cases',unitShort:'cases',period:'2024 (Jan–Dec)',label:'officially_reported',src:'ncrb24',note:'NCRB counts a case only under its most serious crime, and most rapes of children fall under the child-protection law (POCSO), which it counts separately. This is one reason its figure is lower than the police figure below.'},
    {kind:'press',value:1901,unit:'cases',period:'2025 (Delhi Police figure, 2,076 in 2024)',label:'independently_reported',src:'delpol25',note:'A different count from NCRB\'s; the two should not be compared directly.'}],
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
    monthlyWhy:'Satellite tree loss is published once a year.'}
  },
  good:[
   {title:'Fewer murders in 2025',body:'Delhi Police figures reported in January 2026 showed 491 murders in 2025, down from 504 in 2024.',label:'independently_reported',src:'delpol25'}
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
    monthlyWhy:'Satellite tree loss is published once a year.'}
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
    monthlyWhy:'Satellite tree loss is published once a year.'}
  },
  good:[
   {title:'Fewer murders in 2024',body:'Registered murder cases fell from 206 in 2023 to 176 in 2024.',label:'officially_reported',src:'ncrb24'}
  ]}
}
};
