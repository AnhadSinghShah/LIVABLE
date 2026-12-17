/* Elected representatives for each city. Collected by hand from official records on 2026-12-17.
   Rules (do not break them):
   - Only official sources: sansad.in (Parliament) and mplads.mospi.gov.in (MP fund, MoSPI eSAKSHI dashboard).
   - Copy figures exactly as the source shows them, with the date LIVABLE checked. Never estimate or fill gaps.
   - A figure the source does not publish stays null and the page says why.
   - Match an MP to fund records by constituency and tenure, never by name text: names are spelled
     differently across the two sites, and payment records can name a vendor with the same name as an MP.
   - Only Lok Sabha seats whose name places them inside the city are listed. Seats that are only partly
     in the city are named in the city note, not listed as the city's MP.
   - Never store personal phone numbers, home addresses or family details, even though sansad.in shows them.
   - q counts are what sansad.in shows for the 18th Lok Sabha (from June 2024). A question asked jointly
     counts for every MP named on it, so the page says "named on", not "asked". */
'use strict';
window.LIVABLE_REPS={
checked:'2026-12-17',
sources:{
 lsMembers:{name:'Digital Sansad, Lok Sabha members (member profile, dashboard and questions)',url:'https://sansad.in/ls/members'},
 mplads:{name:'MPLADS eSAKSHI public dashboard, Ministry of Statistics and Programme Implementation',url:'https://mplads.mospi.gov.in/digigov/dashboard.html'},
 vs:{name:'Madhya Pradesh Vidhan Sabha, proceedings and question lists',url:'https://mpvidhansabha.nic.in/house%20proceedings/hp.htm'}
},
// what the public MPLADS dashboard can and cannot tell us, shown on every fund tab
fundNote:'The public dashboard gives every MP\'s allocated limit. It also lists works recommended, sanctioned, completed and paid for, but only the most recent 13,000 to 14,000 works across India, so adding them up per MP would undercount. LIVABLE shows those totals only once it has a complete official list.',
fundBefore:'The portal has no work-level records before 1 April 2023 (MoSPI\'s note on the dashboard).',
cities:{
 bhopal:{
  note:'Bhopal has one Lok Sabha seat. The seat is larger than the city: some of its works are carried out by the Sehore district collector.',
  mla:{status:'no_public_update_found',text:'LIVABLE has not found an official record of how much each Madhya Pradesh MLA gets or spends from the MLA area fund. Checked: the state planning department site and the Bhopal district site. Some districts, such as Ratlam, publish their lists; Bhopal does not yet.',
   questions:'The Vidhan Sabha posts every sitting day\'s questions in Hindi. LIVABLE has not counted them per MLA yet.',src:'vs'},
  mps:[
   {id:5674,name:'Alok Sharma',seat:'Bhopal',state:'Madhya Pradesh',party:'Bharatiya Janata Party',terms:1,email:'aloksharma.mp@mpls.sansad.in',recordUpdated:'2026-11-17',
    roles:[['Member, Committee on Housing and Urban Affairs','26 Sep 2024 onwards'],['Member, India-Japan Parliamentary Friendship Group','25 Feb 2026 onwards']],
    p:{questions:244,debates:12,specialMentions:4,bills:0,assurances:2,committees:3},
    recentQ:[[3969,'MSP of Shree Anna','Consumer Affairs, Food and Public Distribution','2026-08-12',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3969_Cei09E.pdf?source=lsapps'],
     [3935,'Foodgrain Stock Position and Procurement','Consumer Affairs, Food and Public Distribution','2026-08-12',10,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3935_03Luxd.pdf?source=lsapps'],
     [3695,'National Helpline for Senior Citizens','Social Justice and Empowerment','2026-08-11',13,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3695_TkUjeS.pdf?source=lsapps']],
    fund:{allocated:147284885.93,portalName:'ALOK SHARMA',portalSeat:'BHOPAL'}}
  ]},
 dehradun:{
  note:'No Lok Sabha seat is named after Dehradun. The city is split between seats that also cover large areas outside it, and LIVABLE has not yet checked the official boundary order, so no MP is listed here rather than a guess.',
  mla:{status:null,text:'MLAs for Uttarakhand are not added yet.'},
  mps:[]},
 delhi:{
  note:'Delhi has seven Lok Sabha seats, all inside the National Capital Territory.',
  mla:{status:null,text:'Delhi MLAs are not added yet.'},
  mps:[
   {id:5661,name:'Praveen Khandelwal',seat:'Chandni Chowk',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'p.khandelwal@mpls.sansad.in',recordUpdated:'2026-12-16',
    roles:[['Member, Committee on Commerce','26 Sep 2024 onwards'],['Member, Select Committee on the Jan Vishwas (Amendment of Provisions) Bill, 2025','1 Oct 2025 onwards']],
    p:{questions:40,debates:4,specialMentions:0,bills:2,assurances:2,committees:2},
    recentQ:[[3579,'Operationalisation of the Income Tax Act, 2025','Finance','2026-08-10',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3579_6V3wrd.pdf?source=lsapps'],
     [2327,'Upgradation of the Insolvency Ecosystem','Corporate Affairs','2026-08-03',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2327_XX2i3F.pdf?source=lsapps'],
     [5903,'Employment Data of Informal Workers','Labour and Employment','2026-03-30',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/187/AU5903_DN5Xbb.pdf?source=lsapps']],
    fund:{allocated:147470276,portalName:'Praveen Khandelwal',portalSeat:'CHANDINI CHOWK'}},
   {id:5563,name:'Harsh Malhotra',seat:'East Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'harshdeep.malhotra@mpls.sansad.in',recordUpdated:'2025-08-15',
    minister:'Union Minister of State, Corporate Affairs, and Road Transport and Highways (from 9 Jun 2024)',
    roles:[],
    p:{questions:0,debates:42,specialMentions:0,bills:1,assurances:0,committees:0},recentQ:[],
    fund:{allocated:147134131,portalName:'Harsh Malhotra',portalSeat:'EAST DELHI'}},
   {id:5588,name:'Bansuri Swaraj',seat:'New Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'bansuri.swaraj@mpls.sansad.in',recordUpdated:'2026-10-26',
    roles:[['Member, Committee on External Affairs','26 Sep 2024 onwards'],['Member, Committee on Education, Women, Children, Youth and Sports','26 Sep 2024 onwards']],
    p:{questions:41,debates:18,specialMentions:6,bills:2,assurances:0,committees:6},
    recentQ:[[2896,'Mission Karmayogi & iGOT Digital Capacity Building','Personnel, Public Grievances and Pensions','2026-08-05',6,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2896_AMZimb.pdf?source=lsapps'],
     [2769,'Onboarding of Legislatures onto the NeVA','Parliamentary Affairs','2026-08-05',14,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2769_2b0M6y.pdf?source=lsapps'],
     [1943,'Status of Metro Rail Projects','Housing and Urban Affairs','2026-07-30',4,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU1943_vmUqd2.pdf?source=lsapps']],
    fund:{allocated:159600907.11,portalName:'Bansuri Swaraj',portalSeat:'NEW DELHI'}},
   {id:4606,name:'Manoj Tiwari',seat:'North East Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:3,email:'tiwari.manoj@mpls.sansad.in',recordUpdated:'2025-08-15',
    roles:[['Member, Committee on Transport, Tourism and Culture','26 Sep 2024 onwards'],['Member, Committee on Estimates','14 Aug 2024 onwards']],
    p:{questions:273,debates:25,specialMentions:2,bills:5,assurances:4,committees:7},
    recentQ:[[4106,'National Film Development Corporation','Information and Broadcasting','2026-08-12',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4106_U74Isb.pdf?source=lsapps'],
     [3926,'Millet Procurement and Distribution under the Public Distribution System','Consumer Affairs, Food and Public Distribution','2026-08-12',20,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3926_z9wZw4.pdf?source=lsapps'],
     [3265,'Implementation of Women and Child Welfare Schemes','Women and Child Development','2026-08-07',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3265_oSrANg.pdf?source=lsapps']],
    fund:{allocated:253159400.11,portalName:'Manoj Tiwari',portalSeat:'NORTH EAST DELHI'}},
   {id:5587,name:'Yogender Chandolia',seat:'North West Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'yogender.chandolia@mpls.sansad.in',recordUpdated:'2026-11-17',
    roles:[['Member, Committee on Labour, Textiles and Skill Development','26 Sep 2024 onwards'],['Member, Committee on Government Assurances','4 Mar 2025 onwards']],
    p:{questions:267,debates:28,specialMentions:7,bills:0,assurances:5,committees:5},
    recentQ:[[353,'Strengthening Multi-Hazard Early Warning Systems','Earth Sciences','2026-08-12',2,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AS353_WlpV7o.pdf?source=lsapps'],
     [4006,'Programme Implementation and MPLADS Reforms','Statistics and Programme Implementation','2026-08-12',10,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4006_lcz5Wb.pdf?source=lsapps'],
     [327,'Logistics Efficiency under PMGS-NMP','Commerce and Industry','2026-08-11',2,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AS327_tYLfn2.pdf?source=lsapps']],
    fund:{allocated:152060589.11,portalName:'Yogendra Chandoliya',portalSeat:'NORTH WEST DELHI(SC)'}},
   {id:5543,name:'Ramvir Singh Bidhuri',seat:'South Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'ramvirsingh.bidhuri@mpls.sansad.in',recordUpdated:'2026-07-10',
    roles:[['Member, Committee on Health and Family Welfare','26 Sep 2024 onwards'],['Member, Committee on Privileges','3 Mar 2026 onwards']],
    p:{questions:167,debates:30,specialMentions:8,bills:0,assurances:4,committees:5},
    recentQ:[[4062,'5G Service in Delhi and Mumbai','Communications','2026-08-12',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4062_voUuBB.pdf?source=lsapps'],
     [337,'Curbing Cyber Financial Frauds','Home Affairs','2026-08-11',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AS337_x3tuGy.pdf?source=lsapps'],
     [3455,'EPS-1995','Labour and Employment','2026-08-10',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3455_gf7EWa.pdf?source=lsapps']],
    fund:{allocated:153536057.11,portalName:'Ramvir Singh Bidhuri',portalSeat:'SOUTH DELHI'}},
   {id:5565,name:'Kamaljeet Sehrawat',seat:'West Delhi',state:'Delhi',party:'Bharatiya Janata Party',terms:1,email:'kamaljeet.sehrawat@mpls.sansad.in',recordUpdated:'2026-11-17',
    roles:[['Member, Committee on Petroleum and Natural Gas','26 Sep 2024 onwards'],['Member, Committee on Petitions','24 Feb 2025 onwards']],
    p:{questions:230,debates:22,specialMentions:8,bills:4,assurances:3,committees:6},
    recentQ:[[3940,'National Quantum Mission','Science and Technology','2026-08-12',7,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3940_24zlhI.pdf?source=lsapps'],
     [3935,'Foodgrain Stock Position and Procurement','Consumer Affairs, Food and Public Distribution','2026-08-12',10,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3935_03Luxd.pdf?source=lsapps'],
     [331,'Promotion of Natural Farming','Agriculture and Farmers Welfare','2026-08-11',2,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AS331_0bpiJC.pdf?source=lsapps']],
    fund:{allocated:147070957.11,portalName:'Kamaljeet Sehrawat',portalSeat:'WEST DELHI'}}
  ]},
 mumbai:{
  note:'Mumbai has six Lok Sabha seats, each named after a part of the city.',
  mla:{status:null,text:'Maharashtra MLAs are not added yet.'},
  mps:[
   {id:5551,name:'Piyush Vedprakash Goyal',seat:'Mumbai North',state:'Maharashtra',party:'Bharatiya Janata Party',terms:1,email:null,recordUpdated:'2026-10-08',
    minister:'Union Cabinet Minister of Commerce and Industry (from 9 Jun 2024)',
    roles:[],
    p:{questions:0,debates:17,specialMentions:1,bills:6,assurances:0,committees:0},recentQ:[],
    fund:{allocated:150493957.11,portalName:'Piyush Vedprakash Goyal',portalSeat:'MUMBAI NORTH'}},
   {id:5754,name:'Varsha Eknath Gaikwad',seat:'Mumbai North Central',state:'Maharashtra',party:'Indian National Congress',terms:1,email:'gaikwad.varsha3@mpls.sansad.in',recordUpdated:'2026-10-06',
    roles:[['Member, Committee on Housing and Urban Affairs','26 Sep 2026 onwards'],['Member, Joint Committee on Offices of Profit','8 Oct 2024 onwards']],
    p:{questions:254,debates:49,specialMentions:14,bills:2,assurances:2,committees:4},
    recentQ:[[4138,'e-Governance Services in Mumbai','Electronics and Information Technology','2026-08-12',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4138_ce1luB.pdf?source=lsapps'],
     [3485,'Sports Ecosystem in Maharashtra','Youth Affairs and Sports','2026-08-10',4,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3485_yOevoe.pdf?source=lsapps'],
     [3170,'Performance of MSMEs in Mumbai','Micro, Small and Medium Enterprises','2026-08-06',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3170_aXjCN5.pdf?source=lsapps']],
    fund:{allocated:149140719.11,portalName:'GAIKWAD VARSHA EKNATH',portalSeat:'MUMBAI NORTH-CENTRAL'}},
   {id:4393,name:'Sanjay Dina Patil',seat:'Mumbai North East',state:'Maharashtra',party:'Shiv Sena',terms:2,email:'sd.patil@mpls.sansad.in',recordUpdated:'2025-08-15',
    roles:[['Member, Committee on Housing and Urban Affairs','26 Sep 2024 onwards']],
    p:{questions:228,debates:16,specialMentions:3,bills:0,assurances:3,committees:3},
    recentQ:[[3281,'Pendency of Cases in Mumbai Courts','Law and Justice','2026-08-07',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3281_4Egyza.pdf?source=lsapps'],
     [2857,'Contribution of Mumbai as Film, Television, Digital Media and Broadcasting Hub','Information and Broadcasting','2026-08-05',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2857_xQIRSr.pdf?source=lsapps'],
     [2462,'Promotion of Mumbai\'s Diverse Cultural Heritage','Culture','2026-08-03',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU2462_61ZriL.pdf?source=lsapps']],
    fund:{allocated:147803795.11,portalName:'SANJAY DINA PATIL',portalSeat:'MUMBAI NORTH EAST'}},
   {id:5701,name:'Ravindra Dattaram Waikar',seat:'Mumbai North West',state:'Maharashtra',party:'Shiv Sena',terms:1,email:'ravindrawaikar.mp@mpls.sansad.in',recordUpdated:'2026-10-05',
    roles:[['Member, Committee on Commerce','26 Sep 2026 onwards']],
    p:{questions:243,debates:53,specialMentions:12,bills:18,assurances:0,committees:3},
    recentQ:[[3643,'Implementation and Impact of the National Credit Framework (NCrF)','Education','2026-08-10',5,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3643_lAgjWk.pdf?source=lsapps'],
     [3424,'Setting Up of New Urban Primary Health Centres','Health and Family Welfare','2026-08-07',5,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3424_59UsGR.pdf?source=lsapps'],
     [3200,'Cap on Airfare','Civil Aviation','2026-08-06',5,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3200_GpnVYL.pdf?source=lsapps']],
    fund:{allocated:164563957.11,portalName:'RAVINDRA DATTARAM WAIKAR',portalSeat:'MUMBAI NORTH WEST'}},
   {id:4713,name:'Arvind Ganpat Sawant',seat:'Mumbai South',state:'Maharashtra',party:'Shiv Sena (Uddhav Balasaheb Thackrey)',terms:3,email:'arvind.sawant@mpls.sansad.in',recordUpdated:'2025-08-15',
    roles:[['Member, Committee on Transport, Tourism and Culture','26 Sep 2026 onwards'],['Member, Committee on Estimates','14 Aug 2024 onwards'],['Member, Committee on Privileges','3 Mar 2026 onwards']],
    p:{questions:205,debates:54,specialMentions:9,bills:16,assurances:6,committees:10},
    recentQ:[[3790,'Extension of PMMSY','Fisheries, Animal Husbandry and Dairying','2026-08-11',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3790_wCqp4N.pdf?source=lsapps'],
     [3480,'Funds Sanctioned/Utilised for Afforestation','Environment, Forest and Climate Change','2026-08-10',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3480_oB9Wkc.pdf?source=lsapps'],
     [3387,'Inland Water Transport in Maharashtra','Ports, Shipping and Waterways','2026-08-07',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3387_IxZj85.pdf?source=lsapps']],
    fund:{allocated:154934703.11,portalName:'Arvind Ganpat Sawant',portalSeat:'MUMBAI SOUTH'}},
   {id:5648,name:'Anil Yeshwant Desai',seat:'Mumbai South Central',state:'Maharashtra',party:'Shiv Sena (Uddhav Balasaheb Thackrey)',terms:1,email:'anil.desai@mpls.sansad.in',recordUpdated:'2026-10-08',
    roles:[['Member, Committee on Transport, Tourism and Culture','26 Sep 2026 onwards'],['Member, Committee on Estimates','1 May 2026 to 30 Apr 2027']],
    p:{questions:127,debates:23,specialMentions:3,bills:11,assurances:5,committees:4},
    recentQ:[[3736,'Milk Production','Fisheries, Animal Husbandry and Dairying','2026-08-11',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3736_NvEa6l.pdf?source=lsapps'],
     [3471,'Conservation of Heritage Sites of Shivaji Maharaj','Culture','2026-08-10',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3471_2j1CWI.pdf?source=lsapps'],
     [3040,'Restrictions on Purchase of Vehicles','Road Transport and Highways','2026-08-06',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3040_WI4eaO.pdf?source=lsapps']],
    fund:{allocated:152001392.11,portalName:'ANIL YESHWANT DESAI',portalSeat:'MUMBAI SOUTH CENTRAL'}}
  ]},
 bengaluru:{
  note:'Three Lok Sabha seats are named after Bengaluru: North, Central and South. Bangalore Rural also covers parts of the city\'s edge but mostly lies outside it, so it is not listed.',
  mla:{status:null,text:'Karnataka MLAs are not added yet.'},
  mps:[
   {id:4321,name:'P C Mohan',seat:'Bangalore Central',state:'Karnataka',party:'Bharatiya Janata Party',terms:4,email:'pc.mohan@mpls.sansad.in',recordUpdated:'2025-08-15',
    roles:[['Chairperson, Committee on Social Justice and Empowerment','26 Sep 2024 onwards'],['Member, Committee on Estimates','14 Aug 2024 onwards']],
    p:{questions:225,debates:25,specialMentions:0,bills:1,assurances:2,committees:7},
    recentQ:[[4059,'Rollout of Kavach 4.0 on South Western Railway Zone','Railways','2026-08-12',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4059_BFkcEg.pdf?source=lsapps'],
     [3751,'Misleading Mobile Applications','Home Affairs','2026-08-11',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3751_Uf05QB.pdf?source=lsapps'],
     [3728,'Progress under SMILE Scheme','Social Justice and Empowerment','2026-08-11',8,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3728_5w1bqx.pdf?source=lsapps']],
    fund:{allocated:163235612.11,portalName:'P C Mohan',portalSeat:'BANGALORE CENTRAL'}},
   {id:4616,name:'Shobha Karandlaje',seat:'Bangalore North',state:'Karnataka',party:'Bharatiya Janata Party',terms:3,email:'karandlaje.shobha@mpls.sansad.in',recordUpdated:'2025-08-15',
    minister:'Union Minister of State, Micro, Small and Medium Enterprises, and Labour and Employment (from 11 Jun 2024)',
    roles:[],
    p:{questions:0,debates:23,specialMentions:0,bills:0,assurances:0,committees:0},recentQ:[],
    fund:{allocated:149578176.11,portalName:'SHOBHA KARANDLAJE',portalSeat:'BANGALORE NORTH'}},
   {id:5182,name:'Tejasvi Surya',seat:'Bangalore South',state:'Karnataka',party:'Bharatiya Janata Party',terms:2,email:'tejasvi.surya@mpls.sansad.in',recordUpdated:'2025-08-15',
    roles:[['Chairperson, Select Committee on the Jan Vishwas (Amendment of Provisions) Bill, 2025','1 Oct 2025 onwards'],['Member, Committee on Science and Technology, Environment, Forests and Climate Change','26 Sep 2024 onwards']],
    p:{questions:210,debates:30,specialMentions:8,bills:4,assurances:6,committees:12},
    recentQ:[[3635,'Environmental Clearance for Bengaluru Tunnel Road Project','Environment, Forest and Climate Change','2026-08-10',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3635_eeiZYx.pdf?source=lsapps'],
     [3230,'Implementation of Nirbhaya Fund Projects in Karnataka','Women and Child Development','2026-08-07',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3230_aUbdHN.pdf?source=lsapps'],
     [3106,'Periodic Safety Audits of Operational Metro Rail Systems','Housing and Urban Affairs','2026-08-06',1,'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3106_TPAOeV.pdf?source=lsapps']],
    fund:{allocated:172218017.11,portalName:'Shri LS Tejasvi Surya',portalSeat:'BANGALORE SOUTH'}}
  ]}
}};
