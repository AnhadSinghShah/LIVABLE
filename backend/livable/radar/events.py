"""Prepared kits for predictable events, and who to call. A kit is filled only with the story's own checked facts.

Slots: {place} is a place named in the headlines, or the city. The advice is general and makes no claim about the story.
The Hindi was written by LIVABLE and has not been checked by a second Hindi reader.
"service" is a code in frontend/bhopal/services.json; "cat" a category in frontend/nearme-data.js (used for Dehradun).
"""

from __future__ import annotations

import json
import re
from functools import lru_cache

from livable.radar import FRONTEND, facts

EVENTS = [dict(zip(("key", "name", "risk", "practical", "service", "cat", "match", "hook", "hook_hi", "why", "why_hi", "todo", "todo_hi"), row)) for row in (
    ("water_cut", "water cut", False, True, "WATER_NONE", "water",
     r"water (?:supply )?(?:cut|shutdown|crisis|shortage)|no water|water supply (?:to be |will be )?(?:hit|disrupted|affected|suspended)"
     r"|(?:पानी|पेयजल|जल)[ -]?(?:की )?(?:सप्लाई|आपूर्ति|प्रदाय)?.{0,20}(?:बंद|नहीं आएगा|नहीं मिलेगा|प्रभावित|बाधित|संकट|किल्लत)",
     "Water cut in {place}: what we know", "{place} में पानी की कटौती: अब तक की जानकारी",
     "It decides when to fill and store water at home.", "इससे तय होगा कि घर में पानी कब भरना है।",
     "Store clean, covered drinking water.", "पीने का साफ पानी ढककर रखें।"),
    ("waterlogging", "waterlogging", True, True, "WATERLOGGING", "municipal",
     r"water[ -]?logg\w+|flooded (?:road|street|colon)\w*|streets? flooded|जलभराव|जलमग्न|सड़कों पर पानी|घरों में (?:घुसा )?पानी",
     "Waterlogging in {place}: what we know", "{place} में जलभराव: अब तक की जानकारी",
     "Flooded roads hide open drains and live wires.", "पानी भरी सड़क पर खुले नाले और बिजली के तार नहीं दिखते।",
     "Do not walk or drive through standing water. In danger, call 112.", "भरे पानी में न चलें, न गाड़ी चलाएं। खतरे में 112 पर कॉल करें।"),
    ("heat_wave", "heat wave", True, True, "MEDICAL", "emergency",
     r"heat ?waves?|loo alert|लू (?:का|की|चल)|भीषण गर्मी|हीट ?वेव",
     "Heat alert in {place}: what we know", "{place} में लू का अलर्ट: अब तक की जानकारी",
     "Heat is most dangerous for older people, children and anyone working outdoors.", "गर्मी बुजुर्गों, बच्चों और बाहर काम करने वालों के लिए सबसे खतरनाक है।",
     "Drink water often and stay out of the midday sun. In an emergency, call 108 or 112.", "बार-बार पानी पिएं, दोपहर की धूप से बचें। इमरजेंसी में 108 या 112 पर कॉल करें।"),
    ("power_cut", "power cut", False, True, "POWER_CUT", "electricity",
     r"power (?:cuts?|outages?|shutdown|supply (?:cut|hit|disrupted))|load[ -]?shedding|(?:बिजली|विद्युत).{0,16}(?:कटौती|गुल|बंद|बाधित|नहीं रहेगी)",
     "Power cut in {place}: what we know", "{place} में बिजली कटौती: अब तक की जानकारी",
     "It decides when to charge phones and run the water pump.", "इससे तय होगा कि फोन और पानी की मोटर कब चलानी है।",
     "Charge phones before it starts. Stay away from fallen wires.", "कटौती से पहले फोन चार्ज करें। गिरे हुए तार से दूर रहें।"),
    ("air_quality", "air quality spike", True, True, None, None,
     r"\baqi\b.{0,40}(?:poor|severe|crosse[sd]|rises?|worsen\w*)|(?:poor|severe|toxic) air|air quality (?:drops|worsens|very poor|poor|severe)"
     r"|(?:एक्यूआई|हवा|वायु गुणवत्ता).{0,30}(?:खराब|जहरीली|गंभीर|बिगड़|पार)",
     "Air quality in {place}: what we know", "{place} की हवा: अब तक की जानकारी",
     "Bad air is hardest on children, older people and anyone with asthma.", "खराब हवा बच्चों, बुजुर्गों और दमे के मरीजों पर सबसे भारी है।",
     "Check today's readings on LIVABLE before outdoor exercise.", "बाहर कसरत से पहले LIVABLE पर आज की रीडिंग देखें।"),
    ("festival_traffic", "festival or traffic diversion", False, True, None, None,
     r"traffic (?:diversions?|advisory|plan|curbs)|route diver\w+|roads? (?:to remain |will be |to be )?closed|(?:ट्रैफिक|यातायात|रूट).{0,24}(?:डायवर्ट|डायवर्जन|बदला|बदले|परिवर्तित|बंद)"
     r"|(?:रास्ते|मार्ग).{0,12}बंद",
     "Road changes in {place}: what we know", "{place} में रास्ते बदले: अब तक की जानकारी",
     "Your usual route may take longer.", "आपका रोज का रास्ता लंबा हो सकता है।",
     "Check the official route list in the sources before you leave.", "निकलने से पहले सोर्स में दी गई रूट लिस्ट देखें।"),
    ("exam_results", "exam results", False, True, None, None,
     r"(?:board|exam|class (?:10|12)\w*|mpbse|ubse).{0,30}results?|results?.{0,16}(?:declared|announced|out\b)|(?:परीक्षा|बोर्ड|10वीं|12वीं).{0,24}(?:रिजल्ट|परिणाम|नतीजे)",
     "Exam results: what we know", "परीक्षा के नतीजे: अब तक की जानकारी",
     "Many homes in the city are waiting for this.", "शहर के कई घर इसका इंतजार कर रहे हैं।",
     "Check marks only on the board's official website.", "नंबर सिर्फ बोर्ड की आधिकारिक वेबसाइट पर देखें।"),
    ("budget_day", "budget day", False, False, None, None,
     r"(?:state|municipal|nagar nigam|bmc|corporation|civic).{0,16}budget|budget (?:session|presented|20\d\d)|(?:नगर निगम|राज्य|प्रदेश|सरकार).{0,20}बजट|बजट पेश",
     "Budget: what {place} gets", "बजट: {place} को क्या मिला",
     "It is public money, and it decides what gets built this year.", "यह जनता का पैसा है, और इसी से तय होता है कि इस साल क्या बनेगा।",
     "Compare the promise with last year's in the budget document.", "बजट दस्तावेज में पिछले साल के वादे से मिलान करें।"),
)]
for _e in EVENTS:
    _e["rx"] = re.compile(_e.pop("match"), re.I)

