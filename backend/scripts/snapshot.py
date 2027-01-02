"""The latest numbers, written into the pages themselves so that they show before JavaScript runs, and still show if it never does.

fetch() reads what the website reads (LIVABLE's public database views) into snapshot.json. pages() writes that file into /city,
Know your city and the ward and PIN pages. Every value carries its own source and time, and the time it was saved; the pages' scripts then replace it with live ones.
Used by build_site_pages.py: "--fresh" fetches first (.github/workflows/refresh-pages.yml does so every six hours).
"""
import html
import json
import re
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode

FILE = Path(__file__).with_name("snapshot.json")
FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
IST = timezone(timedelta(hours=5, minutes=30))
# headlines about a crime, an accident, an arrest or a death stay off every page that shows headlines unasked, also when no topic was set. frontend/calm.js has the same words for the live lists
PEOPLE = re.compile(r"\bFIR\b|accident|jihad|\brape|police|arrest|abscond|murder|stabb|theft|robb|\bdies\b|\bdead\b|death|killed|suicide|पुलिस|हादसा|हादसे|दुर्घटना|जिहाद|दुष्कर्म|थाने|थाना|गिरफ्तार|फरार|हत्या|चोरी|लूट|मौत|आत्महत्या|शव|abduct|kidnap|assault|molest|accused|fraud|bribe|terroris|convict|अपहरण|लापता|आरोपी|छेड़छाड़|बलात्कार|धोखाधड़ी|ठगी|घूस|रिश्वत|आतंक|जमानत|पकड़ा|दबोचा", re.I)
# the same bands, topic names and labels as app.js (test_snapshot.py compares them)
BANDS = [(30, "Good", "b1"), (60, "Satisfactory", "b2"), (90, "Moderate", "b3"), (120, "Poor", "b4"), (250, "Very poor", "b5"), (float("inf"), "Severe", "b6")]
TOPICS = {"air_pollution": "Air", "water_sanitation": "Water and drains", "lakes_rivers": "Lakes and rivers", "trees_forests_wildlife": "Trees and wildlife", "waste_cleanliness": "Garbage",
          "roads_transport": "Roads and transport", "housing_land_construction": "Land and construction", "disaster_weather": "Weather and disasters", "health": "Health",
          "power_electricity": "Electricity", "civic_governance": "City government", "crime_safety": "Crime and safety", "education": "Education"}
LABELS = {"verified": "Verified", "officially_reported": "Officially reported", "independently_reported": "Independently reported", "citizen_submitted": "Citizen submitted",
          "unconfirmed": "Unconfirmed", "disputed": "Disputed", "no_public_update_found": "No public update found"}
LABELS_HI = {"verified": "सत्यापित", "officially_reported": "आधिकारिक स्रोत से", "independently_reported": "स्वतंत्र रिपोर्ट", "citizen_submitted": "नागरिक ने भेजी", "unconfirmed": "अपुष्ट", "disputed": "विवादित", "no_public_update_found": "कोई सार्वजनिक अपडेट नहीं मिला"}
MONTHS = "January February March April May June July August September October November December".split()
MONTHS_HI = "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split()


# ---------- reading
def ask(path, **params):
    cfg = (FRONTEND / "config.js").read_text(encoding="utf-8")
    url, key = (re.search(rf"{k}:\s*'([^']+)'", cfg)[1] for k in ("supabaseUrl", "supabaseAnonKey"))
    with urllib.request.urlopen(urllib.request.Request(f"{url}/rest/v1/{path}?{urlencode(params)}", headers={"apikey": key}), timeout=30) as r:
        return json.load(r)


def when(v):
    return datetime.fromisoformat(v)


