"""Numbers, dates, places and names in a headline, and whether two sources disagree about them.

Rule-based, English and Hindi. Leans towards calling a difference a conflict: a false CONFLICT
costs a second look, a missed one costs a wrong post.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from itertools import combinations

from livable.citywords import LETTERS
from livable.radar import FRONTEND
from livable.verify import NUMBER_WORDS

DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
_WORDS = {w: n for w, n in NUMBER_WORDS.items() if w not in ("one", "एक", "zero")}
_NUM = re.compile(
    rf"(?<![{LETTERS}.])(?:(\d[\d,]*(?:\.\d+)?)(?!वीं|वें|वां|th\b|st\b|nd\b|rd\b)|(" + "|".join(sorted(_WORDS, key=len, reverse=True))
    + rf")(?![{LETTERS}]))((?:\s*-?\s*(?:हजार|हज़ार|लाख|करोड़|thousand|lakhs?|lacs?|crores?|million|billion|cr)(?![{LETTERS}]))*)", re.I)
_TIMES = {"हजार": 1e3, "हज़ार": 1e3, "thousand": 1e3, "लाख": 1e5, "lakh": 1e5, "lac": 1e5, "करोड़": 1e7,
          "crore": 1e7, "cr": 1e7, "million": 1e6, "billion": 1e9}
_HALF = re.compile(r"(साढ\S{0,3}|सवा|पौने)\s*$")  # "साढ़े तीन" is 3.5, not 3
_RANGE = re.compile(r"\s*(?:-|–|to|से|and|और)\s*", re.I)

# First match wins: "five-year-old dies" is an age, not five deaths; "12 people die" is deaths, not a head count.
UNITS = [(u, re.compile(p, re.I)) for u, p in (
    ("age", r"^\s*-?\s*(?:year|yr)s?\W{0,2}old|^\s*(?:साल|वर्ष)\s*(?:(?:की|का)\s|के\s+(?:मासूम|बच्च|बुजुर्ग|युवक|युवा|लड़क|छात्र|व्यक्ति|शख्स))|^\s*वर्षीय"),
    ("clock", r"^\s*(?:am|pm|a\.m|p\.m|बजे)"),
    ("rupees", r"^\s*(?:rupees|rs\b|रुपये|रुपए|रु\b)"),
    ("percent", r"^\s*(?:%|per ?cent|percent|प्रतिशत|फीसदी|फीसद)"),
    ("degrees", r"^\s*(?:°|degree|डिग्री)"),
    ("minutes", r"^\s*(?:minute|min\b|मिनट)"),
    ("hours", r"^\s*(?:hours?|hrs?|घंट)"),
    ("days", r"^\s*(?:days?|दिन)"),
    ("months", r"^\s*(?:months?|महीन|माह)"),
    ("years", r"^\s*(?:years?|साल|वर्ष)"),
    ("km", r"^\s*(?:kms?\b|kilomet|किमी|किलोमीटर)"),
    ("hectares", r"^\s*(?:hectare|हेक्टेयर)"),
    ("megalitres", r"^\s*(?:mld|एमएलडी)"),
    ("dead", r"\bdead\b|\bdie[sd]?\b|\bdeaths?\b|\bkilled\b|मौत|मृत|मारे गए|जान गई|जान गंवा|(?<!आत्म)हत्या|\bmurdered\b"),
    ("injured", r"\binjur|\bwounded\b|\bhurt\b|घायल|जख्मी|ज़ख्मी"),
    ("arrested", r"\barrest|\bdetain|गिरफ्तार|हिरासत"),
    ("buses", r"\bbus(?:es)?\b|बस"),
    ("cities", r"\bcit(?:y|ies)\b|शहर"),
    ("districts", r"\bdistricts?\b|जिल"),
    ("wards", r"\bwards\b|वार्डों"),
    ("schools", r"\bschools?\b|स्कूल"),
    ("cases", r"\bcases?\b|मामले|मामलों|केस"),
    ("houses", r"\bhouses?\b|\bhomes?\b|\bflats?\b|मकान|\bघर|फ्लैट"),
    ("trees", r"\btrees?\b|पेड़|पेड़"),
    ("stations", r"\bstations?\b|\bcentres?\b|स्टेशन|केंद्र|केन्द्र"),
    ("people", r"\bpeople\b|\bresidents?\b|\bpersons?\b|\bpassengers?\b|\bstudents?\b|\bfamil|\bpatients?\b|\bworkers?\b"
               r"|लोग|यात्री|यात्रियों|छात्र|परिवार|मरीज|कर्मचारि|नागरिक|रोजगार|\bjobs\b"),
)]
_BEFORE = [("dead", re.compile(r"(?:kill(?:ed|s|ing)|death toll\D{0,14}|claims?|मृतकों की संख्या\D{0,8})\s*$", re.I)),
           ("injured", re.compile(r"(?:injur(?:es|ed|ing)|hurts?)\s*$", re.I)),
           ("rupees", re.compile(r"(?:₹|\brs\.?|\binr)\s*$", re.I))]

MONTHS = {m: i + 1 for i, names in enumerate((
    "january jan जनवरी", "february feb फरवरी", "march मार्च", "april अप्रैल", "may मई", "june जून", "july जुलाई",
    "august aug अगस्त", "september sept सितंबर सितम्बर", "october oct अक्टूबर", "november nov नवंबर नवम्बर",
    "december dec दिसंबर दिसम्बर")) for m in names.split()}
_M = "|".join(sorted(MONTHS, key=len, reverse=True))
_DATE = re.compile(rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)?(?:\s*(?:-|–|to|से|and|और|व)\s*(\d{{1,2}}))?\s*(?:of\s+)?({_M})(?![{LETTERS}])"
                   rf"|(?<![{LETTERS}])({_M})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:\s*(?:-|–|to|and)\s*(\d{{1,2}}))?(?!\d)", re.I)
_YEAR = re.compile(r"(?<!\d)(?:19|20)\d\d(?:-\d\d)?(?!\d|\s*(?:लोग|यात्र|people|crore|करोड़|लाख|lakh))")


@dataclass(frozen=True)
class Quantity:
    value: float
    unit: str | None
    text: str  # as the source prints it


def dates(text: str) -> set[tuple[int, int]]:
    out = set()
    for a, b, m1, m2, c, d in _DATE.findall(text.translate(DIGITS)):
        month = MONTHS[(m1 or m2).lower()]
        lo = int(a or c)
        hi = int(b or d or lo)
        out |= {(month, day) for day in range(lo, max(lo, hi) + 1) if day <= 31}
    return out


def quantities(text: str) -> list[Quantity]:
    original = text = text.translate(DIGITS)
    for rx in (_DATE, _YEAR):  # blanked, not cut, so a position still points into the original
        text = rx.sub(lambda m: " " * len(m[0]), text)
    found = list(_NUM.finditer(text))
    out: list[Quantity] = []
    after_unit = None
    for i in range(len(found) - 1, -1, -1):  # right to left, so "6 to 10 minutes" gives both a unit
        m = found[i]
        end = found[i + 1].start() if i + 1 < len(found) else len(text)
        gap = text[m.end():end]
        if i + 1 < len(found) and _RANGE.fullmatch(gap):
            unit = after_unit
            window = ""
        else:
            window = re.split(r"[,;|:]", gap)[0][:45]
            unit = next((u for u, rx in UNITS if rx.search(window)), None)
        value = float(m[1].replace(",", "")) if m[1] else float(_WORDS[m[2].lower()])
        before = text[max(0, m.start() - 24):m.start()]
        start = m.start()
        if half := _HALF.search(before):
            value += {"सवा": 0.25, "पौने": -0.25}.get(half[1], 0.5)
            start -= len(half[0])
        for w in re.findall(r"[^\s-]+", m[3] or ""):
            value *= _TIMES[w.lower().removesuffix("s")]
        if unit is None or unit == "people":
            unit, start = next(((u, start - len(b[0])) for u, rx in _BEFORE if (b := rx.search(before))), (unit, start))
        if unit is None and re.search(r"cror|करोड|\bcr\b", m[3] or "", re.I):
            unit = "rupees"
        after_unit = unit
        whole = original[start:m.end() + len(window)]
        if len(window) == 45:
            whole = whole.rsplit(" ", 1)[0]  # the last word may be cut
        out.append(Quantity(value, unit, " ".join(whole.split()[:8])))
    return out[::-1]


def same_value(a: float, b: float) -> bool:
    """Equal, or one is the other rounded (72 thousand crore, 72,400 crore). Small counts must match exactly."""
    return a == b or (min(a, b) >= 1000 and abs(a - b) / max(a, b) <= 0.01)


def _read_js(name: str, start: str, end: str = ";"):
    text = (FRONTEND / name).read_text(encoding="utf-8")
    return json.loads(text.rsplit(start, 1)[1].rsplit(end, 1)[0])


# Dehradun has no place file yet. Well-known localities and landmarks, English and Hindi.
DEHRADUN_PLACES = {
    "Rajpur Road": "rajpur road|राजपुर रोड", "Clement Town": "clement town|क्लेमेंट टाउन|क्लेमेनटाउन", "ISBT Dehradun": "isbt|आईएसबीटी",
    "Ghantaghar": "ghantaghar|ghanta ghar|clock tower|घंटाघर", "Paltan Bazaar": "paltan bazaar|paltan bazar|पलटन बाजार",
    "Prem Nagar": "prem nagar|premnagar|प्रेमनगर|प्रेम नगर", "Sahastradhara": "sahastradhara|सहस्त्रधारा|सहस्रधारा",
    "Rispana": "rispana|रिस्पना", "Bindal": "bindal|बिंदाल", "Patel Nagar": "patel nagar|पटेलनगर|पटेल नगर",
    "Nehru Colony": "nehru colony|नेहरू कॉलोनी", "Dalanwala": "dalanwala|डालनवाला", "Karanpur": "karanpur|करनपुर",
    "Ballupur": "ballupur|बल्लूपुर", "Balliwala": "balliwala|बल्लीवाला", "Selaqui": "selaqui|सेलाकुई", "Vikasnagar": "vikasnagar|विकासनगर",
    "Doiwala": "doiwala|डोईवाला", "Mussoorie": "mussoorie|मसूरी", "Rishikesh": "rishikesh|ऋषिकेश", "IT Park": "it park|आईटी पार्क",
    "Doon Hospital": "doon hospital|doon medical college|दून अस्पताल|दून मेडिकल कॉलेज", "Raipur Road": "raipur road|रायपुर रोड",
    "Haridwar Bypass": "haridwar bypass|हरिद्वार बाईपास", "Parade Ground": "parade ground|परेड ग्राउंड",
}
BHOPAL_LANDMARKS = {
    "Upper Lake": "upper lake|bada talab|बड़ा तालाब|बड़े तालाब|बड़ा तालाब|बड़े तालाब", "Lower Lake": "lower lake|chhota talab|छोटा तालाब|छोटे तालाब",
    "Kerwa": "kerwa|केरवा", "Kaliyasot": "kaliyasot|कलियासोत", "Kolar": "kolar|कोलार", "AIIMS Bhopal": "aiims|एम्स",
    "JP Hospital": "jp hospital|जेपी अस्पताल", "BMHRC": "bmhrc|बीएमएचआरसी",
}


@lru_cache(maxsize=1)
def _places() -> dict[str, dict[str, re.Pattern]]:
    words: dict[str, list[str]] = {}
    for name, spell in BHOPAL_LANDMARKS.items():
        words[name] = spell.split("|")
    # one name per place: the files spell some places twice (TT Nagar is a colony and a map point)
    for p in _read_js("map-places.js", "globalThis.LIVABLE_MAP_PLACES=")["places"]:
        words.setdefault(p["name"], []).extend(p["words"])
    for row in _read_js("nearme-areas.js", "window.LIVABLE_AREAS=")["bhopal"]["colonies"]["list"]:
        words.setdefault(row[0], []).extend([row[0], *row[1].split("|")])
    for row in around()["wards"]["list"]:
        if row[3]:
            words.setdefault(row[2].split(" · ")[0], []).extend(row[3].split("|"))
    out = {"Bhopal": words, "Dehradun": {k: v.split("|") for k, v in DEHRADUN_PLACES.items()}}
    return {city: {name: re.compile(rf"(?<![{LETTERS}])(?:" + "|".join(sorted({re.escape(w.strip().lower()) for w in ws if len(w.strip()) > 2},
                                                                             key=len, reverse=True)) + rf")(?![{LETTERS}])")
                   for name, ws in table.items()} for city, table in out.items()}


@lru_cache(maxsize=1)
def around() -> dict:
    """Around's contacts for Bhopal (frontend/nearme-data/bhopal.js)."""
    return _read_js("nearme-data/bhopal.js", "cities.bhopal,\n", "\n);")


