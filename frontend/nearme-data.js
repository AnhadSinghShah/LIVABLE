/* Around (Near Me until December 2026): government and public services, collected by hand. Rules (tested by backend/tests/test_nearme_data.py):
   - Each city's contacts are in nearme-data/<city>.js; a page loads only its own city. Below: what every city shares.
   - Everything after "window.LIVABLE_NEARME=" up to the final ";", and inside each city's "Object.assign(…);", must be valid JSON.
   - Government and public services only. No paid placement, no sponsored ranking, no private businesses.
     Order inside a category is the order of the source, never a ranking.
   - Every service cites the official page it came from ("src") and the date LIVABLE read it ("checked").
     Only government, municipal, utility or public-hospital websites count as sources. Never a directory site.
   - Copy names, addresses and numbers exactly as the source prints them. Never complete, guess or "fix" a number.
     If the source prints none, leave "phones" empty: the page then says "No verified contact found".
     (Mumbai City's district page prints landlines without the 022 code; "tel" adds it only for the call link.)
   - "label" is one of LIVABLE's seven verification labels. Copied from an official page is "officially_reported";
     "verified" would need a second, independent check (calling the number) that has not been done.
   - "groups" are the four categories the page shows; each lists the "cats" it holds. Every cat must be in one group.
   - "covers" (optional): the area the source itself says a contact serves. Left out when the source does not say;
     the page then prints "Not stated by the source page". Never worked out from an address.
   - "recheck_days": after this many days since "checked", the page marks a contact "due for a re-check".
   - "calls" (optional, per city): LIVABLE's own phone calls, one row per number, written as it is dialled:
       "calls":{"155304":{"called":"2027-01-05","answered":true,"called_note":"Gave a complaint number."}}
     Add a row only after really calling. The page then says "Last called by LIVABLE", marks the number due after "recheck_days", and
     moves it below fresher numbers when it is due or nobody answered. Without a row, nothing is said about calls.
     A contact may carry the label "verified" only when every number it shows has a row here with "answered":true.
   - Which problem leads to which category lives in nearme-needs.js, not here.
   - Who handles a problem in Bhopal, and the text of each answer, live in bhopal/services.json, not here.
   - "next" (optional, per city): where to go when nobody answers, with hours and time limits only as its own page prints them.
   - "wards" (optional, per city): [ward number, zone number, name, spellings]. Bhopal's ward-to-zone list is a newspaper's report of the
     council's 2022 decision, not a BMC page, so the page says "Likely zone 7", never "Yes". Ward names: map-data.js (DataMeet, CC BY-SA 2.5 IN).
     Which wards a colony or PIN code falls in: nearme-areas.js.
   - Citizen submissions go in "submitted", labelled "citizen_submitted", never mixed with official entries.
   - "centre" is a rough city centre used only to suggest the nearest city when someone taps "Use my location".
     It is not a claim about any service. */
'use strict';
window.LIVABLE_NEARME={"recheck_days":90,
"checked":"2026-12-19",
"groups":[
 {"id":"emergency","name":"Emergency","cats":["emergency","police"]},
 {"id":"health","name":"Healthcare","cats":["hospital"]},
 {"id":"municipal","name":"Municipal","cats":["municipal","garbage"]},
 {"id":"utilities","name":"Utilities","cats":["water","electricity"]}
],
"cats":[
 {"id":"emergency","name":"Emergency helplines"},
 {"id":"hospital","name":"Healthcare"},
 {"id":"police","name":"Police"},
 {"id":"municipal","name":"Municipal corporation"},
 {"id":"water","name":"Water and sewage"},
 {"id":"electricity","name":"Electricity"},
 {"id":"garbage","name":"Garbage and sanitation"}
],
"national":[
 {"id":"erss-112","covers":"All 36 States and Union Territories","cat":"emergency","name":"112: single emergency number (police, fire, ambulance and more)","address":"","phones":[{"n":"112","label":"Emergency, all States and UTs"}],"hours":"","web":"https://112.gov.in/","label":"officially_reported","checked":"2026-12-19",
  "note":"The Emergency Response Support System says 112 is operational in all 36 States and UTs and that older numbers such as 100, 101, 108 and 181 are being folded into it.",
  "src":{"name":"112.gov.in, Ministry of Home Affairs ERSS","url":"https://112.gov.in/"}}
],
"cities":{
 "bhopal":{"name":"Bhopal"},
 "dehradun":{"name":"Dehradun"},
 "delhi":{"name":"Delhi"},
 "mumbai":{"name":"Mumbai"},
 "bengaluru":{"name":"Bengaluru"},
 "lucknow":{"name":"Lucknow"}
}};
