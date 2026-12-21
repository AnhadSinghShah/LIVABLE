/* Positions of Bhopal places that no ward is named after, and of public services, for the city map.
   © OpenStreetMap contributors, Open Database Licence 1.0 (https://www.openstreetmap.org/copyright); this file is
   offered under the same licence. "osm" is the object copied, looked up through Nominatim on the date in "checked".
   Copy positions only from the object named. An area's position is its centre, not where a story happened.
   "words" are spellings in headlines, English and Hindi. A service's "name" must match nearme-data.js exactly.
   Checked by backend/tests/test_map.py. */
'use strict';
globalThis.LIVABLE_MAP_PLACES=
{"checked":"2026-12-22",
"places":[
{"id": "mp-nagar", "name": "MP Nagar", "lat": 23.2384, "lon": 77.4331, "osm": "way/488540428", "words": ["mp nagar", "m.p. nagar", "maharana pratap nagar", "एमपी नगर", "एम.पी. नगर", "महाराणा प्रताप नगर"]},
{"id": "tt-nagar", "name": "TT Nagar", "lat": 23.2287, "lon": 77.4003, "osm": "node/3682260832", "words": ["tt nagar", "t t nagar", "t.t. nagar", "टीटी नगर"]},
{"id": "new-market", "name": "New Market", "lat": 23.2352, "lon": 77.4003, "osm": "node/3682260830", "words": ["new market", "न्यू मार्केट"]},
{"id": "chandanpura", "name": "Chandanpura", "lat": 23.188, "lon": 77.4003, "osm": "relation/16645904", "words": ["chandanpura", "चंदनपुरा"]},
{"id": "nehru-nagar", "name": "Nehru Nagar", "lat": 23.2062, "lon": 77.3909, "osm": "way/488527840", "words": ["nehru nagar", "नेहरू नगर"]},
{"id": "piplani", "name": "Piplani", "lat": 23.239, "lon": 77.4692, "osm": "node/3682229507", "words": ["piplani", "पिपलानी"]},
{"id": "anand-nagar", "name": "Anand Nagar", "lat": 23.2512, "lon": 77.4855, "osm": "way/513227278", "words": ["anand nagar", "आनंद नगर"]},
{"id": "panchsheel-nagar", "name": "Panchsheel Nagar", "lat": 23.2212, "lon": 77.4111, "osm": "way/488518269", "words": ["panchsheel nagar", "पंचशील नगर"]},
{"id": "teela-jamalpura", "name": "Teela Jamalpura", "lat": 23.2787, "lon": 77.3963, "osm": "way/493211049", "words": ["teela jamalpura", "tila jamalpura", "टीला जमालपुरा"]},
{"id": "hamidia-hospital", "name": "Hamidia Hospital", "lat": 23.2592, "lon": 77.3921, "osm": "way/364479903", "words": ["hamidia", "हमीदिया"]},
{"id": "rgpv", "name": "RGPV", "lat": 23.3088, "lon": 77.3616, "osm": "way/399613061", "words": ["rgpv", "आरजीपीवी"]},
{"id": "barkatullah-university", "name": "Barkatullah University", "lat": 23.2018, "lon": 77.4526, "osm": "way/499095452", "words": ["barkatullah university", "बरकतउल्ला विश्वविद्यालय", "बरकतउल्लाह विश्वविद्यालय"]},
{"id": "roshanpura", "name": "Roshanpura", "lat": 23.2387, "lon": 77.4019, "osm": "node/6154753885", "words": ["roshanpura", "रोशनपुरा"]},
{"id": "mata-mandir", "name": "Mata Mandir", "lat": 23.2246, "lon": 77.4023, "osm": "way/1528829282", "words": ["mata mandir square", "माता मंदिर चौराहा", "माता मंदिर चौराहे"]},
{"id": "van-vihar", "name": "Van Vihar", "lat": 23.2296, "lon": 77.3659, "osm": "way/44417026", "words": ["van vihar", "वन विहार"]},
{"id": "subhash-nagar", "name": "Subhash Nagar", "lat": 23.2478, "lon": 77.43, "osm": "node/7944284569", "words": ["subhash nagar", "सुभाष नगर"]},
{"id": "bairagarh", "name": "Bairagarh", "lat": 23.2745, "lon": 77.3366, "osm": "node/3748732480", "words": ["bairagarh", "बैरागढ़"]},
{"id": "bhopal-junction", "name": "Bhopal Junction", "lat": 23.2665, "lon": 77.4131, "osm": "node/12088458538", "words": ["bhopal junction", "bhopal railway station", "भोपाल जंक्शन", "भोपाल रेलवे स्टेशन", "भोपाल स्टेशन"]},
{"id": "kalpana-nagar", "name": "Kalpana Nagar", "lat": 23.2525, "lon": 77.4763, "osm": "way/513226122", "words": ["kalpana nagar", "कल्पना नगर"]},
{"id": "habibganj", "name": "Habibganj", "lat": 23.221, "lon": 77.4437, "osm": "node/3682229504", "words": ["habibganj", "हबीबगंज"]},
{"id": "rani-kamlapati-station", "name": "Rani Kamlapati station", "lat": 23.2209, "lon": 77.4394, "osm": "node/12088325453", "words": ["rani kamlapati", "रानी कमलापति"]},
{"id": "minal-residency", "name": "Minal Residency", "lat": 23.2744, "lon": 77.4587, "osm": "way/499559705", "words": ["minal residency", "मिनाल रेसीडेंसी", "मिनाल रेजीडेंसी"]},
{"id": "bhopal-talkies", "name": "Bhopal Talkies", "lat": 23.2658, "lon": 77.4011, "osm": "node/779408559", "words": ["bhopal talkies", "भोपाल टॉकीज"]}
],
"services":[
{"name": "All India Institute of Medical Sciences, Bhopal", "lat": 23.2093, "lon": 77.4585, "osm": "node/7106710075"},
{"name": "Bhopal Memorial Hospital & Research Centre", "lat": 23.3003, "lon": 77.4167, "osm": "node/7015296488"},
{"name": "Bhopal Municipal Corporation", "lat": 23.2243, "lon": 77.4028, "osm": "node/13935317696"}
]
};