_NUMBERED = re.compile(r"\b(ward|zone)\s*(?:no\.?|number)?\s*-?(\d{1,2})\b|(वार्ड|जोन|ज़ोन)\s*(?:क्रमांक|नंबर)?\s*-?(\d{1,2})(?!\d)", re.I)


def places(text: str, city: str) -> set[str]:
    low = text.lower()
    out = {name for name, rx in _places().get(city, {}).items() if rx.search(low)}
    for kind, n, kind_hi, n_hi in _NUMBERED.findall(text.translate(DIGITS)):
        out.add(f"{'Ward' if (kind or kind_hi).lower() in ('ward', 'वार्ड') else 'Zone'} {int(n or n_hi)}")
    # "Kolar" also finds "Kolar Road". The longer name counts only when the text says it.
    return {p for p in out if p.lower() in low or not any(p != q and p.startswith(q + " ") for q in out)}


# Names: a surname this list knows, right after an office. One key for both scripts.
_SURNAMES = {k: re.compile(p, re.I) for k, p in {
    "Yadav": r"\byadav\b|यादव", "Dhami": r"\bdhami\b|धामी", "Singh": r"\bsingh\b|सिंह", "Sharma": r"\bsharma\b|शर्मा", "Rai": r"\brai\b|\broy\b|राय(?![ऀ-ॿ])",
    "Gupta": r"\bgupta\b|गुप्ता", "Verma": r"\bverma\b|वर्मा", "Patwari": r"\bpatwari\b|पटवारी", "Malviya": r"\bmal[av]v?iya\b|मालवीय",
    "Agrawal": r"\bagg?arwal\b|\bagrawal\b|अग्रवाल", "Mishra": r"\bmishra\b|मिश्रा", "Tiwari": r"\btiwari\b|तिवारी", "Chouhan": r"\bch[ao]u?han\b|चौहान",
    "Patel": r"\bpatel\b|पटेल", "Khan": r"\bkhan\b|खान(?![ऀ-ॿ])", "Jain": r"\bjain\b|जैन", "Saxena": r"\bsaxena\b|सक्सेना", "Rajput": r"\brajput\b|राजपूत",
    "Dwivedi": r"\bdwivedi\b|द्विवेदी", "Rawat": r"\brawat\b|रावत", "Joshi": r"\bjoshi\b|जोशी", "Negi": r"\bnegi\b|नेगी", "Bansal": r"\bbansal\b|बंसल",
    "Shukla": r"\bshukla\b|शुक्ला", "Pandey": r"\bpandey\b|पांडेय?|पाण्डेय", "Thapliyal": r"\bthapliyal\b|थपलियाल", "Aqueel": r"\baq(?:ue|i|ee)l\b|अकील", "Masood": r"\bmasood\b|मसूद"}.items()}