# Everyday problems Around has a number for, beyond the events above.
ACTIONS = [(code, cat, re.compile(p, re.I)) for code, cat, p in (
    ("WATER_DIRTY", "water", r"(?:dirty|contaminated|polluted) (?:tap )?water|दूषित (?:पानी|पेयजल|जल)|गंदा पानी"),
    ("ROAD", "municipal", r"potholes?|broken roads?|गड्ढ|जर्जर सड़क"),
    ("DOGS", "municipal", r"stray dogs?|dog bites?|आवारा कुत्त|कुत्तों"),
    ("CATTLE", "municipal", r"stray cattle|आवारा (?:मवेशी|पशु|गाय)"),
    ("GARBAGE", "municipal", r"garbage|कचरा|कूड़ा|कूड़े"),
    ("SEWAGE", "municipal", r"sewage|sewer|open drain|manhole|सीवेज|सीवर|मैनहोल"),
    ("STREETLIGHT", "municipal", r"street ?lights?|स्ट्रीट ?लाइट"),
    ("MOSQUITO", "municipal", r"dengue|malaria|mosquito|डेंगू|मलेरिया|मच्छर"),
    ("ENCROACHMENT", "municipal", r"encroach|अतिक्रमण"),
)]
# For checking a story with the office itself. Never an emergency line: 112 and 100 are not press desks.
OFFICE = {"water_sanitation": ("bmc", "water"), "power_electricity": ("mpcz", "electricity"), "waste_cleanliness": ("bmc", "municipal"),
          "roads_transport": ("bmc", "municipal"), "civic_governance": ("bmc", "municipal"), "housing_land_construction": ("bmc", "municipal")}
_EMERGENCY = {"112", "100", "101", "108", "181", "1098"}