def pick_air(rows):
    """The same sum as loadAir() in app.js: the plain average of the stations that reported within three hours of the newest."""
    pm = sorted((r for r in rows if r["pollutant"] == "pm25" and r["is_measured"] is not False and r["value"] is not None), key=lambda r: -r["value"])
    if not pm:
        return None
    newest = max(when(r["measured_at"]) for r in pm)
    near = [r for r in pm if newest - when(r["measured_at"]) <= timedelta(hours=3)]
    return {"value": sum(r["value"] for r in near) / len(near), "n": len(near), "at": newest.isoformat(), "unit": near[0]["unit"] or "µg/m³", "source": near[0]["source_name"] or "official stations",
            "stations": [{"name": re.sub(r",\s*[^,]+?\s+-\s+[A-Z]{2,}$", "", r["station_name"]), "value": r["value"], "at": r["measured_at"]} for r in pm[:3]]}


CIVIC = {"air_pollution", "water_sanitation", "lakes_rivers", "trees_forests_wildlife", "waste_cleanliness", "roads_transport", "housing_land_construction", "health", "power_electricity", "civic_governance"}
LIGHT = re.compile(r"new year|tourist|picnic|part(?:y|ies) to|horoscope|box office|न्यू ईयर|पर्यटक|पिकनिक|राशिफल|घूमने", re.I)  # holidays and leisure are not a city service, whatever the topic says
FOLLOWED = [re.compile(m, re.I) for m in re.findall(r"\bmatch:/(.+?)/i,", (FRONTEND / "reel-cards.js").read_text(encoding="utf-8"))]


def rank(d):
    """LIVABLE_RANK in frontend/calm.js: what LIVABLE already follows, then public money and city services, then the rest."""
    text = f'{d["title"]} {d["title_en"] or ""}'
    civic = bool(CIVIC & set(d["topics"] or [])) and not LIGHT.search(text)
    return 4 * any(m.search(text) for m in FOLLOWED) + 2 * civic + (civic and bool(re.search("crore|lakh|करोड़|लाख", text, re.I)))


# Match frontend/calm.js. Labels are inputs, never inferred from headlines or clicks.
SERVICE = {"water_sanitation", "power_electricity", "roads_transport", "waste_cleanliness", "health"}
CUT, ALERT = (re.compile(re.search(rf"\bconst {n}=/(.+?)/i[,;]", (FRONTEND / "calm.js").read_text(encoding="utf-8"))[1], re.I) for n in ("CUT", "ALERT"))
EVIDENCE = {"verified": 4, "officially_reported": 3, "independently_reported": 2, "unconfirmed": 1}


def urgent(d, now):
    """urgent() in frontend/calm.js: a service cut, a closed road or a weather warning from the last 12 hours."""
    text = f"{d['title']} {d['title_en'] or ''}"
    return (timedelta(0) <= now - when(d["sort_date"]) < timedelta(hours=12) and not LIGHT.search(text)
            and bool(ALERT.search(text) or CUT.search(text) and SERVICE & set(d["topics"] or [])))