_ROLES = {k: re.compile(p, re.I) for k, p in {
    "chief minister": r"\bchief minister\b|\bcm\b|मुख्यमंत्री|सीएम", "mayor": r"\bmayor\b|महापौर|मेयर", "collector": r"\bcollector\b|कलेक्टर|जिलाधिकारी",
    "commissioner": r"\bcommissioner\b|आयुक्त|कमिश्नर", "MLA": r"\bmla\b|विधायक"}.items()}


def officials(text: str) -> dict[str, set[str]]:
    out: dict[str, set[str]] = {}
    for role, rx in _ROLES.items():
        for m in rx.finditer(text):
            near = re.split(r"[,;:|]", text[m.end():m.end() + 28])[0]
            hits = {k for k, s in _SURNAMES.items() if s.search(near)}
            if hits:
                out.setdefault(role, set()).update(hits)
    return out


def differences(items: list[tuple[str, str]], city: str) -> list[str]:
    """Compare every pair of (outlet, text). Returns one plain line for each disagreement."""
    out: list[str] = []

    def add(kind: str, a: str, va: str, b: str, vb: str) -> None:
        line = f"{kind}: {a} says {va}, {b} says {vb}"
        if line not in out:
            out.append(line)

    # A number the other source also gives, for whatever it counts ("4.27 lakh people", "4.27 lakh cases"), is no conflict.
    # Not for people hurt: "12 dead, 8 injured" and "8 dead, 12 injured" share every number and still disagree.
    read = [(who, quantities(t), dates(t), places(t, city), officials(t)) for who, t in items]
    for (a, na, da, pa, oa), (b, nb, db, pb, ob) in combinations(read, 2):
        if a == b:
            continue  # one outlet correcting its own figure is an update, not two sources disagreeing
        for unit, _ in UNITS:
            qa, qb = [q for q in na if q.unit == unit], [q for q in nb if q.unit == unit]
            strict = unit in ("dead", "injured", "arrested")
            if qa and qb and not any(same_value(x.value, y.value) for x in qa for y in (qb if strict else nb)) \
                    and (strict or not any(same_value(x.value, y.value) for x in na for y in qb)):
                add(unit, a, " / ".join(f'"{q.text}"' for q in qa), b, " / ".join(f'"{q.text}"' for q in qb))
        if da and db and not da & db:
            add("date", a, _days(da), b, _days(db))
        if pa and pb and not pa & pb:
            add("place", a, ", ".join(sorted(pa)), b, ", ".join(sorted(pb)))
        for role in oa.keys() & ob.keys():
            if not oa[role] & ob[role]:
                add(role, a, ", ".join(sorted(oa[role])), b, ", ".join(sorted(ob[role])))
    return out


_MONTH_NAMES = "January February March April May June July August September October November December".split()


def _days(ds: set[tuple[int, int]]) -> str:
    return ", ".join(f"{d} {_MONTH_NAMES[m - 1]}" for m, d in sorted(ds))