WHY = {
    "water_sanitation": ("It is about the water and drains outside your home.", "यह आपके घर के पानी और नालियों की बात है।"),
    "power_electricity": ("It is about the power supply at home, or the bill for it.", "यह आपके घर की बिजली या उसके बिल की बात है।"),
    "health": ("It is about staying well, or getting care when you need it.", "यह आपकी सेहत और समय पर इलाज की बात है।"),
    "air_pollution": ("It is about the air you breathe every day.", "यह उस हवा की बात है जिसमें आप रोज सांस लेते हैं।"),
    "disaster_weather": ("It may change your plans for the next day or two.", "इससे अगले एक-दो दिन की आपकी योजना बदल सकती है।"),
    "roads_transport": ("It is about how you get around the city.", "यह शहर में आपके आने-जाने की बात है।"),
    "education": ("It matters if someone at home studies or teaches.", "घर में कोई पढ़ता या पढ़ाता है तो यह आपके काम की बात है।"),
    "waste_cleanliness": ("It is about how clean your street stays.", "यह आपकी गली की सफाई की बात है।"),
    "crime_safety": ("It is about safety in the city.", "यह शहर में सुरक्षा की बात है।"),
    "housing_land_construction": ("It is about homes and land in the city.", "यह शहर के घरों और जमीन की बात है।"),
    "civic_governance": ("It is a decision taken with public money or in your name.", "यह जनता के पैसे या आपके नाम पर लिया गया फैसला है।"),
    "lakes_rivers": ("It is about the lakes and rivers the city depends on.", "यह उन तालाबों और नदियों की बात है जिन पर शहर टिका है।"),
    "trees_forests_wildlife": ("It is about the trees and wildlife around the city.", "यह शहर के पेड़ों और वन्यजीवों की बात है।"),
}


def match(titles: list[str]) -> dict | None:
    """The first event that at least half of the headlines speak of."""
    return next((e for e in EVENTS if 2 * sum(bool(e["rx"].search(t)) for t in titles) >= len(titles)), None)


def _action(titles: list[str]):
    return next((a for a in ACTIONS if 2 * sum(bool(a[2].search(t)) for t in titles) >= len(titles)), (None, None, None))


def problem(titles: list[str]) -> tuple[str, re.Pattern] | None:
    """What went wrong, narrower than a topic: "same problem, same place" needs this."""
    e, (code, _, rx) = match(titles), _action(titles)
    return (e["name"], e["rx"]) if e else (code.replace("_", " ").lower(), rx) if code else None


@lru_cache(maxsize=1)
def _services() -> dict:
    return json.loads((FRONTEND / "bhopal/services.json").read_text(encoding="utf-8"))


def _phones(city: str, authority: str | None, cat: str | None) -> tuple[str, list[str]] | None:
    """(office, numbers) exactly as Around prints them."""
    if city == "Bhopal" and authority:
        a = _services()["authorities"][authority]
        found = a["name"], [p["n"] for p in a.get("phones", [])]
    else:
        s = next((s for s in facts.around()["cities"][city.lower()]["services"] if s["cat"] == cat and s["phones"]), None)
        found = (s["name"], [p["n"] for p in s["phones"]]) if s else ("", [])
    return found if found[1] else None


def office(city: str, topics: set[str], titles: list[str]) -> str:
    """Who to ring to check a story, for step 2."""
    text = " ".join(titles)
    if city == "Bhopal" and re.search(r"\baiims\b|एम्स", text, re.I):
        s = next(s for s in facts.around()["cities"]["bhopal"]["services"] if "All India Institute" in s["name"])
        return f"{s['name']}: {s['phones'][0]['n']}"
    for topic, (authority, cat) in OFFICE.items():
        if topic in topics and (got := _phones(city, authority, cat)):
            numbers = [n for n in got[1] if n not in _EMERGENCY]
            if numbers:
                return f"{got[0]}: {', '.join(numbers[:2])}"
    return "no fitting office number in Around. Ask the office the story names; do not use an emergency line"


def action(city: str, event: dict | None, titles: list[str]) -> tuple[str, str] | None:
    """What a resident can do, English and Hindi, with Around's number. None when there is nothing honest to say yet."""
    code = cat = None
    if event:
        code, cat = event["service"], event["cat"]
    else:
        code, cat, _ = _action(titles)
    en, hi = (event["todo"], event["todo_hi"]) if event else ("", "")
    if code and code != "MEDICAL":
        svc = next(s for s in _services()["services"] if s["code"] == code)
        got = _phones(city, svc["authority"], cat)
        if got:
            en += f" To complain, call {got[0]}: {got[1][0]}."
            hi += f" शिकायत के लिए {_services()['authorities'][svc['authority']]['name_hi'] if city == 'Bhopal' else got[0]}: {got[1][0]}."
    return (en.strip(), hi.strip()) if en.strip() else None


def phone_check(city: str, todo: tuple[str, str] | None) -> str | None:
    """LIVABLE's own answered call to the very number this story's advice gives."""
    calls = facts.around()["cities"][city.lower()].get("calls", {})
    return next((f"LIVABLE called {n} on {c['called']} and it was answered" for n, c in calls.items()
                 if c.get("answered") and todo and re.search(rf"(?<!\d){re.escape(n)}(?!\d)", todo[0])), None)
