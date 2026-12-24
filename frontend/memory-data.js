/* Know your city: hand-researched timelines. Rules (tested by backend/tests/test_memory_data.py):
   - Everything after "window.LIVABLE_MEMORY=" up to the final ";" must be valid JSON.
   - Every entry has an event date (when it happened, as precisely as the source says, "when" is the
     wording shown) and a separate report date (when the source published it). Never merge them.
   - Every entry cites at least one source with a working URL, its publication date and the date
     LIVABLE checked it. Copy numbers exactly as the source prints them. Never estimate or fill gaps.
   - "label" is one of LIVABLE's seven verification labels. One newspaper report alone is "unconfirmed".
   - Say who said it. Allegations are always attributed, never put in LIVABLE's own words.
   - Private people are never named (owners of demolished houses, for example). Public bodies,
     tribunals and petitioners in public-interest cases may be.
   - Questions are drafts a resident could send under the RTI Act. They are not claims. */
'use strict';
window.LIVABLE_MEMORY={
"checked":"2026-12-17",
"timelines":[
{
 "id":"bhopal-upper-lake",
 "city":"bhopal",
 "title":"Upper Lake (Bhoj Wetland)",
 "lede":"Bhopal's Upper Lake, Bada Talab, is part of the Bhoj Wetland, a wetland of international importance. Most of what is public about it today is a long case before the National Green Tribunal over buildings inside the lake's protected edge and sewage reaching its water. This page puts the dated record in one place, says what is still unresolved, and gives questions anyone can ask the offices responsible.",
 "scope":"Built from the sources listed under each entry, read on 17 December 2026. LIVABLE found no report on the encroachment case dated after 29 September 2026; that does not mean nothing has happened since.",
 "entries":[
  {"id":"ramsar","when":"19 August 2002","event_date":"2002-08-19","report_date":"2002-08-19",
   "title":"Bhoj Wetland is listed as a wetland of international importance",
   "body":"The Ramsar Convention lists the Bhoj Wetland as site no. 1206, 3,201 hectares, describing it as two joined human-made reservoirs: the Upper Lake, made in the 11th century by an earthen dam across the Kolans river, and the Lower Lake.",
   "label":"officially_reported",
   "sources":[{"name":"Ramsar Sites Information Service, site 1206","url":"https://rsis.ramsar.org/ris/1206","published":"2002-08-19","checked":"2026-12-17"}]},
  {"id":"buffer-2022","when":"March 2022","event_date":"2022-03","report_date":"2026-02-27",
   "title":"State notification sets the wetland buffer: 50 metres in towns, 250 metres in villages",
   "body":"Officials told the Free Press Journal that a March 2022 notification by Madhya Pradesh's Housing and Environment Department set buffer norms of 50 metres in urban areas and 250 metres in rural areas, and that buildings raised before it cannot be summarily demolished. A petitioner later said the corporation treats everything built before 16 March 2022 as legal. LIVABLE has not seen the notification itself.",
   "label":"unconfirmed",
   "sources":[
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-news-demarcation-flip-flop-as-pre-2022-constructions-likely-spared-in-bhoj-wetland-drive","published":"2026-02-27","checked":"2026-12-17"},
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/ngt-pulls-up-bmc-over-bhoj-wetland-encroachments-imposes-20000-cost-orders-for-non-compliance","published":"2026-07-10","checked":"2026-12-17"}]},
  {"id":"ngt-121-crore","when":"September 2023 (order date not given in the report)","event_date":"2023-09","report_date":"2023-09-07",
   "title":"₹121 crore penalty on the corporation, for three old-city ponds, not the Upper Lake",
   "body":"The National Green Tribunal ordered the Bhopal Municipal Corporation to pay ₹121 crore in environmental compensation, plus ₹1.21 crore a month until it stops untreated sewage and waste reaching the water. The case, filed by M Y Chaudhary, was about Nawab Siddique Hasan Khan Talab, Motia Talab and Munshi Hussain Khan Talab, not the Upper Lake. This is often described as an Upper Lake fine, including in an earlier LIVABLE prototype. Four days later a corporation committee member said the corporation had appealed to the Supreme Court.",
   "label":"unconfirmed",
   "sources":[
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/waste-mismanagement-ngt-levies-rs-121-crore-environmental-compensation-on-bmc","published":"2023-09-07","checked":"2026-12-17"},
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-municipal-corporation-meets-to-discuss-rs-1235-crore-fines-imposed-by-ngt-moves-to-sc","published":"2023-09-11","checked":"2026-12-17"}]},
  {"id":"water-class","when":"As of March 2024","event_date":"2024-03","report_date":"2024-03-11",
   "title":"Upper Lake is one of three city water bodies still used for drinking water after treatment",
   "body":"The Free Press Journal reported that of 12 lakes and ponds within corporation limits, only the Upper Lake, Kerwa Dam and Kaliasot Dam give water that is potable after treatment. Environmentalist S C Pandey told the paper the Upper Lake has category C water. LIVABLE has not found the pollution board's own classification.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-nine-out-of-12-lakes-turn-sewage-ponds","published":"2024-03-11","checked":"2026-12-17"}]},
  {"id":"demarcation-oct-2025","when":"8 October 2025","event_date":"2025-10-08","report_date":"2025-10-08",
   "title":"Demarcation of the lake edge resumes on the tribunal's direction",
   "body":"A 30-member team from the district administration, corporation, Town and Country Planning and Forest departments began marking points in the Khanugaon area, to run to Bhainsakhedi. The tribunal had asked for a final report by 30 October.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-news-demarcation-of-encroachments-at-bhoj-wetland-resumed-on-courts-orders","published":"2025-10-08","checked":"2026-12-17"}]},
  {"id":"ngt-nov-2025","when":"12 November 2025","event_date":"2025-11-12","report_date":"2025-11-12",
   "title":"Tribunal orders illegal buildings removed within a month, and an ecological study",
   "body":"In a case filed by environmentalist Rashid Noor Khan, the tribunal's Central Zone Bench directed the corporation and the Collector to remove illegal constructions within a month, and the corporation to study the wetland's ecology with the State Wetland Authority and Forest Department, including a winter bird census. The corporation said 38 violators had been identified and served notices. The bench noted the matter had been before it since 2020.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-news-national-green-tribunal-pulls-up-bmc-over-bhoj-wetland-encroachments","published":"2025-11-12","checked":"2026-12-17"}]},
  {"id":"drive-feb-2026","when":"25 February 2026","event_date":"2026-02-25","report_date":"2026-02-27",
   "title":"A district task force starts marking the 50-metre zone and removing buildings",
   "body":"The task force began demarcating permanent structures within 50 metres of the lake's Full Tank Level. Officials said about 90% of the structures found in the first two days were built before the March 2022 notification.",
   "label":"unconfirmed",
   "sources":[
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-news-demarcation-flip-flop-as-pre-2022-constructions-likely-spared-in-bhoj-wetland-drive","published":"2026-02-27","checked":"2026-12-17"},
    {"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/ngt-pulls-up-bmc-over-bhoj-wetland-encroachments-imposes-20000-cost-orders-for-non-compliance","published":"2026-07-10","checked":"2026-12-17"}]},
  {"id":"catchment","when":"1995 to 2025 (published March 2026)","event_date":"1995/2025","report_date":"2026-03-29",
   "title":"District data: the lake's area fell from 39.8 to 28 square kilometres in 30 years",
   "body":"The Free Press Journal reported district administration data, based on Google Earth imagery, showing 494.11 acres of catchment lost and the lake's area falling from 39.8 sq km in 1995 to 28 sq km in 2025. This is an estimate from satellite pictures, not a ground survey, and LIVABLE has not seen the data or how it was measured.",
   "label":"unconfirmed","estimate":true,
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhopal-news-upper-lake-catchment-shrinks-by-nearly-500-acres-in-30-years","published":"2026-03-29","checked":"2026-12-17"}]},
  {"id":"ngt-apr-2026","when":"Late April 2026 (hearing date not given)","event_date":"2026-04","report_date":"2026-04-30",
   "title":"Tribunal gives the corporation three weeks for an action taken report",
   "body":"The bench said that despite hearings since November the corporation had not filed reports on identifying encroachments, demarcating the boundary or the ecological assessment. The corporation said encroachment removal is a continuous process.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/ngt-pulls-up-bmc-over-inaction-on-bhoj-wetland-encroachments-seeks-report-in-three-weeks","published":"2026-04-30","checked":"2026-12-17"}]},
  {"id":"drive-jul-2026","when":"4 July 2026","event_date":"2026-07-04","report_date":"2026-07-05",
   "title":"Demolitions resume after 65 days: 58 of 347 identified structures removed so far",
   "body":"The corporation demolished seven structures in Gaura, Bishankhedi and Sewania Gond. Officials said 347 permanent encroachments were identified in the survey and 58 had been removed in 130 days. Some buildings near the markers were left standing; officials said High Court stay orders protect them and the corporation has asked for the stays to be lifted.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/bhoj-wetland-eviction-drive-resumes-after-65-day-pause","published":"2026-07-05","checked":"2026-12-17"}]},
  {"id":"ngt-cost-jul-2026","when":"9 July 2026","event_date":"2026-07-09","report_date":"2026-07-10",
   "title":"₹20,000 cost on the corporation for not filing its report",
   "body":"According to the petitioner's counsel, the tribunal imposed a ₹20,000 cost on the corporation after five directions to file an action taken report went unanswered. The detailed order was awaited at the time of the report.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/ngt-pulls-up-bmc-over-bhoj-wetland-encroachments-imposes-20000-cost-orders-for-non-compliance","published":"2026-07-10","checked":"2026-12-17"}]},
  {"id":"ngt-117","when":"Late July 2026 (hearing date not given)","event_date":"2026-07","report_date":"2026-07-31",
   "title":"The state reports a different count: 117 encroachments in seven villages",
   "body":"The state government told the tribunal that surveys in seven villages found 117 encroachments within the 50-metre zone (68 on government land, 49 on private land), of which 45 had been removed and 72 remained. The tribunal made sub-divisional magistrates and tehsildars personally responsible for clearing them within three weeks. This count is not the same as the 347 reported earlier in July; LIVABLE could not find which area each count covers.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/sdms-tehsildars-to-face-action-if-bhopal-bhoj-wetland-encroachments-not-cleared-in-3-weeks","published":"2026-07-31","checked":"2026-12-17"}]},
  {"id":"ngt-aug-2026","when":"31 August 2026","event_date":"2026-08-31","report_date":"2026-09-01",
   "title":"After six surveys, a seventh demarcation is expected",
   "body":"The tribunal took up the encroachments again. The petitioner said a new committee is likely to coordinate demarcation and protection, but the written order was awaited. Despite six earlier surveys in nearly 30 years, there is no final, undisputed boundary for the lake.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/six-surveys-still-no-final-boundary-bhopals-bhoj-wetland-set-for-fresh-demarcation","published":"2026-09-01","checked":"2026-12-17"}]},
  {"id":"ngt-sewage-sep-2026","when":"28 September 2026","event_date":"2026-09-28","report_date":"2026-09-29",
   "title":"Tribunal orders every sewage outfall into the lakes mapped and measured",
   "body":"The tribunal directed the corporation to map all sewage outfalls and drains entering the Upper Lake, Lower Lake, Kolar and other water bodies with GPS coordinates and flow measurements, to measure untreated sewage in dry weather and monsoon, to test water above and below major outfalls (BOD, COD, faecal coliform and others), and to intercept those drains before they reach the lakes.",
   "label":"unconfirmed",
   "sources":[{"name":"Free Press Journal","url":"https://www.freepressjournal.in/bhopal/ngt-orders-mapping-of-sewage-outfalls-entering-bhopal-lakes-seeks-untreated-discharge-data","published":"2026-09-29","checked":"2026-12-17"}]}
 ],
 "open":[
  {"title":"Where exactly the lake ends","body":"Six surveys and no final boundary, as of 1 September 2026. A seventh was expected.","label":"no_public_update_found","refs":["ngt-aug-2026"]},
  {"title":"How many buildings are inside the 50-metre zone","body":"Two official counts were reported in July 2026, 347 and 117, and they have not been reconciled in anything LIVABLE found.","label":"unconfirmed","refs":["drive-jul-2026","ngt-117"]},
  {"title":"Whether the sewage outfall map exists","body":"Ordered on 28 September 2026. LIVABLE found no report that it has been made or filed.","label":"no_public_update_found","refs":["ngt-sewage-sep-2026"]},
  {"title":"What happened to the ₹121 crore penalty","body":"The corporation said in September 2023 that it had appealed to the Supreme Court. LIVABLE found no report of the outcome.","label":"no_public_update_found","refs":["ngt-121-crore"]}
 ],
 "questions":[
  {"to":"Public Information Officer, Bhopal Municipal Corporation","ask":"Copies of every action taken report the corporation filed before the National Green Tribunal, Central Zone Bench, in the Bhoj Wetland encroachment case brought by Rashid Noor Khan, from November 2025 to date, with the date each was filed.","refs":["ngt-apr-2026","ngt-cost-jul-2026"]},
  {"to":"Public Information Officer, Office of the Collector, Bhopal","ask":"The list of structures the district task force identified within 50 metres of the Upper Lake's Full Tank Level from 25 February 2026, with the status of each (removed, notice issued, under a court stay, or no action), and an explanation of how this list relates to the 117 encroachments reported to the tribunal in July 2026.","refs":["drive-feb-2026","drive-jul-2026","ngt-117"],"care":"The answer may name private owners. LIVABLE will not publish their names."},
  {"to":"Public Information Officer, Bhopal Municipal Corporation","ask":"The map of sewage outfalls and drains entering the Upper Lake, with GPS coordinates and flow measurements, and the upstream and downstream water test results, prepared under the tribunal's order of 28 September 2026. If not yet prepared, the date it is expected.","refs":["ngt-sewage-sep-2026"]},
  {"to":"Public Information Officer, Madhya Pradesh Pollution Control Board","ask":"Water quality test results for the Upper Lake for each month from January 2024 to date (at least dissolved oxygen, BOD, COD and faecal coliform), the sampling points, and the water quality class the board assigns to the lake.","refs":["water-class"]},
  {"to":"Public Information Officer, Housing and Environment Department, Government of Madhya Pradesh","ask":"A copy of the March 2022 notification setting buffer zones for the Bhoj Wetland, and of any later notification or order changing them.","refs":["buffer-2022"]},
  {"to":"Public Information Officer, Bhopal Municipal Corporation","ask":"The amount the corporation has deposited with the Madhya Pradesh Pollution Control Board under the tribunal's September 2023 order on Nawab Siddique Hasan Khan Talab, Motia Talab and Munshi Hussain Khan Talab, and the case number and current status of its appeal to the Supreme Court.","refs":["ngt-121-crore"]}
 ],
 "how_to_ask":"Under Section 6 of the Right to Information Act, 2005 you send a request, in writing or electronically, in English, Hindi or the official language of the area, to the Public Information Officer of the office that holds the record, with the prescribed fee. Under Section 7 the officer must reply within 30 days. Madhya Pradesh's own online RTI facility covered only four departments when it opened in October 2021; LIVABLE has not checked which offices it covers now, so a written application to each office is the safe route.",
 "how_to_ask_sources":[
  {"name":"Right to Information Act, 2005 (text published by the Bureau of Indian Standards)","url":"https://www.bis.gov.in/PDF/pdf/rti/RTI2005.pdf","published":"2005-06-15","checked":"2026-12-17"},
  {"name":"Free Press Journal (IANS)","url":"https://www.freepressjournal.in/bhopal/madhya-pradesh-people-raise-questions-about-mp-governments-online-rti-portals-efficiency","published":"2021-10-27","checked":"2026-12-17"}]
}
]
};