def pick_stories(rows, now, city=None):
    """Three stories: what is urgent first, then by evidence, then relevance, the newest first among equals, one per event, as dedupe() in app.js. Only stories on a city topic; crime and accidents are left out, also because the saved copy stays in this public repository's history."""
    def words(d):
        text = (d["title_en"] or d["title"]).lower()
        if city:
            text = re.sub(city, " ", text, flags=re.I)
        return set(re.findall(r"[a-zऀ-ॿ]{4,}|[0-9]+", text))

    def duplicate(w, other):
        overlap = len(w & other)
        return overlap >= 3 and overlap / max(len(w), len(other)) >= .65

    def priority(d):
        if not city:
            return rank(d)
        age = now - when(d["sort_date"])
        change = age < timedelta(hours=12) and re.search(
            r"new office timings|office hours change|नए समय पर खुलेंगे|दफ्तरों का समय|water supply|power cut|outage|shutdown|road closure|closed|reopen|diversion|diverted|cancelled|resumes?|disrupted|suspended|deadline|कटौती|जलापूर्ति|मार्ग बंद|बिजली बंद|बहाल",
            f"{d['title']} {d['title_en'] or ''}", re.I)
        return rank(d) + (9 if change else 0) + (2 if age < timedelta(hours=3) else int(age < timedelta(hours=8)))

    out = []
    eligible = (d for d in rows if d.get("verification") in EVIDENCE)
    for d in sorted(eligible, key=lambda d: (bool(city) and urgent(d, now), EVIDENCE[d["verification"]], priority(d), when(d["sort_date"])), reverse=True):
        if city and (not timedelta(0) <= now - when(d["sort_date"]) < timedelta(days=1)
                     or not re.match(r"https?://", d["url"] or "")
                     or not re.search(city, f"{d['title']} {d['title_en'] or ''}", re.I)):
            continue
        if d["language"] not in (None, "en") and not d["title_en"] or not d["topics"] or "crime_safety" in d["topics"] or PEOPLE.search(f"{d['title']} {d['title_en'] or ''}"):
            continue
        w = words(d)
        if not any(duplicate(w, o) or (d["title_en"] or d["title"]) == (other["title_en"] or other["title"])
                   or (city and d["url"] == other["url"]) for o, other in out):
            out.append((w, {k: d[k] for k in ("url", "title", "language", "title_en", "title_en_method", "publisher", "sort_date", "verification")} | {"topic": (d["topics"] or [""])[0]}))
    day = sum(timedelta(0) <= now - when(d["sort_date"]) <= timedelta(hours=24) for d in rows)
    here = [d for _, d in out]
    if not city:
        here = [d for d in here if re.search("bhopal|भोपाल", f"{d['title']} {d['title_en'] or ''}", re.I)] or here
    top = [d for i, d in enumerate(here) if d["topic"] not in [x["topic"] for x in here[:i]]]  # three subjects, as on the live page
    if city:
        short = []
        total_words = 0
        for d in top:
            size = len((d["title_en"] or d["title"]).split())
            if not short or total_words + size <= 55:
                short.append(d)
                total_words += size
        top = short
    else:
        top += [d for d in here if d not in top]
    return {"top": top[:3], "day": day, "more": day == len(rows) >= 100} if out or (city and rows) else None


def pick_area_stories(rows, names, now):
    """The newest three stories for each ward whose headline names both Bhopal and a place in that ward. Crime and deaths are left out, and so are power-cut lists once their day has passed."""
    out = []
    pats = [(name, wards, re.compile("|".join(rf"(?<![\w\u0900-\u097f]){re.escape(x)}(?![\w\u0900-\u097f])" for x in spell), re.I)) for name, spell, wards in names]
    by = {}
    for d in rows:
        if d.get("verification") not in EVIDENCE:
            continue
        text = f'{d["title"]} {d["title_en"] or ""}'
        if (d["language"] not in (None, "en") and not d["title_en"] or "crime_safety" in (d["topics"] or []) or not re.search("bhopal|भोपाल", text, re.I)
                or PEOPLE.search(text) or re.search("power cut|बिजली", text, re.I) and now - when(d["sort_date"]) > timedelta(days=1)):
            continue
        w, wards = set(re.findall(r"[a-zऀ-ॿ]{4,}", (d["title_en"] or d["title"]).lower())), {}
        for name, places, pat in pats:
            if pat.search(text):
                for p in places:
                    seen = by.setdefault(p, [])
                    if str(p) not in wards and len(seen) < 3 and all(len(w & o) / max(1, min(len(w), len(o))) < .5 for o in seen):
                        wards[str(p)] = name
        for p in wards:
            by[int(p)].append(w)
        if wards:
            out.append({k: d[k] for k in ("url", "title", "language", "title_en", "title_en_method", "publisher", "sort_date", "verification")} | {"topic": (d["topics"] or [""])[0], "wards": wards})
    return {"list": out}


