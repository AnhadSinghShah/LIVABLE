/* Near Me: government and public services, collected by hand. Rules (tested by backend/tests/test_nearme_data.py):
   - Everything after "window.LIVABLE_NEARME=" up to the final ";" must be valid JSON.
   - Government and public services only. No paid placement, no sponsored ranking, no private businesses.
     Order inside a category is the order of the source, never a ranking.
   - Every service cites the official page it came from ("src") and the date LIVABLE read it ("checked").
     Only government, municipal, utility or public-hospital websites count as sources. Never a directory site.
   - Copy names, addresses and numbers exactly as the source prints them. Never complete, guess or "fix" a number.
     If the source prints none, leave "phones" empty: the page then says "No verified contact found".
     (Mumbai City's district page prints landlines without the 022 code; "tel" adds it only for the call link.)
   - "label" is one of LIVABLE's seven verification labels. Copied from an official page is "officially_reported";
     "verified" would need a second, independent check (calling the number) that has not been done.
   - Citizen submissions go in "submitted", labelled "citizen_submitted", never mixed with official entries.
   - "centre" is a rough city centre used only to suggest the nearest city when someone taps "Use my location".
     It is not a claim about any service. */
'use strict';
window.LIVABLE_NEARME={
"checked":"2026-12-19",
"cats":[
 {"id":"emergency","name":"Emergency helplines"},
 {"id":"hospital","name":"Government hospitals"},
 {"id":"police","name":"Police"},
 {"id":"municipal","name":"Municipal corporation"},
 {"id":"water","name":"Water and sewage"},
 {"id":"electricity","name":"Electricity"},
 {"id":"garbage","name":"Garbage and sanitation"}
],
"national":[
 {"id":"erss-112","cat":"emergency","name":"112: single emergency number (police, fire, ambulance and more)","address":"","phones":[{"n":"112","label":"Emergency, all States and UTs"}],"hours":"","web":"https://112.gov.in/","label":"officially_reported","checked":"2026-12-19",
  "note":"The Emergency Response Support System says 112 is operational in all 36 States and UTs and that older numbers such as 100, 101, 108 and 181 are being folded into it.",
  "src":{"name":"112.gov.in, Ministry of Home Affairs ERSS","url":"https://112.gov.in/"}}
],
"cities":{
"bhopal":{"name":"Bhopal","centre":[23.2599,77.4126],
 "services":[
  {"id":"bpl-helplines","cat":"emergency","name":"District helplines","address":"","phones":[{"n":"100","label":"Police (Dial 100)"},{"n":"101","label":"Fire"},{"n":"108","label":"Ambulance"},{"n":"1090","label":"Women helpline"},{"n":"1098","label":"Child helpline"},{"n":"181","label":"CM Helpline"}],"hours":"","web":"https://bhopal.nic.in/en/helpline/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bhopal, Helpline page","url":"https://bhopal.nic.in/en/helpline/"}},
  {"id":"bpl-aiims","cat":"hospital","name":"All India Institute of Medical Sciences, Bhopal","address":"Bhopal, PIN 462020","phones":[{"n":"0755-2982607","label":"Hospital enquiry helpline"},{"n":"07552985569","label":"Hospital enquiry helpline"}],"hours":"","web":"https://www.aiimsbhopal.edu.in/","label":"officially_reported","checked":"2026-12-19",
   "note":"Central government institute. The district directory prints its phone as +91-0755-298260, a digit short, so LIVABLE shows the hospital's own enquiry numbers instead.",
   "src":{"name":"AIIMS Bhopal home page; District Bhopal, Hospitals","url":"https://www.aiimsbhopal.edu.in/"}},
  {"id":"bpl-jp","cat":"hospital","name":"Government Jai Prakash District Hospital","address":"1250, Link Road No.2 Tulsi Nagar, Shivaji Nagar, Bhopal, 462001","phones":[{"n":"0755-2556812","label":"Hospital"}],"hours":"","web":"http://www.jphospital.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bhopal, Hospitals","url":"https://bhopal.nic.in/en/public-utility-category/hospitals/"}},
  {"id":"bpl-bmhrc","cat":"hospital","name":"Bhopal Memorial Hospital & Research Centre","address":"Bhopal, PIN 462038","phones":[{"n":"+91-755-2742212","label":"Hospital"}],"hours":"","web":"https://bmhrc.ac.in","label":"officially_reported","checked":"2026-12-19","note":"Listed by the district as a Government of India / ICMR tertiary hospital.",
   "src":{"name":"District Bhopal, Hospitals","url":"https://bhopal.nic.in/en/public-utility-category/hospitals/"}},
  {"id":"bpl-bmc","cat":"municipal","name":"Bhopal Municipal Corporation","address":"Harshwardhan complex, Mata Mandir, Bhopal (M.P.), 462001","phones":[{"n":"+91-755-2701222","label":"Office"}],"hours":"","web":"https://www.bmconline.gov.in/sap/bc/ui5_ui5/sap/zbmcprdhome/index.html","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bhopal, Bhopal Municipal Corporation","url":"https://bhopal.nic.in/en/public-utility/bhopal-municipal-corporation/"}},
  {"id":"bpl-mpcz","cat":"electricity","name":"Madhya Pradesh Madhya Kshetra Vidyut Vitaran Co. Ltd","address":"Bijli Nagar Colony, Nishtha Parisar, Govindpura, Bhopal – 462023","phones":[{"n":"1912","label":"Complaints"},{"n":"18002331912","label":"Complaints, toll free"},{"n":"0755-2602033","label":"Office"}],"hours":"","web":"https://portal.mpcz.in","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bhopal, Electricity; 1912 numbers from the MPCZ portal (Official website)","url":"https://bhopal.nic.in/en/public-utility-category/electricity/"}}
 ],
 "submitted":[]},
"dehradun":{"name":"Dehradun","centre":[30.3165,78.0322],
 "services":[
  {"id":"ddn-helplines","cat":"emergency","name":"District helplines","address":"","phones":[{"n":"100","label":"Police Control Room"},{"n":"101","label":"Fire Brigade"},{"n":"1098","label":"Child helpline"},{"n":"180018041111","label":"Women’s helpline"}],"hours":"","web":"https://dehradun.nic.in/en/helpline/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Helpline page","url":"https://dehradun.nic.in/en/helpline/"}},
  {"id":"ddn-doon","cat":"hospital","name":"Doon Hospital, Dehradun","address":"New Rd, Race Course, Dehradun, Uttarakhand, 248001","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Hospitals","url":"https://dehradun.nic.in/public-utility-category/hospitals/"}},
  {"id":"ddn-coronation","cat":"hospital","name":"Coronation Hospital, Dehradun","address":"Dalanwala, Dehradun, Uttarakhand 248001","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Hospitals","url":"https://dehradun.nic.in/public-utility-category/hospitals/"}},
  {"id":"ddn-aiims","cat":"hospital","name":"AIIMS Rishikesh","address":"Virbhadra Road Shivaji Nagar, near Barrage, Sturida Colony, Rishikesh, Uttarakhand 249203","phones":[],"hours":"","web":"http://aiimsrishikesh.edu.in/aiims/","label":"officially_reported","checked":"2026-12-19","note":"Listed by Dehradun district; it is in Rishikesh, not Dehradun city.",
   "src":{"name":"District Dehradun, Hospitals","url":"https://dehradun.nic.in/public-utility-category/hospitals/"}},
  {"id":"ddn-nagarnigam","cat":"municipal","name":"Nagar Nigam Dehradun","address":"Near Doon Hospital, New Road, Dehradun -248001","phones":[{"n":"+91-135-2714074","label":"Office"}],"hours":"","web":"http://nagarnigamdehradun.com/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Municipalities","url":"https://dehradun.nic.in/public-utility-category/municipality/"}},
  {"id":"ddn-ujs","cat":"water","name":"Uttarakhand Jal Sansthan","address":"","phones":[{"n":"1916","label":"Complaints, toll free"},{"n":"18001804100","label":"Complaints, toll free"}],"hours":"","web":"https://ujs.uk.gov.in/","label":"officially_reported","checked":"2026-12-19","note":"Online complaint form on the same site.",
   "src":{"name":"Uttarakhand Jal Sansthan, Customer Care","url":"https://ujs.uk.gov.in/customer-care/"}},
  {"id":"ddn-ujs-south","cat":"water","area":"Rajpur Road","name":"Uttarakhand Jal Sansthan, Executive Engineer South","address":"32-Rajpur Road Dehradun","phones":[{"n":"0135-2742028","label":"Office"}],"hours":"","web":"https://ujs.uk.gov.in/contact-us/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Uttarakhand Jal Sansthan, Contact Us","url":"https://ujs.uk.gov.in/contact-us/"}},
  {"id":"ddn-ujs-north","cat":"water","area":"Rajpur Road","name":"Uttarakhand Jal Sansthan, Executive Engineer North","address":"32-Rajpur Road Dehradun","phones":[{"n":"0135-2746137","label":"Office"}],"hours":"","web":"https://ujs.uk.gov.in/contact-us/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Uttarakhand Jal Sansthan, Contact Us","url":"https://ujs.uk.gov.in/contact-us/"}},
  {"id":"ddn-ujs-pithuwala","cat":"water","area":"Pithuwala","name":"Uttarakhand Jal Sansthan, Executive Engineer Pithuwala","address":"Simla Bypass Road Pithuwala Dehradun","phones":[{"n":"0135-2640888","label":"Office"}],"hours":"","web":"https://ujs.uk.gov.in/contact-us/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Uttarakhand Jal Sansthan, Contact Us","url":"https://ujs.uk.gov.in/contact-us/"}},
  {"id":"ddn-ujs-rural","cat":"water","area":"Prakash Vihar","name":"Uttarakhand Jal Sansthan, Maintenance Division Rural","address":"Prakash Vihar Dehradun","phones":[{"n":"0135-2532509","label":"Office"}],"hours":"","web":"https://ujs.uk.gov.in/contact-us/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Uttarakhand Jal Sansthan, Contact Us","url":"https://ujs.uk.gov.in/contact-us/"}},
  {"id":"ddn-ujs-mussoorie","cat":"water","area":"Mussoorie","name":"Uttarakhand Jal Sansthan, Executive Engineer Mussoorie","address":"Mussoorie","phones":[{"n":"0135-2632055","label":"Office"}],"hours":"","web":"https://ujs.uk.gov.in/contact-us/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Uttarakhand Jal Sansthan, Contact Us","url":"https://ujs.uk.gov.in/contact-us/"}},
  {"id":"ddn-upcl","cat":"electricity","name":"Uttarakhand Power Corporation Limited","address":"Kanwali road, Balliwala Chowk Dehradun-248001","phones":[{"n":"1912","label":"Help line, toll free"},{"n":"0135-2763672","label":"Office"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity; 1912 from the UPCL site (Official website)","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-patel","cat":"electricity","area":"Patel Road","name":"UPCL Sub Division Patel Road","address":"","phones":[{"n":"0135-2716143","label":"Sub-division landline"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-parade","cat":"electricity","area":"Parade Ground","name":"UPCL Sub Division Parade Ground","address":"","phones":[{"n":"0135-2716145","label":"Sub-station landline"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-bindal","cat":"electricity","area":"Bindal","name":"UPCL Sub Division Bindal","address":"","phones":[{"n":"0135-2716105","label":"Bindal sub-station"},{"n":"0135-2530137","label":"Govindgarh sub-station"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-araghar","cat":"electricity","area":"Araghar","name":"UPCL Sub Division Araghar","address":"","phones":[{"n":"0135-2673620","label":"Sub-division"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-mussoorie","cat":"electricity","area":"Mussoorie","name":"UPCL Sub Division Mussoorie","address":"","phones":[{"n":"0135-2632024","label":"Kunjbhawan sub-station"},{"n":"0135-2632859","label":"Kyarkuli sub-station"},{"n":"0135-2632017","label":"Landour sub-station"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-anarwala","cat":"electricity","area":"Anarwala","name":"UPCL Sub Division Anarwala","address":"","phones":[{"n":"0135-2735538","label":"Anarwala sub-station"},{"n":"0135-2734211","label":"Dakpatti sub-station"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-sahastradhara","cat":"electricity","area":"Sahastradhara","name":"UPCL Sub Division Sahastradhara","address":"","phones":[{"n":"0135-2787262","label":"Sub-station"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}},
  {"id":"ddn-upcl-rajpur","cat":"electricity","area":"Rajpur Road","name":"UPCL Sub Division Rajpur Road","address":"","phones":[{"n":"0135-2741327","label":"Hathibarkala sub-station"}],"hours":"","web":"https://www.upcl.org","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Dehradun, Electricity","url":"https://dehradun.nic.in/public-utility-category/electricity/"}}
 ],
 "submitted":[]},
"delhi":{"name":"Delhi","centre":[28.6139,77.2090],
 "services":[
  {"id":"del-aiims","cat":"hospital","name":"All India Institute of Medical Sciences, New Delhi","address":"Ansari Nagar, New Delhi - 110029","phones":[{"n":"+91-11-26588500","label":"Board"},{"n":"26588700","label":"Board"}],"hours":"","web":"https://www.aiims.edu/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"AIIMS New Delhi home page","url":"https://www.aiims.edu/"}},
  {"id":"del-sjh","cat":"hospital","name":"Vardhman Mahavir Medical College & Safdarjung Hospital","address":"NH 48, near AIIMS Hospital, Ansari Nagar West, New Delhi, Delhi 110029","phones":[{"n":"+91- 011 2616 5060","label":"Hospital"}],"hours":"","web":"https://vmmc-sjh.mohfw.gov.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"VMMC & Safdarjung Hospital home page","url":"https://vmmc-sjh.mohfw.gov.in/"}},
  {"id":"del-mcd","cat":"municipal","name":"Municipal Corporation of Delhi","address":"Dr. S.P.M. Civic Centre, Minto Rd, SKD Basti, Press Enclave, Ajmeri Gate, New Delhi, Delhi, 110002","phones":[{"n":"155305","label":"Call Center"}],"hours":"","web":"https://mcdonline.nic.in/portal","label":"officially_reported","checked":"2026-12-19","note":"LIVABLE has not yet collected the New Delhi Municipal Council or the Delhi Cantonment Board.",
   "src":{"name":"MCD, Contact Us","url":"https://mcdonline.nic.in/portal/contactUs"}},
  {"id":"del-djb","cat":"water","name":"Delhi Jal Board","address":"Varunalaya Ph-II, Jhandewalan, Karol Bagh, New Delhi-110005","phones":[{"n":"1916","label":"Water, tanker, water logging, sewer complaints"},{"n":"1800117118","label":"Toll free"},{"n":"8383068300","label":"WhatsApp and Control Command Centre"}],"hours":"","web":"https://delhijalboard.delhi.gov.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Delhi Jal Board, Contact Us","url":"https://delhijalboard.delhi.gov.in/jalboard/contact-us"}},
  {"id":"del-brpl","cat":"electricity","name":"BSES Rajdhani Power Limited","address":"","phones":[{"n":"19123","label":"24x7, toll free"}],"hours":"24x7 (helpline)","web":"https://www.bsesdelhi.com/web/brpl/contact-customer-care","label":"officially_reported","checked":"2026-12-19","note":"One of three licensed distributors in Delhi. Your electricity bill names the one that supplies you.",
   "src":{"name":"BSES Rajdhani, Contact Customer Care","url":"https://www.bsesdelhi.com/web/brpl/contact-customer-care"}},
  {"id":"del-bypl","cat":"electricity","name":"BSES Yamuna Power Limited","address":"","phones":[{"n":"19122","label":"24x7, toll free"}],"hours":"24x7 (helpline)","web":"https://www.bsesdelhi.com/web/bypl/contact-customer-care","label":"officially_reported","checked":"2026-12-19","note":"One of three licensed distributors in Delhi. Your electricity bill names the one that supplies you.",
   "src":{"name":"BSES Yamuna, Contact Customer Care","url":"https://www.bsesdelhi.com/web/bypl/contact-customer-care"}},
  {"id":"del-tpddl","cat":"electricity","name":"Tata Power-DDL","address":"","phones":[{"n":"19124","label":"Toll free"},{"n":"1800-208-9124","label":"Toll free"}],"hours":"","web":"https://www.tatapower-ddl.com/","label":"officially_reported","checked":"2026-12-19","note":"One of three licensed distributors in Delhi. Your electricity bill names the one that supplies you.",
   "src":{"name":"Tata Power-DDL home page","url":"https://www.tatapower-ddl.com/"}}
 ],
 "submitted":[]},
"mumbai":{"name":"Mumbai","centre":[19.0760,72.8777],
 "services":[
  {"id":"mum-helplines","cat":"emergency","name":"Mumbai City district helplines","address":"","phones":[{"n":"101","label":"Fire Services"},{"n":"1077","label":"District Control Room"},{"n":"1098","label":"Child Helpline"},{"n":"1091","label":"Women Helpline"},{"n":"1090","label":"Crime Stopper"},{"n":"155300","label":"Citizen’s Call Center"}],"hours":"","web":"https://mumbaicity.gov.in/en/helpline/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Mumbai City District, Helpline Numbers","url":"https://mumbaicity.gov.in/en/helpline/"}},
  {"id":"mum-kem","cat":"hospital","name":"K E M Hospital","address":"Acharya Donde Marg, Parel, Mumbai, Maharashtra 400012","phones":[{"n":"24107000","tel":"+912224107000","label":"Hospital"}],"hours":"","web":"http://www.kem.edu","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Mumbai City District, Hospitals","url":"https://mumbaicity.gov.in/en/public-utility-category/hospitals/"}},
  {"id":"mum-jj","cat":"hospital","name":"J J Hospital","address":"J J Marg, Nagpada-Mumbai Central, Off Jijabhoy Road, Mumbai, Maharashtra 400008","phones":[{"n":"23735555","tel":"+912223735555","label":"Hospital"}],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Mumbai City District, Hospitals","url":"https://mumbaicity.gov.in/en/public-utility-category/hospitals/"}},
  {"id":"mum-gt","cat":"hospital","name":"G. T. Hospital","address":"Near Police Commissioners Office, Lokmanya Tilak Marg, Fort, G. P. O, Mumbai, Maharashtra 400001","phones":[{"n":"22621465","tel":"+912222621465","label":"Hospital"}],"hours":"","web":"http://gthospital.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Mumbai City District, Hospitals","url":"https://mumbaicity.gov.in/en/public-utility-category/hospitals/"}},
  {"id":"mum-stgeorge","cat":"hospital","name":"St George Hospital","address":"Near Chhatrapati Shivaji Maharaj Terminus, Fort, Mumbai, Maharashtra 400001","phones":[{"n":"22620242","tel":"+912222620242","label":"Hospital"}],"hours":"","web":"http://stgeorgeshospital.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"Mumbai City District, Hospitals","url":"https://mumbaicity.gov.in/en/public-utility-category/hospitals/"}},
  {"id":"mum-bmc","cat":"municipal","name":"Municipal Corporation of Greater Mumbai (BMC)","address":"Head Quarter, Mumbai C.S.T. 400001","phones":[{"n":"1916","label":"Disaster Management helpline"},{"n":"+91 22 22694725","label":"Disaster Management office"}],"hours":"","web":"https://www.mcgm.gov.in","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"MCGM Disaster Management (address from Mumbai City District, Municipal Corporation)","url":"https://dm.mcgm.gov.in/"}},
  {"id":"mum-sewer","cat":"water","name":"BMC Sewerage Operations helpline","address":"","phones":[{"n":"9324500600","label":"Sewerage Operations Helpline"}],"hours":"","web":"https://www.mcgm.gov.in","label":"officially_reported","checked":"2026-12-19","note":"Shown in the notice strip on the BMC website.",
   "src":{"name":"MCGM website notice strip","url":"https://www.mcgm.gov.in/irj/portal/anonymous/qlcontactus"}},
  {"id":"mum-best","cat":"electricity","name":"BEST (electricity)","address":"1 st Floor, BEST Bhavan, BEST Marg Colaba, Mumbai – 400 001","phones":[{"n":"22873962","tel":"+912222873962","label":"Office"}],"hours":"","web":"http://www.bestundertaking.com","label":"officially_reported","checked":"2026-12-19","note":"The district page also lists Tata Power; LIVABLE has not collected its contact yet.",
   "src":{"name":"Mumbai City District, Electricity","url":"https://mumbaicity.gov.in/en/public-utility-category/electricity/"}}
 ],
 "submitted":[]},
"bengaluru":{"name":"Bengaluru","centre":[12.9716,77.5946],
 "services":[
  {"id":"blr-helplines","cat":"emergency","name":"District helplines","address":"","phones":[{"n":"100","label":"Police"},{"n":"103","label":"Hoysala"},{"n":"101","label":"Fire"},{"n":"102","label":"Ambulance"},{"n":"1091","label":"Women Helpline"},{"n":"1098","label":"Child Helpline"}],"hours":"","web":"https://bengaluruurban.nic.in/en/helpline/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bengaluru Urban, Helpline page","url":"https://bengaluruurban.nic.in/en/helpline/"}},
  {"id":"blr-victoria","cat":"hospital","name":"Victoria Hospital","address":"Near City Market, Fort Road, Halsurpete, Nagarathpete, Bengaluru, Karnataka 560002","phones":[{"n":"080-26701150","label":"Hospital"}],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bengaluru Urban, Hospitals (page 2)","url":"https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/"}},
  {"id":"blr-bowring","cat":"hospital","name":"Bowring Hospital","address":"Lady Curzon Road, Shivaji Nagar, Tasker Town, Bengaluru, Karnataka 560001","phones":[{"n":"080-25591362","label":"Hospital"}],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"Listed by the district as Public.",
   "src":{"name":"District Bengaluru Urban, Hospitals","url":"https://bengaluruurban.nic.in/en/public-utility-category/hospitals/"}},
  {"id":"blr-vanivilas","cat":"hospital","name":"Vanivilas Women and Children Hospital","address":"Krishnarajendra Road, Bangalore","phones":[{"n":"080-26705206","label":"Hospital"}],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bengaluru Urban, Hospitals (page 2)","url":"https://bengaluruurban.nic.in/en/public-utility-category/hospitals/page/2/"}},
  {"id":"blr-kc","cat":"hospital","name":"K.C. General Hospital","address":"#89, 5th Cross Road, Behind Police Station, Malleswaram, Bengaluru, Karnataka 560003","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Bengaluru Urban, Hospitals","url":"https://bengaluruurban.nic.in/en/public-utility-category/hospitals/"}},
  {"id":"blr-bwssb","cat":"water","name":"Bengaluru Water Supply and Sewerage Board","address":"","phones":[{"n":"1916","label":"Call center"},{"n":"14420","label":"Safa Mitra"}],"hours":"","web":"https://bwssb.karnataka.gov.in/en","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"BWSSB home page","url":"https://bwssb.karnataka.gov.in/en"}},
  {"id":"blr-bescom","cat":"electricity","name":"BESCOM","address":"","phones":[{"n":"1912","label":"24x7 Helpline"},{"n":"9449844640","label":"WhatsApp"}],"hours":"24x7 (helpline)","web":"https://bescom.karnataka.gov.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"BESCOM, Contact Us","url":"https://bescom.karnataka.gov.in/new-page/Contact%20Us/en"}}
 ],
 "submitted":[]},
"lucknow":{"name":"Lucknow","centre":[26.8467,80.9462],
 "services":[
  {"id":"lko-civil","cat":"hospital","name":"Civil Hospital","address":"Civil Hospital Hazratganj Lucknow","phones":[],"hours":"","web":"http://drspmcivilhospital.in/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Lucknow, Public utilities: Hospitals","url":"https://lucknow.nic.in/public-utility-category/hospitals/"}},
  {"id":"lko-kgmu","cat":"hospital","name":"KGMU Lucknow","address":"KGMU Chowk Lucknow","phones":[],"hours":"","web":"http://www.kgmu.org/","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Lucknow, Public utilities: Hospitals","url":"https://lucknow.nic.in/public-utility-category/hospitals/"}},
  {"id":"lko-rml","cat":"hospital","name":"R.M.L Lucknow","address":"Hazrat ganj Lucknow","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Lucknow, Public utilities: Hospitals","url":"https://lucknow.nic.in/public-utility-category/hospitals/"}},
  {"id":"lko-sgpgi","cat":"hospital","name":"SGPGI Lucknow","address":"SGPGI Raebareilly road Lucknow","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"",
   "src":{"name":"District Lucknow, Public utilities: Hospitals","url":"https://lucknow.nic.in/public-utility-category/hospitals/"}},
  {"id":"lko-police","cat":"police","name":"Lucknow Police Commissionerate","address":"","phones":[],"hours":"","web":"","label":"officially_reported","checked":"2026-12-19","note":"The district page lists an official number for each senior police post (Police Commissioner, and DCPs for each zone, women crime and traffic). LIVABLE links to that page instead of copying them. For an emergency, call 112.",
   "src":{"name":"District Lucknow, Police","url":"https://lucknow.nic.in/police/"}},
  {"id":"lko-lmc","cat":"municipal","name":"Lucknow Nagar Nigam (Municipal Corporation): control room","address":"Lucknow Nagar Nigam, Trilokinath Road, Lalbagh, Lucknow-226001, Uttar Pradesh","phones":[{"n":"1533","label":"Control room, toll free"},{"n":"9219902911","label":"Control room, WhatsApp and calls (also 9219902912 to 9219902914)"}],"hours":"","web":"https://lmc.up.nic.in/","label":"officially_reported","checked":"2026-12-19","note":"The same page gives the e-mail nnlko[AT]nic[DOT]in. The corporation also handles garbage and sanitation complaints.",
   "src":{"name":"Lucknow Nagar Nigam, Contact Us","url":"https://lmc.up.nic.in/helpline.aspx"}},
  {"id":"lko-power","cat":"electricity","name":"Madhyanchal Vidyut Vitran Nigam Ltd.","address":"Ashok maarg Lucknow","phones":[],"hours":"","web":"http://uppcl.org","label":"officially_reported","checked":"2026-12-19","note":"The district page gives no phone number for the power company.",
   "src":{"name":"District Lucknow, Public utilities: Electricity","url":"https://lucknow.nic.in/public-utility-category/electricity/"}}
 ],
 "submitted":[]}
}
};