def pick_open(rows):
    """How many complaints are open in each ward and PIN code. One sent without a ward is counted under its PIN code only."""
    return {"ward": dict(Counter(str(r["ward"]) for r in rows if r["ward"])), "pin": dict(Counter(r["pin"] for r in rows)), "no_ward": dict(Counter(r["pin"] for r in rows if not r["ward"]))}


def month_of_news(now):
    """Every Bhopal story of the last 30 days, 100 at a time (the database's limit)."""
    rows, since = [], (now.astimezone(timezone.utc) - timedelta(days=30)).date().isoformat()
    while len(rows) < 5000:
        got = ask("rpc/search_documents", city="Bhopal", date_from=since, lim=100, off=len(rows))
        rows += got
        if len(got) < 100:
            break
    return rows


def doon_stories(now):
    rows = ask("rpc/search_documents", city="Dehradun", date_from=(now - timedelta(days=2)).date().isoformat(), lim=100)
    return pick_stories(rows, now, r"\b(?:dehradun|doon|rajpur road|clement town|paltan bazaar|sahastradhara road)\b|देहरादून|दून|राजपुर रोड|सहस्रधारा रोड")


def fetch(names=()):
    """Each part is read on its own: one that fails or comes back empty keeps its last saved value, with its old time."""
    now = datetime.now(IST).replace(microsecond=0)
    old = json.loads(FILE.read_text(encoding="utf-8")) if FILE.exists() else {}
    for part, read in (("air", lambda: pick_air(ask("rpc/latest_air_quality", city="Bhopal"))),
                       ("news", lambda: pick_stories(ask("rpc/search_documents", city="Bhopal", date_from=(now.astimezone(timezone.utc) - timedelta(days=1)).date().isoformat(), lim=100), now, r"\b(?:bhopal|mp nagar|bairagarh|bittan market|bhojpur road|habibganj|rani kamlapati)\b|भोपाल|एमपी नगर|बैरागढ़|हबीबगंज|रानी कमलापति")),
                       ("doon", lambda: doon_stories(now)),
                       ("open", lambda: pick_open(ask("public_complaints", city="eq.bhopal", status="in.(registered,sent,escalated)", select="ward,pin", limit=1000))),
                       ("area", lambda: pick_area_stories(month_of_news(now), names, now))):
        try:
            got = read()
        except (OSError, ValueError, KeyError) as e:
            print(f"{part}: not read ({type(e).__name__}), the last saved value stays")
            continue
        if got:
            old[part] = got | {"made": now.isoformat()}
    FILE.write_text(json.dumps(old, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def month():
    """The month of the last saved counts, as in /report/bhopal/2026-12."""
    return json.loads(FILE.read_text(encoding="utf-8"))["open"]["made"][:7]


# ---------- writing
def esc(s):
    return html.escape("" if s is None else str(s))


def clock(v):
    t = when(v).astimezone(IST)
    return f"{t.hour % 12 or 12}:{t:%M} {'am' if t.hour < 12 else 'pm'}, {t.day} {'Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec'.split()[t.month - 1]}"


def day_of(v, hi=False):
    t = when(v).astimezone(IST)
    return f"{t.day} {MONTHS_HI[t.month - 1]}" if hi else clock(v).split(", ")[1]


def whole(v):
    return int(v + .5)  # rounds as JavaScript does


def band(v):
    return next(b for b in BANDS if whole(v) <= b[0])


def tag(v):
    return f'<span class="band {band(v)[2]}">{band(v)[1]}</span>'


def lab(v):
    return f'<span class="lab {v}">{LABELS[v]}</span>' if v in LABELS else '<span class="lab none">Not yet labelled</span>'


def title(d):
    return f'<span lang="{esc(d["language"] or "en")}">{esc(d["title"])}</span>'


def english(d):
    if not d["title_en"] or d["language"] in (None, "en"):
        return ""
    by = "In English" if (d["title_en_method"] or "").startswith("human:") else "Machine-translated"
    return f'<span class="en" lang="en"><span class="enk">{by}</span> {esc(d["title_en"])}</span>'


def story(d, hi=False):
    link = f'<a href="{esc(d["url"])}" target="_blank" rel="noopener noreferrer">{title(d)}</a>' if re.match(r"https?://", d["url"]) else title(d)
    if hi:  # on a Hindi page: no English topic, and no English translation of a Hindi headline
        return f'<li><span class="when">{day_of(d["sort_date"], True)}</span><div>{link}<span class="small">{esc(d["publisher"])} {lab(d["verification"]).replace(LABELS.get(d["verification"], "Not yet labelled"), LABELS_HI.get(d["verification"], "अभी लेबल नहीं"))}</span></div></li>'
    topic = f' · {esc(TOPICS.get(d["topic"], d["topic"].replace("_", " ")))}' if d["topic"] else ""
    return f'<li><span class="when">{clock(d["sort_date"])}</span><div>{link}{english(d)}<span class="small">{esc(d["publisher"])}{topic} {lab(d["verification"])}</span></div></li>'


def today(d, i):
    """todayRow() in app.js, in English: the first story is the large one."""
    tr = d["title_en"] and d["language"] not in (None, "en")
    by = "Translated by LIVABLE" if (d["title_en_method"] or "").startswith("human:") else "Translated by machine"
    link = f'<a class="{"tr" if i else "btn iv"}" id="td{i}a" aria-labelledby="td{i}a td{i}" href="{esc(d["url"])}" target="_blank" rel="noopener noreferrer">Read in {esc(d["publisher"])}</a>' if re.match(r"https?://", d["url"]) else ""
    return (f'<p class="tk"><b>{esc(TOPICS.get(d["topic"], "Local news"))}</b> {clock(d["sort_date"])}</p><h3 id="td{i}" lang="{esc("en" if tr else d["language"] or "en")}">{esc(d["title_en"] if tr else d["title"])}</h3>'
            + f'<p class="tm">{lab(d["verification"])}{link}</p>' + (f'<details class="og"><summary>{by}. See the original</summary><p lang="{esc(d["language"])}">{esc(d["title"])}</p></details>' if tr else ""))


def fill(page, tag_, id_, inside, made):
    """Replaces what is inside one element; it carries data-made on the first child, which the scripts look for (kept() in app.js)."""
    inside = re.sub(r"^<(\w+)", rf'<\1 data-made="{made}"', inside, count=1)
    page, n = re.subn(rf'(<{tag_}\b[^>]*\bid="{id_}"[^>]*>)(?:<!--saved-->.*?<!--/saved-->)?(?=</{tag_}>)', lambda m: f"{m[1]}<!--saved-->{inside}<!--/saved-->", page, count=1, flags=re.S)
    assert n == 1, f"#{id_} is missing, or has something else in it"
    return page


def area(page, kind, key, s, hi=False):
    """What is open on LIVABLE and in the news on one ward's or PIN code's page. Dated by day, so these files change once a day and not at every run."""
    seen, news, root = s["open"], s["area"], "../../../" if hi else "../../"
    on = {k: day_of(s[k]["made"], hi) for k in ("open", "area")}
    n, ward = seen[kind].get(key, 0), kind == "ward"
    here = ("वार्ड" if ward else "पिन कोड") if hi else "ward" if ward else "PIN code"
    wards = {key} if ward else set(re.findall(r'href="\.\./ward/(\d+)"', page))
    pins = re.findall(r'href="\.\./pin/(\d+)"', page) if ward else []
    loose = sum(seen["no_ward"].get(p, 0) for p in pins)
    if hi:
        text = f"{on['open']} को इस {here} से {n} शिकायत खुली।" if n else f"{on['open']} को इस {here} से कोई शिकायत खुली नहीं। इसका मतलब यह नहीं कि समस्या नहीं है।"
        more = f" इसके पिन कोड की {loose} और शिकायत में वार्ड नहीं लिखा था।" if loose else ""
        report, none = "शिकायत करें", f'<li class="small">{on["area"]} तक के 30 दिनों में ऐसा कोई शीर्षक नहीं मिला जिसमें भोपाल और इस {here} की किसी जगह का नाम हो। <a href="{root}city#news">भोपाल की सभी खबरें</a>।</li>'
    else:
        text = f'{n} {"report" if n == 1 else "reports"} open in this {here} on {on["open"]}.' if n else f"No open report from this {here} on {on['open']}. That does not mean there is no problem."
        more = f' {loose} more in {"its PIN code" if len(pins) == 1 else "its PIN codes"} did not say which ward.' if loose else ""
        report, none = "Report one", f'<li class="small">No headline collected in the 30 days to {on["area"]} names Bhopal and a place in this {here}. <a href="{root}city#news">All Bhopal news</a>.</li>'
    page = fill(page, "div", "areaOpen", f'<p>{text}{more} <a href="{root}report">{report}</a>{"।" if hi else "."}</p>', seen["made"][:10])
    rows = [(d, next(v for k, v in d["wards"].items() if k in wards)) for d in news["list"] if wards & set(d["wards"])][:3]
    items = "".join(story(d, hi).replace("</span></div></li>", f' · {"जगह:" if hi else "names"} {esc(place)}</span></div></li>') for d, place in rows)
    return fill(page, "ol", "areaNews", items or none, news["made"][:10])


def pages(name, page, s=None):
    s = s or json.loads(FILE.read_text(encoding="utf-8"))
    if m := re.fullmatch(r"(hi/)?bhopal/(ward|pin)/(\d+)\.html", name):
        return area(page, m[2], m[3], s, bool(m[1]))
    air, news = s["air"], s["news"]
    saved = {k: f"Saved {clock(s[k]['made'])}" for k in ("air", "news")}
    if name == "city.html":
        v, made = air["value"], air["made"]
        where = f"average of {air['n']} stations" if air["n"] > 1 else esc(air["stations"][0]["name"])
        page = fill(page, "em", "ixAir", f'<span title="{saved["air"]}">{band(v)[1]}, at {whole(v)} µg/m³</span>', made)
        page = fill(page, "span", "ixAirS", f'<span>Fine dust, {where}. {clock(air["at"])}</span>', made)
        page = fill(page, "em", "ixNews", f'<span title="{saved["news"]}">{news["day"]}{"+" if news["more"] else ""} stories in 24 hours</span>', news["made"])
        rows = "".join(f'<tr><td>{esc(x["name"])}</td><td><b>{whole(x["value"])}</b> <span class="small">{band(x["value"])[1]}, {clock(x["at"])}</span></td></tr>' for x in air["stations"])
        page = fill(page, "div", "airp", f'<div><div class="airn"><div class="big">{whole(v)}</div>{tag(v)}</div><p class="unit">{esc(air["unit"])} fine dust (PM2.5), {where}<br>{clock(air["at"])}</p></div>'
                    f'<div><div class="chart ld jsl" aria-hidden="true"></div><table class="stations"><thead><tr><th>Station</th><th>PM2.5</th></tr></thead><tbody>{rows}</tbody></table></div>'
                    f'<p class="src">Source: {esc(air["source"])} · {saved["air"]}</p>', made)
        cards = [today(d, i) for i, d in enumerate(news["top"])]
        first, *rest = cards or ['<p class="state">No local headlines matched this brief in the last 24 hours. See Archive for more.</p>']
        page = fill(page, "article", "tdLead", first, news["made"])
        page = fill(page, "ol", "swList", "".join(f"<li>{x}</li>" for x in rest), news["made"])
        page = fill(page, "span", "swMade", f"<span>{saved['news']}.</span>", news["made"])
    return page


def plain(page):
    """A page without its saved numbers, for sw.js: its cache name must not change each time they do."""
    return re.sub(r"<!--saved-->.*?<!--/saved-->", "", page, flags=re.S)
