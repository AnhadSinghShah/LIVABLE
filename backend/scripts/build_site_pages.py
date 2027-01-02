"""Build the static pages search engines and WhatsApp read, and sitemap.xml:
the home page (index.html, Around for Bhopal) and its Hindi twin (hi/index.html), the guides (guide/<slug>), one page for each other city (nearme/<city>),
one per zone office (bhopal/zone-<n>), ward (bhopal/ward/<n>) and PIN code (bhopal/pin/<pin>), Hindi twins of all of these but the city pages (hi/), llms.txt, Bhopal's councillor and zone office lists (bhopal/) and the timeline inside memory.html.

Run after editing frontend/nearme.html (index.html is made from it), bhopal/services.json, bhopal/channels.json, guide_data.py, nearme-data.js or nearme-data/, styles.css, civic.css, any script, representatives-data.js, memory-data.js, about.html (the shell of the guides and the bhopal/ lists) or the page list below:
    python backend/scripts/build_site_pages.py            (add --fresh to also save the latest air and headlines; see snapshot.py)
backend/tests/test_site_pages.py fails when the committed files are out of date.

Each city page is nearme.html with the city's own title, description, address and
entries written into the HTML, so a crawler sees them without running JavaScript. nearme.js then
draws the interactive page over it, exactly as on nearme.html.
Live cases are not written here: functions/ puts them into the guides, /track and /scorecard when a page is opened.
"""
import hashlib
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).parent))
import snapshot  # noqa: E402
from guide_data import GUIDES, SLUG  # noqa: E402

SITE = "https://livable.today"
MAIL = "complaints@livable.today"  # the public address, the same as correctionsEmail in frontend/config.js (tested)
FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
# public pages, extensionless as Cloudflare Pages serves them
LABELS = {"verified": "Verified", "officially_reported": "Officially reported", "independently_reported": "Independently reported",
          "citizen_submitted": "Citizen submitted", "unconfirmed": "Unconfirmed", "disputed": "Disputed", "no_public_update_found": "No public update found"}
MON_HI = "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split()
MON = "Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec".split()
CITIES = ["bhopal", "dehradun", "delhi", "mumbai", "bengaluru", "lucknow"]
# The scripts of each page, joined into one file in the order they run. A page names the joined file; a script not listed here stays a file of its own.
# config.js is always its own file, first: it offers a refresh when the joined file does not arrive.
# "-later" files are fetched once the page is on the screen (script type="later", see config.js).
BUNDLES = {
    **{f"around-{c}.js": ["nearme-data.js", f"nearme-data/{c}.js", "nearme-services.js", *(["nearme-areas.js"] if c == "bhopal" else []), "nearme-needs.js", "nearme-ads.js", "nearme.js"] for c in CITIES},
    "city.js": ["sky.js", "calm.js", "reel-cards.js", "hero.js", "brief.js", "app.js"],
    "city-later.js": ["city-numbers.js", "numbers.js", "representatives-data.js", "representatives.js", "pill.js"],
    "report.js": ["nearme-data.js", "nearme-data/bhopal.js", "nearme-services.js", "nearme-areas.js", "nearme-needs.js", "channels.js", "photo.js", "civic.js", "report.js", "pill.js"],
    "track.js": ["nearme-services.js", "nearme-needs.js", "channels.js", "zones.js", "photo.js", "civic.js", "ladder.js", "case.js", "share-card.js", "track.js", "pill.js"],
    "month.js": ["channels.js", "civic.js", "month.js", "pill.js"],
    "admin.js": ["channels.js", "civic.js", "admin.js", "pill.js"],
    "councillors.js": ["channels.js", "civic.js", "wards.js"],
    "corrections.js": ["corrections.js", "pill.js"],
    "reel.js": ["calm.js", "reel-cards.js", "sky.js", "share-card.js", "reel.js", "pill.js"],
    "sky-worker.js": ["sky.js", "sky-worker.js"],
}
PAGES = ["/city", "/report", "/track", "/scorecard", "/reel", "/memory", "/about", "/methodology", "/corrections", "/privacy", "/terms", "/moderation", "/bhopal/services"]


def load_data():
    text = (FRONTEND / "nearme-data.js").read_text(encoding="utf-8")
    data = json.loads(text.split("\nwindow.LIVABLE_NEARME=", 1)[1].rsplit(";", 1)[0])
    for k, c in data["cities"].items():
        c |= json.loads((FRONTEND / f"nearme-data/{k}.js").read_text(encoding="utf-8").split(f"cities.{k},\n", 1)[1].rsplit("\n);", 1)[0])
    answers = write_answers(load_services())
    data["cities"]["bhopal"]["guides"] = [g for g in answers if not g.get("everywhere")]
    data["guides"] = [g for g in answers if g.get("everywhere")]
    return data


def load_services():
    return json.loads((FRONTEND / "bhopal/services.json").read_text(encoding="utf-8"))


def write_answers(s):
    """Each need's answer written out in full: the authority's name, numbers and sources are stored once in services.json."""
    out = []
    for n in s["needs"]:
        if not (a := n.get("answer")):
            continue
        who = s["authorities"][a["authority"]]
        zone = [f"Call your zone’s {a['officer']}: open “Find my zone” and pick your zone."] if a.get("officer") else []
        zone_hi = [f"अपने ज़ोन के {a['officer_hi']} को कॉल करें: नीचे ज़ोन दफ्तरों की सूची में अपना ज़ोन देखें।"] if zone else []
        first = a.get("first") or [("Or c" + who["step"][1:]) if zone else who["step"]]
        g = {"id": n["id"], "title": a["title"], "short": a.get("short", who["short"]),
             "authority": a.get("who") or who["name"] + (f", {a['branch']}" if a.get("branch") else ""),
             "aka": who.get("aka"), "zoned": bool(zone), "steps": zone + first + a.get("steps", []), "phones": who["phones"],
             "escalate": a.get("next", s["next"]), "src": [s["sources"][k] for k in a["sources"]]}
        # the office a letter goes to, and the Hindi twins of what the answer card shows
        g |= {"office": who["name"] + (f", {a['branch']}" if a.get("branch") else ""), "office_hi": who["name_hi"], "sure": not a.get("who"), "title_hi": n["name_hi"], "gap_hi": a.get("gap_hi"), "escalate_hi": s["next_hi"],
              "steps_hi": zone_hi + (a.get("first_hi") or [("या " if zone else "") + who["step_hi"]] if "gap_hi" in a else []) + a.get("steps_hi", []), "authority_hi": a.get("who_hi", who["name_hi"]),
              "short_hi": a.get("short_hi", who.get("short_hi")), "aka_hi": who.get("aka_hi")}
        g["checked"] = min(x["checked"] for x in g["src"])
        if t := a.get("takes"):
            g["takes"] = {"text": t["text"], "text_hi": t["text_hi"], "label": t["label"], "src": s["sources"][t["source"]]}
        g |= {k: a[k] for k in ("tip", "tip_hi", "facts", "facts_hi", "web", "covers", "covers_hi", "coversWhy", "coversWhy_hi", "gap", "everywhere") if k in a}
        out.append({k: v for k, v in g.items() if v or k == "phones"})
    return out


def services_js(s):
    """What the page loads: names for the search, and the answers without the parts only the written pages show."""
    needs = {n["id"]: {k: v for k, v in n.items() if k not in ("id", "answer")} for n in s["needs"]}
    short = [{k: v for k, v in g.items() if k not in ("steps", "steps_hi", "gap", "gap_hi", "escalate", "escalate_hi", "title_hi", "sure")} for g in write_answers(s)]
    for g in short:
        g["src"] = [{"name": x["name"], "url": x["url"]} for x in g["src"]]
    return ("/* Built from bhopal/services.json by backend/scripts/build_site_pages.py. Do not edit. */\n"
            f"window.LIVABLE_SERVICES={json.dumps({'needs': needs, 'guides': short, 'pages': SLUG}, ensure_ascii=False, separators=(',', ':'))};\n")


def channels_js():
    """Where a complaint goes, for the complaint pages. "rules", "find" and the like are for people and the nightly check, so they stay in channels.json."""
    out = {}
    for city in ("bhopal", "dehradun"):
        c = json.loads((FRONTEND / city / "channels.json").read_text(encoding="utf-8"))
        out[city] = {k: c[k] for k in ("departments", "needs", "escalation", "check_days", "sending")}
        out[city]["sources"] = {k: {x: v[x] for x in ("name", "url", "checked")} for k, v in c["sources"].items()}
    return ("/* Built from bhopal/channels.json and dehradun/channels.json by backend/scripts/build_site_pages.py. Do not edit. */\n"
            f"window.LIVABLE_CHANNELS={json.dumps(out, ensure_ascii=False, separators=(',', ':'))};\n")


def zones_js(b, areas):
    """Who to call at each zone office, and the likely zones of a ward or PIN code, for the tracking page."""
    zones, zone_of = [s for s in b["services"] if s.get("area")], {w[0]: w[1] for w in b["wards"]["list"]}
    out = {"src": {"name": zones[0]["src"]["name"], "url": zones[0]["src"]["url"], "checked": min(s["checked"] for s in zones)},
           "ward": zone_of, "pin": {p: sorted({zone_of[w] for w in r[0]}) for p, r in areas["pins"]["list"].items()},
           "zones": {s["area"].split()[1]: [[officer(p)[1], p["n"]] for p in s["phones"]] for s in zones}}
    return ("/* Built from nearme-data/bhopal.js and nearme-areas.js by backend/scripts/build_site_pages.py. Do not edit. */\n"
            f"window.LIVABLE_ZONES={json.dumps(out, ensure_ascii=False, separators=(',', ':'))};\n")


STATUS = {"official": "An official page says so", "likely": "Likely", "unknown": "Not known yet"}


def services_page(s, data):
    pages = {g["id"] for g in data["cities"]["bhopal"]["guides"]}
    rows = []
    for x in s["services"]:
        who = s["authorities"][x["authority"]]
        call = x.get("call") or next((p["n"] for p in who.get("phones", [])), "")
        name = f'<a href="../guide/{SLUG[x["need"]]}">{esc(x["name"])}</a>' if x["need"] in pages else esc(x["name"])
        link = f'<br>{phone_a({"n": call})}' if call else ""
        ask = "Ask " if x["status"] == "unknown" else ""
        srcs = ", ".join(f'<a href="{esc(s["sources"][k]["url"])}">{esc(s["sources"][k]["name"])}</a>, checked {day(s["sources"][k]["checked"])}' for k in x["sources"])
        rows.append(f'  <tr id="{x["code"].lower()}"><td>{name}</td>'
                    f'<td>{ask}{esc(who["short"])}{", " + esc(x["branch"]) if x.get("branch") else ""}{link}</td>'
                    f'<td><b>{STATUS[x["status"]]}.</b> {esc(x["why"])}<details><summary>Sources</summary>{srcs}</details></td></tr>')
    count = {k: sum(x["status"] == k for x in s["services"]) for k in STATUS}
    body = f""" <h1>Who fixes what in Bhopal</h1>
 <p class="lede">{len(s["services"])} everyday problems, the office responsible for each, and how sure LIVABLE is.</p>
 <p>In danger? <a href="tel:112">Call 112</a> first. An official page confirms {count["official"]} of these, {count["likely"]} are likely, and for {count["unknown"]} LIVABLE has not found who is responsible.</p>
 <table class="mt-table">
  <thead><tr><th scope="col">Problem</th><th scope="col">Who to call</th><th scope="col">How we know</th></tr></thead>
  <tbody>
{chr(10).join(rows)}
  </tbody>
 </table>
 <p>“An official page says so” is about who is responsible. It does not mean LIVABLE has called the number. The same list as data: <a href="services.json">services.json</a>.</p>"""
    return list_page("bhopal/services", "Who fixes what in Bhopal: municipal corporation, electricity and more · LIVABLE",
                     "Which office handles water, garbage, electricity, roads, trees, certificates and other problems in Bhopal, with the number to call and the source.", body)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def tel(p):
    return re.sub(r"[^\d+]", "", p.get("tel") or p["n"])


# How a number is grouped for reading; the same list as GROUP in nearme.js (tests/test_around_card.py compares them)
GROUP = [(r"(1800)(\d{4})(\d{4})", r"\1 \2 \3"), (r"(1800)(\d{3})(\d{3,4})", r"\1 \2 \3"), (r"([6-9]\d{4})(\d{5})", r"\1 \2"),
         (r"(0(?:11|22|80))(\d{4})(\d{4})", r"\1 \2 \3"), (r"(0\d{3})(\d{3})(\d{4})", r"\1 \2 \3"),
         (r"910?(11|22|80)(\d{4})(\d{4})", r"+91 \1 \2 \3"), (r"910?(\d{3})(\d{3})(\d{4})", r"+91 \1 \2 \3"), (r"(\d{4})(\d{4})", r"\1 \2")]


def num(n):
    d = re.sub(r"\D", "", n)
    return next((m.expand(to) for pat, to in GROUP if (m := re.fullmatch(pat, d))), n)


def phone_a(p):
    """A number to tap: grouped for the eye, plain digits for the phone, digit by digit for a screen reader."""
    return f'<a href="tel:{esc(tel(p))}" aria-description="{" ".join(re.sub(r"[^0-9]", "", p["n"]))}">{esc(num(p["n"]))}</a>'


def called(p, calls, hi=False):
    """When LIVABLE last called this number ("calls" in nearme-data/<city>.js), or nothing."""
    c = calls.get(tel(p))
    if c and hi:
        return f', LIVABLE ने पिछली कॉल की: {day(c["called"], True)}, {"फ़ोन उठाया गया" if c["answered"] else "किसी ने नहीं उठाया"}'
    return f', last called by LIVABLE {day(c["called"])}, {"answered" if c["answered"] else "nobody answered"}' if c else ""


def phone_html(p, calls):
    return f'{phone_a(p)} ({esc(p["label"])}{called(p, calls)})'


def guides_html(city, guides, link=None, calls={}):
    """link: path to the guide/ folder; each answer with a guide then links to it"""
    out = [f' <h2>Who handles what in {esc(city)}</h2>\n <ul class="nm-pre">']
    for g in guides:
        phones = ", ".join(phone_html(p, calls) for p in g["phones"])
        srcs = ", ".join(f'<a href="{esc(x["url"])}">{esc(x["name"])}</a>' for x in g["src"])
        title = esc(g["title"]) if link is None or g["id"] not in SLUG else f'<a href="{link}guide/{SLUG[g["id"]]}">{esc(g["title"])}</a>'
        out.append(
            f'  <li><b>{title}</b>. Who handles it: {esc(g["authority"])}. {esc(g["aka"]) + " " if g.get("aka") else ""}{" ".join(esc(x) for x in g["steps"])}'
            f'{" " + phones + "." if phones else ""} If it is not fixed: {esc(g["escalate"])} Not found yet: {esc(g["gap"])}'
            f' Sources: {srcs}, checked {esc(g["checked"])}.</li>')
    out.append(" </ul>")
    return "\n".join(out)


def entries_html(data, city, base="../", only=None):
    c = data["cities"][city]
    services = c["services"] + data["national"]
    out = []
    zoned = [s for s in services if s.get("area")]
    sections = [(g["name"], [s for s in services if s["cat"] in g["cats"] and not s.get("area")]) for g in data["groups"]]
    if zoned:
        sections.append(("Area offices", zoned))
    for name, items in sections:
        if not items or only and name not in only:
            continue
        out.append(f' <h2>{esc(name)} in {esc(c["name"])}</h2>\n <ul class="nm-pre">')
        for s in items:
            phones = ", ".join(phone_html(p, c.get("calls", {})) for p in s["phones"])
            out.append(
                f'  <li><b>{esc(s["name"])}</b>{" (" + esc(s["area"]) + ")" if s.get("area") else ""}. {phones or "No verified contact found."}'
                f'{" " + esc(s["address"]) + "." if s["address"] else ""}'
                f' Source: <a href="{esc(s["src"]["url"])}">{esc(s["src"]["name"])}</a>, checked {esc(s["checked"])}.</li>')
        out.append(" </ul>")
    if guides := c.get("guides", []) + data.get("guides", []):
        out.append(guides_html(c["name"], guides, base if city == "bhopal" else None, c.get("calls", {})))
    return "\n".join(out)


def up(s, base="../"):
    """deeper folders: point relative links and files back up (CSP forbids <base>)"""
    return re.sub(r'(href|src)="(?!https?:|#|/|\.\./|data:|tel:|mailto:)(?:\./)?([^"]*)"', rf'\1="{base}\2"', s)


def head(s, title, desc, url):
    s = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*"', rf'\g<1>{esc(desc)}"', s)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*"', rf'\g<1>{esc(title)}"', s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*"', rf'\g<1>{url}"', s)
    return re.sub(r'(<link rel="canonical" href=")[^"]*"', rf'\g<1>{url}"', s)


def city_page(template, data, city):
    """nearme.html for one city, with its own title, description, address and list. Bhopal's is the home page, index.html."""
    c, home = data["cities"][city], city == "bhopal"
    name, path = c["name"], "" if home else f"nearme/{city}"
    have = [g["name"].lower() for g in data["groups"] if any(s["cat"] in g["cats"] for s in c["services"] + data["national"])]
    others = " · ".join(f'<a href="{"nearme/" if home else ""}{k}">{esc(v["name"])}</a>' for k, v in data["cities"].items() if k not in (city, "bhopal"))
    quick = f'<p><a class="btn" href="/{city}/contacts">{esc(name)} · City contacts</a></p>' if city in ("bhopal", "dehradun") else ""
    body = f"{quick}{entries_html(data, city, '' if home else '../')}\n <p>{'Other cities, in Beta' if home else 'Other cities'}: {others}</p>"
    s = head(template if home else up(template), f"Who to call in {name}: official numbers for every civic problem · LIVABLE" if home else f"{name} helpline numbers and local offices · LIVABLE",
             f"No water, power cut, garbage, broken road or an emergency in {name}: the official number to call and what to do next, with sources and dates. Free." if home else
             f"Official {', '.join(have[:-1])} and {have[-1]} numbers in {name}, each with its source and the date it was checked. Free.", f"{SITE}/{path}")
    s = swap(s, ('<body class="docpage">', f'<body class="docpage" data-city="{city}" data-base="{"" if home else "../"}"{" data-home" if home else ""}>'),
             ('<h1 id="nmTitle">What’s wrong?</h1>', f'<h1 id="nmTitle">Who to call in {esc(name)}</h1>'))
    if home:
        site = {"@type": "WebSite", "name": "LIVABLE", "url": f"{SITE}/", "inLanguage": ["en-IN", "hi-IN"], "description": "Who to call for every civic problem in Bhopal, and a public record of each one until it is fixed. Not a government website.",
                "potentialAction": {"@type": "SearchAction", "target": f"{SITE}/find?q={{search_term_string}}", "query-input": "required name=search_term_string"}}
        s = s.replace("</head>", twins("") + ld(site, *(hospital_ld(x, name) for x in c["services"] if x["cat"] == "hospital")) + "</head>", 1)
    else:
        s = re.sub(r"around-bhopal\b", f"around-{city}", s)
    s, n = re.subn(r'<div id="nm">.*?</div>', lambda _: f'<div id="nm">\n{body}\n</div>', s, count=1, flags=re.S)
    assert n == 1, "nearme.html lost its <div id=\"nm\"> placeholder"
    return s


def hindi_home(home, data):
    """hi/index.html: the home page in Hindi. Without scripts it has the emergency numbers and a guide for every kind of problem."""
    s = head(up(home), "भोपाल में किसे कॉल करें: हर समस्या का आधिकारिक नंबर · LIVABLE", "पानी नहीं, बिजली नहीं, कचरा, टूटी सड़क या इमरजेंसी: भोपाल में किस नंबर पर कॉल करें और आगे क्या करें। स्रोत और तारीख के साथ।", f"{SITE}/hi/")
    s = swap(s, *HI_SHELL, ('data-base=""', 'data-base="../"'), ("Who to call in Bhopal</h1>", "भोपाल में किसे कॉल करें</h1>"), ("Emergency: call 112</a>", "इमरजेंसी: 112 पर कॉल करें</a>"))
    guides = "".join(f'<li><a href="guide/{k}">{esc(v[1][1])}</a></li>' for k, v in GUIDES.items())
    return re.sub(r'<div id="nm">.*?</div>', lambda _: f'<div id="nm">\n<p><a class="btn" href="bhopal/contacts">भोपाल के ज़रूरी नंबर</a></p>{helplines(data, True)}\n<ul class="nm-pre">{guides}</ul>\n</div>', s, count=1, flags=re.S)


HELP_HI = {"Police (Dial 100)": "पुलिस", "Fire": "फायर", "Ambulance": "एम्बुलेंस", "Women helpline": "महिला हेल्पलाइन", "Child helpline": "चाइल्ड हेल्पलाइन", "CM Helpline": "सीएम हेल्पलाइन"}


def helplines(data, hi=False):
    """112 and the district's other emergency numbers as buttons, with their source. The CM Helpline is not an emergency number."""
    [d] = [s for s in data["cities"]["bhopal"]["services"] if s["cat"] == "emergency"]
    rows = "".join(f'<a class="btn" href="tel:{p["n"]}">{HELP_HI[p["label"]] if hi else p["label"].replace(" (Dial 100)", "")} {p["n"]}</a>' for p in d["phones"] if p["label"] != "CM Helpline")
    return (f'<p class="ar-row"><a class="btn iv" href="tel:112">{"112 पर कॉल करें" if hi else "Call 112"}</a>{rows}</p>\n  <p class="small"><a href="{esc(d["src"]["url"])}">{esc(d["src"]["name"])}</a>. '
            f'{"आधिकारिक स्रोत से, जांचा" if hi else LABELS[d["label"]] + ", checked"} {day(d["checked"], hi)}{"।" if hi else "."}</p>')


def swap(s, *pairs):
    for a, b in pairs:
        assert s.count(a) == 1, (s.count(a), a)
        s = s.replace(a, b)
    return s


def twins(path):
    """The English and Hindi versions of a page, each naming both, as search engines ask."""
    return "".join(f'<link rel="alternate" hreflang="{k}" href="{SITE}/{p}{path}">\n' for k, p in (("en", ""), ("hi", "hi/"), ("x-default", "")))


def ld(*things):
    text = json.dumps({"@context": "https://schema.org", "@graph": list(things)}, ensure_ascii=False).replace("<", "\\u003c")
    return f'<script type="application/ld+json">{text}</script>\n'


def crumbs(*steps):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i, "name": name, "item": f"{SITE}/{path}"} for i, (name, path) in enumerate(steps, 1)]}


def hospital_ld(s, city):
    """schema.org's Hospital is both a MedicalOrganization and a CivicStructure. Only what the official source prints."""
    return {"@type": "Hospital", "name": s["name"], "telephone": s["phones"][0]["n"], "areaServed": {"@type": "City", "name": city},
            **({"address": s["address"]} if s["address"] else {}), "subjectOf": {"@type": "WebPage", "name": s["src"]["name"], "url": s["src"]["url"]}}


def service_ld(g, hi):
    """Only numbers an official page prints for this office. Where the office itself is uncertain ("sure"), the markup describes its help line, not the problem."""
    def t(k):
        return hi and g.get(k + "_hi") or g[k]
    site = g["src"][0] if len(g["src"]) == 1 else next((x for x in g["src"] if "home page" in x["name"]), g["src"][0])
    who = {"@type": "GovernmentOrganization", "name": g["office_hi"] if hi else g["office"].split(",")[0]}
    return {"@type": "GovernmentService", "name": t("title") if g.get("sure") else g["phones"][0]["label_hi" if hi else "label"], "provider": who,
           "areaServed": {"@type": "City", "name": "भोपाल" if hi else "Bhopal"},
           "availableChannel": {"@type": "ServiceChannel", "servicePhone": [{"@type": "ContactPoint", "telephone": p["n"], "name": hi and p.get("label_hi") or p["label"]} for p in g["phones"]]},
           "subjectOf": {"@type": "WebPage", "name": site["name"], "url": site["url"]}}


HI_SHELL = (('<html lang="en">', '<html lang="hi">'), ('content="en_IN"', 'content="hi_IN"'), ('<nav aria-label="Skip">', '<nav aria-label="Skip" lang="en">'))

# The three things to do here: icon, address, name, what it is for. Written into every page's header and menu by shell().
FEATURES = [("ar", "", ("Around", "आस-पास"), ("Who to call, now", "किसे कॉल करें, अभी")),
            ("fx", "report", ("Fix It", "ठीक कराएं"), ("Report it with one photo", "एक फ़ोटो से बताएं")),
            ("kc", "city", ("Know Your City", "अपना शहर जानिए"), ("Air, public money, news", "हवा, सरकारी पैसा, खबरें"))]
# The footer, the same everywhere; True: the page has a Hindi twin under hi/. Everything else is one tap further, on /everything.
BAND = [("everything", ("Everything here", "यहां सब कुछ"), True), ("methodology", ("Methodology", "हम कैसे गिनते हैं"), False), ("corrections", ("Corrections", "सुधार"), False),
        ("privacy", ("Privacy", "निजता"), False), ("terms", ("Terms", "शर्तें"), False), ("about", ("About", "LIVABLE के बारे में"), False)]
# Keep the three primary actions in the bar. Everything else opens directly from Menu.
MENU = [
    (("Problems", "समस्याएं"), [
        ("track", ("Track a problem", "समस्या पर नज़र रखें"), False),
        ("guide", ("Every guide", "सभी गाइड"), True),
        ("scorecard", ("Scorecard", "स्कोरकार्ड"), False),
        ("report/bhopal/{month}", ("Monthly report", "मासिक रिपोर्ट"), False),
    ]),
    (("Bhopal", "भोपाल"), [
        ("bhopal/power-cuts", ("Power cuts", "बिजली कटौती"), True),
        ("bhopal/councillors", ("85 wards", "85 वार्ड"), True),
        ("bhopal/zones", ("21 zones", "21 ज़ोन"), True),
        ("memory", ("Upper Lake Memory", "बड़े तालाब का रिकॉर्ड"), False),
    ]),
    (("LIVABLE", "LIVABLE"), [
        ("moderation", ("What we publish", "हम क्या छापते हैं"), False),
        *BAND[1:],
    ]),
]
IN_PLACE = ("city.html", "report.html", "track.html", "month.html", "nearme.html")  # written in both languages by their own scripts


def feature(f, base, hi, here=None):
    """One feature as a link: icon, name, purpose. The other language travels in data-hi or data-en, for the pages that change language in place (LIVABLE_SAY in config.js)."""
    key, path, name, use = f

    def say(tag, pair):
        en, h = pair
        return f"<{tag}>{en}</{tag}>" if not h else f'<{tag} lang="hi" data-en="{en}">{h}</{tag}>' if hi else f'<{tag} data-hi="{h}">{en}</{tag}>'
    on = ' class="on" aria-current="page"' if here == key else ""
    return f'<a{on} href="{(base + ("hi/" if hi and not path else path) or "./") + ("?hi=1" if hi and path else "")}"><i class="ic ic-{key}" aria-hidden="true"></i><span>{say("b", name)}{say("small", use)}</span></a>'


ARROW = '<svg class="i" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 10H4M9 5l-5 5 5 5"/></svg>'


def back_to(name):
    """Where ← Back leads from a page. None: one of the three pillars, or a page that has its own."""
    hi, name = "hi/" if name.startswith("hi/") else "", name.removeprefix("hi/").removesuffix(".html")
    if name in ("index", "city", "report") or name.startswith("nearme"):
        return None
    if name in ("track", "scorecard", "month"):
        return "track" if name != "track" else "report"
    if name == "dehradun/contacts":
        return "nearme/dehradun" + ("?hi=1" if hi else "")
    if name == "memory":
        return "city"
    return hi + ("guide" if name.startswith("guide/") else "bhopal/zones" if re.match(r"bhopal/(zone-|pin/)", name) else "bhopal/councillors" if name.startswith("bhopal/ward/") else "")


def language(name, page, base, hi):
    """The switch in the header: the page's twin when it has one, the same page turned in place when its script knows both languages, nothing when there is no Hindi."""
    twin = re.search(rf'<link rel="alternate" hreflang="{"en" if hi else "hi"}" href="{SITE}/([^"]*)">', page)
    if not twin and name not in IN_PLACE and not name.startswith("nearme/"):
        return ""
    to = base + twin[1] if twin else "?hi=1"
    return f'  <a class="hb" id="hdLang" href="{to or "./"}" lang="{"en" if hi else "hi"}"{"" if twin else " data-flip"}>{"English" if hi else "हिंदी"}</a>\n'


def dated_links(groups, month):
    """Resolve the month after --fresh has saved its snapshot, never at import."""
    return [(heading, [(path.replace("{month}", month), label, twin) for path, label, twin in items])
            for heading, items in groups]


def shell(name, page, month):
    """The header with the three features and the grouped menu, and the footer links, the same on every page."""
    if '<header class="hd"' not in page:
        return page
    base = re.search(r'<a class="brand" href="([^"]*)"', page)[1].removeprefix("./")
    hi = '<html lang="hi">' in page
    here = "fx" if name in ("report.html", "track.html", "month.html", "scorecard.html") else "kc" if name in ("city.html", "memory.html", "dehradun/city.html", "hi/dehradun/city.html") or name.startswith(("bhopal/", "hi/bhopal/")) else "ar" if name.startswith(("nearme", "guide", "hi/guide", "find")) or name in ("index.html", "hi/index.html") else ""

    def small(links):
        return "".join(f'<a href="{base}{"hi/" if hi and twin else ""}{x}{"?hi=1" if hi and x == "track" else ""}"' + (f">{h}</a>" if hi else f' data-hi="{h}">{en}</a>') for x, (en, h), twin in links)
    nav = "".join(feature(f, base, hi, here) for f in FEATURES)
    if name == "city.html":
        nav = nav.replace('<a href="./">', '<a data-around href="./">', 1)
    if name.startswith("nearme/") and name.endswith(".html"):
        slug = name.split("/")[-1][:-5]
        nav = nav.replace(f'href="{base}city"', f'href="{base}city?city={slug}"')
    if name.endswith("dehradun/city.html"):
        url = base + "city?city=dehradun" + ("&amp;hi=1" if hi else "")
        nav = nav.replace(f'href="{base}city{"?hi=1" if hi else ""}"', f'href="{url}"')
        page = page.replace(f'href="{base}city#news"', f'href="{url}#news"')
    groups = "".join(f'<div><h2>{h}</h2>{small(links)}</div>' if hi else
                     f'<div><h2 data-hi="{h}">{en}</h2>{small(links)}</div>' for (en, h), links in dated_links(MENU, month))
    label = 'मेन्यू' if hi else '<span data-hi="मेन्यू">Menu</span>'
    directory = base + ("hi/" if hi else "") + "everything"
    sos = '<span class="w">इमरजेंसी </span>112' if hi else '<span class="w" data-hi="इमरजेंसी ">Emergency </span>112'
    top = (f'  <nav class="nav" aria-label="Main">{nav}</nav>\n  <div class="hx">\n{language(name, page, base, hi)}  <a class="hb sos" href="tel:112">{sos}</a>\n  </div>\n'
           f'  <a class="hb menu-link" href="{directory}">{label}</a>\n'
           f'  <button type="button" class="hb menu-button" popovertarget="mn">{label}</button>\n'
           f'  <nav class="mn" id="mn" popover aria-label="{"मेन्यू" if hi else "Menu"}">{groups}{small(BAND[:1])}</nav>\n')
    page, n = re.subn(r'(<header class="hd".*?<a class="brand"[^\n]*\n).*?( </div>\n</header>)', lambda m: m[1] + top + m[2], page, count=1, flags=re.S)
    assert n == 1, name
    if name.endswith("/contacts.html") or name == "nearme/dehradun.html":
        city = "dehradun" if "dehradun" in name else "bhopal"
        page = page.replace(f'href="{base}report{"?hi=1" if hi else ""}"', f'href="{base}report?city={city}{"&amp;hi=1" if hi else ""}"', 1)
    if name.endswith(("dehradun/contacts.html", "dehradun/city.html")):
        dest = base + "nearme/dehradun" + ("?hi=1" if hi else "")
        page = re.sub(r'(<nav class="nav"[^>]*><a[^>]*href=")[^"]*', lambda m: m[1] + dest, page, count=1)
    band = small(BAND)
    say = (f'LIVABLE एक स्वतंत्र नागरिक मंच है, सरकार नहीं। <a href="mailto:{MAIL}">संपर्क करें</a>' if hi else
           f'<span data-hi="LIVABLE एक स्वतंत्र नागरिक मंच है, सरकार नहीं।">LIVABLE is an independent civic platform, not the government.</span> <a href="mailto:{MAIL}" data-hi="संपर्क करें">Contact us</a>')
    page, n = re.subn(r'<footer.*?</footer>', lambda _: f'<footer>\n <div class="wrap">\n  <nav class="map" aria-label="Site map">{band}</nav>\n  <p class="gov">{say}</p>\n </div>\n</footer>', page, count=1, flags=re.S)
    assert n == 1 or "<footer" not in page, f"{name}: the footer was not found"
    if (back := back_to(name)) is not None:  # a link first; pill.js goes back in the phone's own history when the visitor came from another page here
        page = re.sub(r' <p class="bk">.*?</p>\n', "", page)
        words = "वापस" if hi else "Back"
        page, n = re.subn(r'(<main id="main"[^>]*>\n)', lambda m: f'{m[1]} <p class="bk"><a class="btn" href="{base + back or "./"}">{ARROW}<span{"" if hi else ' data-hi="वापस"'}>{words}</span></a></p>\n', page, count=1)
        assert n == 1, name
    # Cloudflare otherwise replaces every address with "[email protected]", which only JavaScript turns back
    page = re.sub(r"<!--/?email_off-->\n?", "", page)
    return re.sub(r"(<body[^>]*>\n?)", r"\1<!--email_off-->\n", page, count=1).replace("</body>", "<!--/email_off-->\n</body>", 1)


ROLE_HI = {"Zonal officer": "ज़ोन अधिकारी", "Sanitation and garbage in-charge (AHO)": "सफाई और कचरा प्रभारी (AHO)", "Water works and sewage, assistant engineer": "जल और सीवेज, सहायक यंत्री"}


def load_areas():
    text = (FRONTEND / "nearme-areas.js").read_text(encoding="utf-8")
    return json.loads(text.split("window.LIVABLE_AREAS=", 1)[1].rsplit(";", 1)[0])["bhopal"]


def hindi_part(names):
    """The Hindi spelling in "arera | अरेरा कॉलोनी" or "Arera Colony · अरेरा कालोनी", if there is one."""
    return next((x.strip() for x in re.split(r"[|·]", names) if re.search("[ऀ-ॿ]", x)), "")


def officer(p):
    """(job, name) from a directory line such as "Zonal officer, श्री ..."."""
    return re.split(r", (?=श्री|श्रीमती|सुश्री|डॉ)", p["label"], maxsplit=1)


def officers(s, calls, hi=False):
    """The rows of a zone office's officers, from the corporation's directory."""
    rows = []
    for p in s["phones"]:
        role, name = officer(p)
        rows.append(f'<tr><td>{esc(ROLE_HI[role] if hi else role)}</td><td lang="hi">{esc(name)}</td><td>{phone_a(p)}{called(p, calls, hi)}</td></tr>')
    return "".join(rows)


def share(text, path, hi=False):
    """A button that opens WhatsApp with this page's own words and address. The reader picks who gets it."""
    return f'<a class="btn" href="https://wa.me/?text={quote(f"{text} {SITE}/{path}")}" target="_blank" rel="noopener">{"WhatsApp पर भेजें" if hi else "Share on WhatsApp"}</a>'


def other_language(path, hi):
    """The link to the same page in the other language. path: the English address; both pages are at the same depth below their language."""
    up1 = "../" * (path.count("/") + hi)
    return f'<a href="{up1}{"" if hi else "hi/"}{path}" hreflang="{"en" if hi else "hi"}" lang="{"en" if hi else "hi"}">{"This page in English" if hi else "यह पेज हिंदी में"}</a>'


def zone_page(data, areas, s, hi):
    """One zone office: its officers from the corporation's directory, then its wards, colonies and PIN codes, which are likely and say so."""
    def t(en, h):
        return h if hi else en
    b, n = data["cities"]["bhopal"], int(s["area"].split()[1])
    w, calls, path = b["wards"], b.get("calls", {}), f"bhopal/zone-{n}"
    zone_of = {x[0]: x[1] for x in w["list"]}
    mine = [x for x in w["list"] if x[1] == n]
    wards = ", ".join(f'<a href="ward/{x[0]}">{x[0]} {esc(t(x[2], hindi_part(x[2]) or x[2]))}</a>' for x in mine)

    def split(rows):  # (all in this zone, partly in it), from [name, wards, 1 if part lies outside the city's wards]
        hit = [(name, {zone_of[x] for x in ws} == {n} and not out) for name, ws, out in rows if n in {zone_of[x] for x in ws}]
        return [", ".join(f'<a href="pin/{x}">{x}</a>' if x in pin["list"] else esc(x) for x, whole in hit if whole == k) for k in (True, False)]

    col, pin = areas["colonies"], areas["pins"]
    near = []
    for title, rows in ((t("Colonies", "कॉलोनियां"), [(t(r[0], hindi_part(r[1]) or r[0]), r[2], len(r) > 4) for r in col["list"]]),
                        (t("PIN codes", "पिन कोड"), [(k, r[0], len(r) > 1) for k, r in sorted(pin["list"].items())])):
        whole, part = split(rows)
        text = [t(f"Likely in this zone: {whole}.", f"संभवतः इसी ज़ोन में: {whole}।")] if whole else []
        text += [t(f"Only partly in it, so ask first: {part}.", f"सिर्फ कुछ हिस्सा इसमें, इसलिए पहले पूछें: {part}।")] if part else []
        near.append(f' <h2>{title}</h2>\n <p>{" ".join(text) or t("None of the areas LIVABLE has mapped falls here yet.", "LIVABLE ने अब तक जो इलाके मिलाए हैं, उनमें से कोई इस ज़ोन में नहीं है।")}</p>')
    others = ", ".join(f'<a href="zone-{k}">{k}</a>' for k in range(1, 22) if k != n)
    x = b["next"]
    body = f""" <p class="small"><a href="{t("../", "../")}">LIVABLE</a> › <a href="zones">{t("Bhopal zone offices", "भोपाल के ज़ोन दफ्तर")}</a> › {t("Zone", "ज़ोन")} {n}</p>
 <h1>{t(f"Bhopal Zone {n} office", f"भोपाल ज़ोन {n} कार्यालय")}</h1>
 <p class="lede">{t(f"Who to call in Zone {n} of Bhopal Municipal Corporation.", f"भोपाल नगर निगम के ज़ोन {n} में किसे कॉल करें।")}</p>
 <table class="mt-table">
  <thead><tr><th scope="col">{t("Job", "काम")}</th><th scope="col">{t("Officer", "अधिकारी")}</th><th scope="col">{t("Phone", "फ़ोन")}</th></tr></thead>
  <tbody>{officers(s, calls, hi)}</tbody>
 </table>
 <h2>{t("Nobody answers?", "कोई नहीं उठाता?")}</h2>
 <p>{t("Call the city-wide number,", "पूरे शहर का नंबर:")} <a href="tel:155304" aria-description="1 5 5 3 0 4">155304</a>{t(f'. Still not fixed? Call the CM Helpline, {phone_a(x)}, open {x["hours"]}.', f'। फिर भी ठीक न हो तो सीएम हेल्पलाइन: {phone_a(x)}, {x["hours_hi"]}।')}</p>
 <h2>{t("Address", "पता")}</h2>
 <p>{esc(s["address"]) or t("LIVABLE hasn’t found this yet. The corporation’s directory prints names and numbers for zone offices, but no address. Call before you go.", "LIVABLE को यह अभी नहीं मिला। निगम की डायरेक्टरी में ज़ोन दफ्तरों के नाम और नंबर हैं, पता नहीं। जाने से पहले कॉल करें।")}</p>
 <h2>{t("Wards", "वार्ड")}</h2>
 <p>{t("Likely", "संभावित")}: {wards}{t(".", "।")}</p>
{chr(10).join(near)}
 <h2>{t("What do you need?", "क्या काम है?")}</h2>
 <p>{guide_links("../guide/", hi, b)}{t(".", "।")}</p>
 <h2>{t("How we know", "हमें कैसे पता")}</h2>
 <p>{t("Names and numbers", "नाम और नंबर")}: <a href="{esc(s["src"]["url"])}">{esc(s["src"]["name"])}</a>. {t(LABELS[s["label"]], "आधिकारिक स्रोत से")}, {t("checked", "जांचा")} {day(s["checked"], hi)}{t(".", "।")}</p>
 <p>{t("Wards", "वार्ड")}: <a href="{esc(w["src"]["url"])}">{esc(w["src"]["name"])}</a>{t(f", about the list the council passed in 2022. {LABELS[w['label']]}, checked {day(w['checked'])}. The corporation has not confirmed it, so ask first.", f"। यह परिषद की 2022 की सूची पर है। स्वतंत्र रिपोर्ट, जांचा {day(w['checked'], True)}। निगम ने इसकी पुष्टि नहीं की है, इसलिए पहले पूछें।")}</p>
 <p>{t("Colonies and PIN codes: worked out by LIVABLE by laying", "कॉलोनी और पिन कोड: LIVABLE ने")} <a href="{esc(col["src"]["url"])}">OpenStreetMap</a>{t(" outlines and", " की सीमाओं और")} <a href="{esc(pin["src"]["url"])}">{t("post office areas", "डाकघर क्षेत्रों")}</a>{t(" on", " को")} <a href="{esc(areas["wardmap"]["url"])}">{t(esc(areas["wardmap"]["name"]), "BMC के पुराने वार्ड नक्शे (DataMeet)")}</a>{t(f", checked {day(col['checked'])}. Only the 50 biggest colonies are on this list.", f" पर रखकर निकाला है, जांचा {day(col['checked'], True)}। इस सूची में सिर्फ 50 सबसे बड़ी कॉलोनियां हैं।")}</p>
 <p>{t("Other zones", "दूसरे ज़ोन")}: {others}{t(".", "।")}</p>
 <p><a href="{t("../hi/bhopal/", "../../bhopal/")}zone-{n}" hreflang="{t("hi", "en")}" lang="{t("hi", "en")}">{t("यह पेज हिंदी में", "This page in English")}</a></p>"""
    first = s["phones"][0]["n"]
    nums = ", ".join(str(x[0]) for x in mine)
    out = list_page(t("", "hi/") + path, t(f"Bhopal Zone {n} office: phone numbers, wards and PIN codes · LIVABLE", f"भोपाल ज़ोन {n} कार्यालय: फ़ोन नंबर, वार्ड और पिन कोड · LIVABLE"),
                    t(f"Bhopal Municipal Corporation Zone {n}: call the zonal officer on {first}. Garbage and water officers, likely wards ({nums}) and PIN codes.",
                      f"भोपाल नगर निगम ज़ोन {n}: ज़ोन अधिकारी {first}। सफाई और पानी के अधिकारी, संभावित वार्ड ({nums}), कॉलोनियां और पिन कोड।"), body)
    office = {"@type": "GovernmentOffice", "name": t(f"Bhopal Municipal Corporation, Zone {n}", f"नगर पालिक निगम, भोपाल, ज़ोन {n}"), "telephone": first,
              "parentOrganization": {"@type": "GovernmentOrganization", "name": t("Bhopal Municipal Corporation", "नगर पालिक निगम, भोपाल")}, "subjectOf": {"@type": "WebPage", "name": s["src"]["name"], "url": s["src"]["url"]}}
    out = out.replace("</head>", twins(path) + ld(office, crumbs(("LIVABLE", ""), (t("Bhopal zone offices", "भोपाल के ज़ोन दफ्तर"), "bhopal/zones"), (t(f"Zone {n}", f"ज़ोन {n}"), t("", "hi/") + path))) + "</head>", 1)
    return swap(out, *HI_SHELL) if hi else out


def area_names(b, areas):
    """[(name, its spellings, its wards)]: what a headline must name to be shown on a ward's page. Wards named after a person have no spellings, so they match nothing by themselves."""
    vague = {"bhel", "भेल"}  # in a headline this is the company
    rows = [(w[2].split(" · ")[0], w[3], [w[0]]) for w in b["wards"]["list"] if w[3]] + [(c[0], f"{c[0]} | {c[1]}", c[2]) for c in areas["colonies"]["list"]]
    return [(name, [x for x in spell.split(" | ") if x not in vague], wards) for name, spell, wards in rows]


def area_sources(b, areas, hi=False):
    """Where the ward, zone and PIN links come from, the same words on every ward and PIN page."""
    w, pin, m, (p, seen) = b["wards"], areas["pins"], areas["wardmap"], next((s["src"], s["checked"]) for s in b["services"] if s.get("area") == "Zone 1")
    names, url, checked = councillors()
    if hi:
        return f""" <h2>यह जानकारी कहां से है</h2>
 <p>पार्षद: <a href="{esc(url)}">भोपाल नगर निगम की पार्षद सूची</a>। आधिकारिक स्रोत से, जांचा {day(checked, True)}। ज़ोन अधिकारी: <a href="{esc(p["url"])}">{esc(p["name"])}</a>। आधिकारिक स्रोत से, जांचा {day(seen, True)}।</p>
 <p>वार्ड किस ज़ोन में है: <a href="{esc(w["src"]["url"])}">{esc(w["src"]["name"])}</a>। स्वतंत्र रिपोर्ट, जांचा {day(w["checked"], True)}। निगम ने इसकी पुष्टि नहीं की है, इसलिए पहले पूछें।</p>
 <p>पिन कोड और कॉलोनी: LIVABLE ने <a href="{esc(areas["colonies"]["src"]["url"])}">OpenStreetMap</a> की सीमाओं और <a href="{esc(pin["src"]["url"])}">डाकघर क्षेत्रों</a> को <a href="{esc(m["url"])}">BMC के पुराने वार्ड नक्शे (DataMeet)</a> पर रखकर निकाला है, जांचा {day(pin["checked"], True)}। संभावित, आधिकारिक नहीं।</p>"""
    return f""" <h2>Where this comes from</h2>
 <p>Councillors: <a href="{esc(url)}">Bhopal Municipal Corporation, corporators list</a>. {LABELS["officially_reported"]}, checked {day(checked)}. Zone officers: <a href="{esc(p["url"])}">{esc(p["name"])}</a>. {LABELS["officially_reported"]}, checked {day(seen)}.</p>
 <p>Which zone a ward is in: <a href="{esc(w["src"]["url"])}">{esc(w["src"]["name"])}</a>. {LABELS[w["label"]]}, checked {day(w["checked"])}. The corporation has not confirmed it, so ask first.</p>
 <p>PIN codes and colonies: worked out by LIVABLE by laying <a href="{esc(pin["src"]["url"])}">post office areas</a> and <a href="{esc(areas["colonies"]["src"]["url"])}">OpenStreetMap</a> outlines on <a href="{esc(m["url"])}">{esc(m["name"])}</a>, checked {day(pin["checked"])}. Likely, not official.</p>"""


def area_page(path, hi, title, desc, name, h1, lede, qa, below, office, trail, sent, attrs=""):
    """A ward or PIN page. path: its English address. qa: (question, answer HTML), shown as headings. sent: the words of the WhatsApp message.
    No FAQPage data: Google stopped showing FAQ results in May 2026."""
    here, root = ("hi/" if hi else "") + path, "../../../" if hi else "../../"
    offices, home = "भोपाल के ज़ोन दफ्तर" if hi else "Bhopal zone offices", "../../"
    body = (f' <p class="small"><a href="{home}">LIVABLE</a> › <a href="{home}bhopal/zones">{offices}</a> › {esc(name)}</p>\n <h1>{esc(h1)}</h1>\n <p class="lede">{lede}</p>\n <p>{share(sent, here, hi)}</p>\n'
            + "\n".join(f" <h2>{esc(q)}</h2>\n <p>{a}</p>" for q, a in qa) + f"\n{below}\n <p>{other_language(path, hi)}</p>")
    s = list_page(here, title, desc, body).replace('<main id="main" class="wrap doc">', f'<main id="main" class="wrap doc"{attrs}>', 1)
    tags = f'<link rel="stylesheet" href="{root}civic.css">\n<script src="{root}config.js" defer></script>\n<script src="{root}councillors.js" defer></script>\n'
    city = "भोपाल" if hi else "Bhopal"
    place = {"@type": "AdministrativeArea", "name": f"{name}, {city}", "containedInPlace": {"@type": "City", "name": city}}
    s = s.replace("</head>", tags + twins(path) + ld(place, *office, crumbs(("LIVABLE", ""), (offices, "bhopal/zones"), (trail, here))) + "</head>", 1)
    return swap(s, *HI_SHELL) if hi else s


def office_ld(n, s, hi=False):
    return {"@type": "GovernmentOffice", "name": f"नगर पालिक निगम, भोपाल, ज़ोन {n}" if hi else f"Bhopal Municipal Corporation, Zone {n}", "telephone": s["phones"][0]["n"],
            "parentOrganization": {"@type": "GovernmentOrganization", "name": "नगर पालिक निगम, भोपाल" if hi else "Bhopal Municipal Corporation"}, "url": f"{SITE}/{'hi/' if hi else ''}bhopal/zone-{n}"}


def area_pages(data, areas, hi=False):
    """bhopal/ward/<1-85> and bhopal/pin/<pin>, or their Hindi twins under hi/. The Hindi reuses the words of the zone pages; a fluent reader has not checked it yet."""
    def t(en, h):
        return h if hi else en
    b = data["cities"]["bhopal"]
    names, calls, x = councillors()[0], b.get("calls", {}), b["next"]
    zones = {int(s["area"].split()[1]): s for s in b["services"] if s.get("area")}
    zone_of, ward_name = {w[0]: w[1] for w in b["wards"]["list"]}, {w[0]: t(w[2], hindi_part(w[2]) or w[2]) for w in b["wards"]["list"]}
    pins, colonies = areas["pins"]["list"], [[t(c[0], hindi_part(c[1]) or c[0]), *c[1:]] for c in areas["colonies"]["list"]]
    note, stop, W, Z = area_sources(b, areas, hi), t(".", "।"), t("Ward", "वार्ड"), t("Zone", "ज़ोन")
    ask = t("so check your own address: ", "इसलिए अपना पता देखकर मिलाएं: ")
    fixes = guide_links("../../guide/", hi, b)
    all_city = '<a href="tel:155304" aria-description="1 5 5 3 0 4">155304</a>'
    city_line = t(f'Call the city-wide number, {all_city}. Still not fixed? Call the CM Helpline, {phone_a(x)}, open {x["hours"]}.',
                  f'पूरे शहर का नंबर: {all_city}। फिर भी ठीक न हो तो सीएम हेल्पलाइन: {phone_a(x)}, {x["hours_hi"]}।')
    nobody = t("What if nobody answers?", "कोई न उठाए तो?")

    def person(n):
        return f'{esc(names[n - 1][1])}' if hi else f'{esc(names[n - 1][0])} (<span lang="hi">{esc(names[n - 1][1])}</span>)'

    def lists(where):
        return f""" <h2 id="fixit">{t(f"Open cases in {where}", f"{where} की खुली शिकायतें")}</h2>
 <div id="areaOpen"></div>
 <h2>{t("In the news", "खबरों में")}</h2>
 <ol class="chg" id="areaNews"></ol>
 <h2>{t("What do you need?", "क्या काम है?")}</h2>
 <p>{fixes}{stop}</p>"""
    out, root = {}, t("", "hi/")
    for n, z in zone_of.items():
        s, first = zones[z], zones[z]["phones"][0]
        mine = sorted(p for p, r in pins.items() if n in r[0])
        whole = [c[0] for c in colonies if c[2] == [n] and len(c) < 5]
        part = [c[0] for c in colonies if n in c[2] and c[0] not in whole]
        links = ", ".join(f'<a href="../pin/{p}">{p}</a>' for p in mine)
        pin_text = (t("Likely ", "संभावित: ") if len(mine) == 1 else t("It crosses more than one, ", "यह एक से ज़्यादा पिन कोड में आता है, ") + ask) + links + stop if mine else t("LIVABLE could not match a PIN code to this ward.", "LIVABLE इस वार्ड से कोई पिन कोड नहीं मिला पाया।")
        near = (t(f"Likely in this ward: {esc(', '.join(whole))}. ", f"संभवतः इसी वार्ड में: {esc(', '.join(whole))}। ") if whole else "") + (t(f"Partly in it, so ask first: {esc(', '.join(part))}. ", f"सिर्फ कुछ हिस्सा इसमें, इसलिए पहले पूछें: {esc(', '.join(part))}। ") if part else "")
        near += t("Only the 50 biggest colonies are on this list.", "इस सूची में सिर्फ 50 सबसे बड़ी कॉलोनियां हैं।") if near else t("None of the 50 biggest colonies LIVABLE has mapped falls in this ward.", "LIVABLE ने जो 50 सबसे बड़ी कॉलोनियां मिलाई हैं, उनमें से कोई इस वार्ड में नहीं है।")
        who = t(names[n - 1][0].title(), names[n - 1][1])
        out[f"{root}bhopal/ward/{n}.html"] = area_page(
            f"bhopal/ward/{n}", hi, t(f"Bhopal Ward {n} councillor, zone office and PIN code · LIVABLE", f"भोपाल वार्ड {n}: पार्षद, ज़ोन दफ्तर और पिन कोड · LIVABLE"),
            t(f"Bhopal ward {n}: councillor {who}, likely Zone {z} office ({num(first['n'])}), PIN code, and the problems open there.",
              f"भोपाल वार्ड {n}: पार्षद {who}, संभावित ज़ोन {z} दफ्तर ({num(first['n'])}), पिन कोड और वहां की खुली शिकायतें।"),
            f"{W} {n}", t(f"Ward {n}, Bhopal", f"वार्ड {n}, भोपाल"), t(f"{esc(ward_name[n])}. Councillor, zone office and PIN code, each with its source.", f"{esc(ward_name[n])}। पार्षद, ज़ोन दफ्तर और पिन कोड, हर एक अपने स्रोत के साथ।"),
            [(t(f"Who is the councillor of Ward {n}?", f"वार्ड {n} के पार्षद कौन हैं?"),
              t(f'{person(n)}. For a phone number, open <a href="{esc(councillors()[1])}">the corporation’s own list</a>. A councillor does not run the department that fixes a problem.',
                f'{person(n)}। फ़ोन नंबर के लिए <a href="{esc(councillors()[1])}">निगम की अपनी सूची</a> खोलें। समस्या ठीक करने वाला विभाग पार्षद नहीं चलाते।')),
             (t(f"Which zone office serves Ward {n}?", f"वार्ड {n} किस ज़ोन दफ्तर में आता है?"),
              t(f'Likely <a href="../zone-{z}">Zone {z}</a>. Zonal officer: {phone_a(first)}{called(first, calls)}.', f'संभवतः <a href="../zone-{z}">ज़ोन {z}</a>। ज़ोन अधिकारी: {phone_a(first)}{called(first, calls, True)}।')),
             (t(f"What is the PIN code of Ward {n}?", f"वार्ड {n} का पिन कोड क्या है?"), pin_text),
             (nobody, city_line)],
            f""" <h2>{t(f"Officers of Zone {z}", f"ज़ोन {z} के अधिकारी")}</h2>
 <table class="mt-table">
  <thead><tr><th scope="col">{t("Job", "काम")}</th><th scope="col">{t("Officer", "अधिकारी")}</th><th scope="col">{t("Phone", "फ़ोन")}</th></tr></thead>
  <tbody>{officers(s, calls, hi)}</tbody>
 </table>
 <h2>{t("Colonies", "कॉलोनियां")}</h2>
 <p>{near}</p>
{lists(f"{W} {n}")}
 <p>{t("Next wards", "पास के वार्ड")}: {", ".join(f'<a href="{k}">{k}</a>' for k in (n - 1, n + 1) if k in zone_of)}{stop} <a href="../councillors">{t("All 85 wards", "सभी 85 वार्ड")}</a>{stop}</p>
{note}""", [office_ld(z, s, hi)], f"{W} {n}",
            t(f"Ward {n}, Bhopal: councillor {who}, likely Zone {z} office {num(first['n'])}. Who to call and what is still open:", f"वार्ड {n}, भोपाल: पार्षद {who}, संभावित ज़ोन {z} दफ्तर {num(first['n'])}। किसे कॉल करें और क्या अब भी खुला है:"),
            f' data-ward="{n}"')
    for pin, r in sorted(pins.items()):
        zs = sorted({zone_of[w] for w in r[0]})
        rows = "".join(f'<tr><td><a href="../ward/{w}">{w}. {esc(ward_name[w])}</a></td><td>{person(w)}</td><td><a href="../zone-{zone_of[w]}">{Z} {zone_of[w]}</a></td></tr>' for w in r[0])
        offices = "; ".join(f'<a href="../zone-{z}">{Z} {z}</a>, {phone_a(zones[z]["phones"][0])}' for z in zs)
        one, some, more = len(r[0]) == 1, ", ".join(map(str, r[0][:8])), len(r[0]) > 8
        links = ", ".join(f'<a href="../ward/{w}">{w}</a>' for w in r[0])
        out[f"{root}bhopal/pin/{pin}.html"] = area_page(
            f"bhopal/pin/{pin}", hi, t(f"PIN code {pin} Bhopal: ward, councillor and zone office · LIVABLE", f"पिन कोड {pin} भोपाल: वार्ड, पार्षद और ज़ोन दफ्तर · LIVABLE"),
            t(f"{pin} in Bhopal: likely ward{'' if one else 's'} {some}{' and more' if more else ''}, with councillors and the zone office numbers to call.",
              f"भोपाल का {pin}: संभावित वार्ड {some}{' और अन्य' if more else ''}, पार्षदों के नाम और ज़ोन दफ्तर के नंबर।"),
            t(f"PIN {pin}", f"पिन {pin}"), t(f"PIN code {pin}, Bhopal", f"पिन कोड {pin}, भोपाल"), t(f"Which ward and zone office serve {pin}, and who to call.", f"{pin} किस वार्ड और ज़ोन दफ्तर में आता है, और किसे कॉल करें।"),
            [(t(f"Which ward is {pin} in?", f"{pin} किस वार्ड में है?"),
              (t(f'Likely <a href="../ward/{r[0][0]}">Ward {r[0][0]}</a>.', f'संभवतः <a href="../ward/{r[0][0]}">वार्ड {r[0][0]}</a>।') if one else t(f"It crosses {len(r[0])} wards, ", f"यह {len(r[0])} वार्डों में फैला है, ") + ask + links + stop)
              + (t(" Part of this PIN code is outside the city’s wards.", " इस पिन कोड का कुछ हिस्सा शहर के वार्डों से बाहर है।") if len(r) > 1 else "")),
             (t(f"Which municipal zone office serves {pin}?", f"{pin} में नगर निगम का कौन सा ज़ोन दफ्तर है?"), (t("Likely ", "संभवतः ") if len(zs) == 1 else t("It depends on your ward: ", "यह आपके वार्ड पर निर्भर है: ")) + offices + stop),
             (nobody, city_line)],
            f""" <h2>{t(f"Wards and councillors in {pin}", f"{pin} के वार्ड और पार्षद")}</h2>
 <table class="mt-table">
  <thead><tr><th scope="col">{W}</th><th scope="col">{t("Councillor", "पार्षद")}</th><th scope="col">{t("Likely zone", "संभावित ज़ोन")}</th></tr></thead>
  <tbody>{rows}</tbody>
 </table>
{lists(pin)}
 <p>{t("Other PIN codes", "दूसरे पिन कोड")}: {", ".join(f'<a href="{p}">{p}</a>' for p in sorted(pins) if p != pin)}{stop}</p>
{note}""", [office_ld(z, zones[z], hi) for z in zs], pin,
            t(f"PIN code {pin}, Bhopal: its wards, councillors and zone office numbers:", f"पिन कोड {pin}, भोपाल: वार्ड, पार्षद और ज़ोन दफ्तर के नंबर:"), f' data-pin="{pin}"')
    return out


def day(v, hi=False):
    y, m, d = v.split("-")
    if hi:
        return f"{int(d)} {MON_HI[int(m) - 1]} {y}"
    return f"{int(d)} {MON[int(m) - 1]} {y}"


def memory_page(html_now):
    """memory.html with the timeline written into it, so it needs no script and nothing moves while it loads."""
    text = (FRONTEND / "memory-data.js").read_text(encoding="utf-8")
    d = json.loads(text.rsplit("window.LIVABLE_MEMORY=", 1)[1].rstrip().rstrip(";"))
    [t] = d["timelines"]  # shortcut: one timeline, one page; give each its own page when a second is researched
    when = {e["id"]: e["when"] for e in t["entries"]}

    def lab(v):
        return f'<span class="lab {esc(v)}">{esc(LABELS[v])}</span>'

    def srcs(items):
        return "".join(f'<li><a href="{esc(s["url"])}" rel="noopener" target="_blank">{esc(s["name"])}</a>, '
                       f'published {day(s["published"])}, checked {day(s["checked"])}</li>' for s in items)

    def refs(ids):
        return ", ".join(f'<a href="#e-{esc(x)}">{esc(when[x])}</a>' for x in ids)

    def order(e):  # a span ("1995/2025") sorts by its end; a month without a day sorts at the month's end
        k = e["event_date"].split("/")[-1]
        return k + "-99" if len(k) == 7 else k

    estimate = ' <span class="lab none" title="Worked out from satellite pictures, not measured on the ground">Estimate</span>'
    entries = "\n".join(
        f'  <li class="mem-e" id="e-{esc(e["id"])}">\n'
        f'   <p class="mem-when"><strong>{esc(e["when"])}</strong> <span class="small">· reported {day(e["report_date"])}</span> {lab(e["label"])}{estimate if e.get("estimate") else ""}</p>\n'
        f'   <h3>{esc(e["title"])}</h3>\n   <p>{esc(e["body"])}</p>\n'
        f'   <details><summary>Sources ({len(e["sources"])})</summary><ul class="small">{srcs(e["sources"])}</ul></details>\n  </li>'
        for e in sorted(t["entries"], key=order))
    unresolved = "\n".join(f'  <li><p><strong>{esc(o["title"])}</strong> {lab(o["label"])}</p><p>{esc(o["body"])} <span class="small">See {refs(o["refs"])}.</span></p></li>'
                           for o in t["open"])
    questions = "\n".join(f'  <li><p class="small">To: {esc(q["to"])}</p><p>{esc(q["ask"])}</p><p class="small">Background: {refs(q["refs"])}'
                          f'{" · " + esc(q["care"]) if q.get("care") else ""}</p></li>' for q in t["questions"])
    body = f"""
 <p class="lede">{esc(t["lede"])}</p>
 <p class="small mem-scope">{esc(t["scope"])} Each entry shows when it happened and, separately, when it was reported. Most rest on one newspaper report, so they are labelled Unconfirmed: read them as “reported by”, not as fact. See <a href="methodology">how labels work</a>.</p>
 <h2>Timeline</h2>
 <ol class="mem-tl">
{entries}
 </ol>
 <h2>Still unresolved</h2>
 <p class="small">Last checked by LIVABLE on {day(d["checked"])}.</p>
 <ul class="mem-open">
{unresolved}
 </ul>
 <h2>Questions you can ask</h2>
 <p>{esc(t["how_to_ask"])}</p>
 <ul class="small">{srcs(t["how_to_ask_sources"])}</ul>
 <ol class="mem-q">
{questions}
 </ol>
 <p class="small">These are drafts, not claims. If you file one and get an answer, LIVABLE would like to add it to this record; see <a href="corrections">Corrections</a> for how to reach us.</p>
"""
    s, n = re.subn(r'<div id="mem">.*?</div>', lambda _: f'<div id="mem">{body}</div>', html_now, count=1, flags=re.S)
    assert n == 1 and f"<h1>{esc(t['title'])}</h1>" in s, "memory.html lost its #mem block, or its heading differs from memory-data.js"
    return s


def list_page(path, title, desc, body):
    """A plain list in the shell of about.html; no script."""
    s = up((FRONTEND / "about.html").read_text(encoding="utf-8"), "../" * path.count("/")).replace(' aria-current="page"', "")
    s, n = re.subn(r'(<main id="main" class="wrap doc">).*?(</main>)', lambda m: f"{m[1]}\n{body}\n{m[2]}", s, count=1, flags=re.S)
    assert n == 1, "about.html lost its <main>"
    return head(s, title, desc, f"{SITE}/{path}")


def with_civic(page):
    """The councillors page also shows what is open in each ward (wards.js), once complaints are open."""
    tags = "".join(f'<script src="../{f}" defer></script>\n' for f in ("config.js", "councillors.js"))
    return page.replace("</head>", f'<link rel="stylesheet" href="../civic.css">\n{tags}</head>', 1)


def councillors():
    """[(English, Hindi)] in ward order, the corporation's list page, and the day it was checked."""
    text = (FRONTEND / "representatives-data.js").read_text(encoding="utf-8")
    local = re.search(r"\n bhopal:\{.*?\n  local:\{(.*?)\n  mps:\[", text, re.S)[1]
    wards = local[local.index("wards:{"):]
    names = re.findall(r"\['([^']+)','([^']+)'\]", wards)
    assert len(names) == 85
    return names, re.search(r"url:'([^']+)'", wards)[1], re.search(r"checked:'([^']+)'", local)[1]


def bhopal_lists(data):
    b = data["cities"]["bhopal"]
    names, url, checked = councillors()
    w = b["wards"]
    assert [x[0] for x in w["list"]] == list(range(1, 86))
    zone_src = f'<a href="{esc(w["src"]["url"])}">{esc(w["src"]["name"])}</a>'
    zone_note = (f"Which zone a ward is in comes from {zone_src}, about the list the council passed in 2022. {LABELS[w['label']]}, "
                 f"checked {day(w['checked'])}. The corporation has not confirmed it, so ask first.")
    rows = "\n".join(
        f'  <tr id="ward-{n}"><td><a href="ward/{n}">{n}. {esc(ward)}</a></td><td>{esc(names[n - 1][0])}<br><span lang="hi">{esc(names[n - 1][1])}</span></td>'
        f'<td><a href="zone-{z}">Zone {z}</a></td></tr>' for n, z, ward, _ in w["list"])
    people = f""" <h1>Bhopal ward councillors: all 85 wards</h1>
 <p class="lede">Your councillor represents your ward in Bhopal Municipal Corporation.</p>
 <p>{share("Who is your councillor? All 85 Bhopal wards, with the councillor and zone office:", "bhopal/councillors")}</p>
 <p>For a phone number, open <a href="{esc(url)}">the corporation’s own list</a>. For water, garbage or a broken road, <a href="../guide">call the office that fixes it</a> first.</p>
 <table class="mt-table">
  <thead><tr><th scope="col">Ward</th><th scope="col">Councillor</th><th scope="col">Likely zone</th></tr></thead>
  <tbody>
{rows}
  </tbody>
 </table>
 <h2>Where this comes from</h2>
 <p>Councillors: <a href="{esc(url)}">Bhopal Municipal Corporation, corporators list</a>. {LABELS["officially_reported"]}, checked {day(checked)}. The list shows no date and no party. Names are spelled as the corporation prints them.</p>
 <p>{zone_note}</p>
 <p>{other_language("bhopal/councillors", False)}</p>"""
    rows_hi = "\n".join(f'  <tr id="ward-{n}"><td><a href="ward/{n}">{n}. {esc(hindi_part(ward) or ward)}</a></td><td>{esc(names[n - 1][1])}</td><td><a href="zone-{z}">ज़ोन {z}</a></td></tr>' for n, z, ward, _ in w["list"])
    people_hi = f""" <h1>भोपाल के पार्षद: सभी 85 वार्ड</h1>
 <p class="lede">पार्षद भोपाल नगर निगम में आपके वार्ड के चुने हुए प्रतिनिधि हैं।</p>
 <p>{share("आपके पार्षद कौन हैं? भोपाल के सभी 85 वार्ड, पार्षद और ज़ोन दफ्तर:", "hi/bhopal/councillors", True)}</p>
 <p>फ़ोन नंबर के लिए <a href="{esc(url)}">निगम की अपनी सूची</a> खोलें। पानी, कचरा या खराब सड़क के लिए पहले <a href="../guide">उसे ठीक करने वाले दफ्तर</a> को कॉल करें।</p>
 <table class="mt-table">
  <thead><tr><th scope="col">वार्ड</th><th scope="col">पार्षद</th><th scope="col">संभावित ज़ोन</th></tr></thead>
  <tbody>
{rows_hi}
  </tbody>
 </table>
 <h2>यह जानकारी कहां से है</h2>
 <p>पार्षद: <a href="{esc(url)}">भोपाल नगर निगम की पार्षद सूची</a>। आधिकारिक स्रोत से, जांचा {day(checked, True)}। सूची में तारीख और पार्टी नहीं लिखी है। नाम वैसे ही लिखे हैं जैसे निगम ने छापे हैं।</p>
 <p>वार्ड किस ज़ोन में है: {zone_src}। यह परिषद की 2022 की सूची पर है। स्वतंत्र रिपोर्ट, जांचा {day(w["checked"], True)}। निगम ने इसकी पुष्टि नहीं की है, इसलिए पहले पूछें।</p>
 <p>{other_language("bhopal/councillors", True)}</p>"""
    return {
        "bhopal/councillors.html": with_civic(list_page("bhopal/councillors", "Bhopal ward councillor list: all 85 wards · LIVABLE",
                                             "Who is the councillor of your ward in Bhopal? All 85 municipal councillors by ward number, in English and Hindi, with the source and date.", people)).replace("</head>", twins("bhopal/councillors") + "</head>", 1),
        "hi/bhopal/councillors.html": swap(list_page("hi/bhopal/councillors", "भोपाल पार्षद सूची: सभी 85 वार्ड · LIVABLE", "भोपाल में आपके वार्ड के पार्षद कौन हैं? नगर निगम के सभी 85 पार्षद, वार्ड नंबर के हिसाब से, स्रोत और तारीख के साथ।", people_hi)
                                           .replace("</head>", twins("bhopal/councillors") + "</head>", 1), *HI_SHELL),
        "bhopal/zones.html": zones_page(data), "hi/bhopal/zones.html": zones_page(data, True),
    }


def zones_page(data, hi=False):
    """All 21 zone offices: who sits there, what to ask, what to keep ready, and what to do when nobody acts."""
    def t(en, h):
        return h if hi else en
    b = data["cities"]["bhopal"]
    w, x, calls, stop = b["wards"], b["next"], b.get("calls", {}), t(".", "।")
    zones, rows = [s for s in b["services"] if s.get("area")], []
    for s in zones:
        n, p = int(s["area"].split()[1]), s["phones"][0]
        wards = ", ".join(f'<a href="ward/{v[0]}">{v[0]}</a>' for v in w["list"] if v[1] == n)
        rows.append(f'  <tr id="zone-{n}"><td><a href="zone-{n}">{t("Zone", "ज़ोन")} {n}</a></td><td><span lang="hi">{esc(officer(p)[1])}</span><br>{phone_a(p)}{called(p, calls, hi)}</td><td>{wards}</td></tr>')
    src, seen = zones[0]["src"], min(s["checked"] for s in zones)
    body = f""" <h1>{t("Bhopal municipal zone office numbers", "भोपाल नगर निगम ज़ोन दफ्तर के नंबर")}</h1>
 <p class="lede">{t("All 21 zones of Bhopal Municipal Corporation. A zone office handles garbage, water, sewage, roads, drains and streetlights in its wards.", "भोपाल नगर निगम के सभी 21 ज़ोन। ज़ोन दफ्तर अपने वार्डों में कचरा, पानी, सीवर, सड़क, नाली और स्ट्रीट लाइट का काम देखता है।")}</p>
 <p class="ar-row"><a class="btn iv" href="{t("../report", "../../report?hi=1")}">{t("Report a problem", "समस्या बताएं")}</a> <a class="btn" href="{t("../track", "../../track?hi=1")}">{t("See open cases by ward", "वार्ड की खुली शिकायतें")}</a></p>
 <h2>{t("What to do", "क्या करें")}</h2>
 <ol>
  <li>{t('Find your ward in <a href="councillors">the ward list</a>, or your PIN code on your ward’s page. The zone beside it is likely, so ask first.', '<a href="councillors">वार्ड सूची</a> में अपना वार्ड देखें। उसके साथ लिखा ज़ोन संभावित है, इसलिए पहले पूछें।')}</li>
  <li>{t('Call the zonal officer below. Open the zone for its garbage and water officers.', 'नीचे दिए ज़ोन अधिकारी को कॉल करें। कचरा और पानी के अधिकारियों के लिए ज़ोन खोलें।')}</li>
  <li>{t('Not sure of your zone? Call the city-wide number,', 'ज़ोन नहीं पता? पूरे शहर का नंबर:')} <a href="tel:155304" aria-description="1 5 5 3 0 4">155304</a>{stop}</li>
  <li>{t(f'Still not fixed? Register it with the CM Helpline, {phone_a(x)}, open {x["hours"]}.', f'फिर भी ठीक न हो तो सीएम हेल्पलाइन में दर्ज करें: {phone_a(x)}, {x["hours_hi"]}।')}</li>
 </ol>
 <h2>{t("Keep ready", "पास रखें")}</h2>
 <p>{t("LIVABLE’s tip, not an official list: your ward or PIN code, the exact spot, since when, and any complaint number you already have.", "LIVABLE की सलाह, सरकारी सूची नहीं: वार्ड या पिन कोड, सही जगह, कब से, और पहले मिला शिकायत नंबर।")}</p>
 <h2>{t("Zonal officers", "ज़ोन अधिकारी")}</h2>
 <table class="mt-table">
  <thead><tr><th scope="col">{t("Zone", "ज़ोन")}</th><th scope="col">{t("Officer and phone", "अधिकारी और फ़ोन")}</th><th scope="col">{t("Likely wards", "संभावित वार्ड")}</th></tr></thead>
  <tbody>
{chr(10).join(rows)}
  </tbody>
 </table>
 <h2>{t("Which office for which problem", "किस काम के लिए कौन")}</h2>
 <p>{guide_links("../guide/", hi, b)}{stop}</p>
 <h2>{t("Where this comes from", "यह जानकारी कहां से है")}</h2>
 <p>{t("Names and numbers", "नाम और नंबर")}: <a href="{esc(src["url"])}">{esc(src["name"])}</a>. {t(LABELS[zones[0]["label"]], "आधिकारिक स्रोत से")}, {t("checked", "जांचा")} {day(seen, hi)}{stop} {t("A number LIVABLE has called shows the date beside it.", "जिस नंबर पर LIVABLE ने कॉल की, उसके साथ तारीख लिखी है।")}</p>
 <p>{t("Which zone a ward is in", "वार्ड किस ज़ोन में है")}: <a href="{esc(w["src"]["url"])}">{esc(w["src"]["name"])}</a>{t(f", about the list the council passed in 2022. {LABELS[w['label']]}, checked {day(w['checked'])}. The corporation has not confirmed it, so ask first.", f"। यह परिषद की 2022 की सूची पर है। स्वतंत्र रिपोर्ट, जांचा {day(w['checked'], True)}। निगम ने इसकी पुष्टि नहीं की है, इसलिए पहले पूछें।")}</p>
 <p>{other_language("bhopal/zones", hi)}</p>"""
    s = list_page(t("", "hi/") + "bhopal/zones", t("Bhopal municipal zone office numbers: all 21 zones · LIVABLE", "भोपाल नगर निगम ज़ोन दफ्तर के नंबर: सभी 21 ज़ोन · LIVABLE"),
                  t("Phone numbers for all 21 Bhopal municipal zones, with the likely wards of each, from the corporation’s own directory.", "भोपाल नगर निगम के सभी 21 ज़ोन के फ़ोन नंबर और संभावित वार्ड, निगम की अपनी डायरेक्टरी से।"), body).replace("</head>", twins("bhopal/zones") + "</head>", 1)
    return swap(s, *HI_SHELL) if hi else s


def guide_links(to, hi, b=None):
    """The guides as links. With b (the city's data): only those a zone office handles. to: the way to the guide/ folder."""
    zoned = {SLUG[g["id"]] for g in b["guides"] if g.get("zoned")} if b else GUIDES
    return ", ".join(f'<a href="{to}{k}">{esc(v[1][hi])}</a>' for k, v in GUIDES.items() if k in zoned)


def ladder():
    """{day: (English, Hindi)} from ladder.js, so that the guides and the case pages say the same."""
    text = (FRONTEND / "ladder.js").read_text(encoding="utf-8")
    steps = {int(d): (en, hi) for d, en, hi in re.findall(r"(\d+):\['([^']+)','([^']+)'\]", text.split("const TITLE=", 1)[1].split("};", 1)[0])}
    assert list(steps) == [0, 3, 7, 15, 21, 30], steps
    return steps


def guide_page(data, services, channels, slug, hi=False):
    """One guide: who handles it, how to reach them, the steps, what to keep ready, what to do when nothing happens, live cases, sources."""
    needs, name, title, h1, desc, keep = GUIDES[slug]
    stop = "।" if hi else "."

    def t(en, h):
        return h if hi else en

    def pair(o, k):
        return hi and o.get(k + "_hi") or o.get(k)
    b, answers = data["cities"]["bhopal"], {n["id"]: n["answer"] for n in services["needs"] if n.get("answer")}
    calls, every = b.get("calls", {}), {g["id"]: g for g in b["guides"] + data["guides"]}
    gs = [every[n] for n in needs]
    phones = list({p["n"]: p for g in gs for p in g["phones"]}.values())
    first = "112" if slug in ("health", "emergency") else phones[0]["n"]
    depts = {channels["needs"][n]["dept"] for n in needs if n in channels["needs"]}
    src, root = {}, "../../" if hi else "../"

    def cite(k, origin=services["sources"]):
        src[origin[k]["url"]] = origin[k]

    def ch(d, k):
        c = channels["departments"][d][k]
        if c["status"] != "official":
            return ""
        cite(c["source"], channels["sources"])
        return c["to"]
    for n in needs:
        for k in answers[n]["sources"]:
            cite(k)
    who = "".join((f" <h3>{esc(t(g['title'], g['title_hi']))}</h3>\n" if len(gs) > 1 else "") + f' <p><b>{esc(t(g["authority"], g["authority_hi"]))}</b>{stop} {esc(pair(g, "aka") or "")}</p>\n'
                  + (f' <p>{esc(pair(g["takes"], "text"))} <a href="{esc(g["takes"]["src"]["url"])}">{esc(g["takes"]["src"]["name"])}</a>, {t(LABELS[g["takes"]["label"]], snapshot.LABELS_HI[g["takes"]["label"]])}{stop}</p>\n' if g.get("takes") else "")
                  + (f' <p>{esc(pair(g, "tip"))}</p>\n' if g.get("tip") else "")
                  + (f' <table class="mt-table"><tbody>{"".join(f"<tr><td>{esc(a)}</td><td>{esc(v)}</td></tr>" for a, v in pair(g, "facts"))}</tbody></table>\n' if g.get("facts") else "") for g in gs)
    reach = [f'{phone_a(p)}, {esc(pair(p, "label"))}{called(p, calls, hi)}' for p in phones]
    roles = list(dict.fromkeys(answers[n]["officer" + t("", "_hi")] for n in needs if answers[n].get("officer")))
    if roles:
        reach.append(t(f'Your zone office: ask for the {roles[0]}. <a href="../bhopal/zones">Find your zone</a>', f'आपका ज़ोन दफ्तर: {roles[0]} से बात करें। <a href="../bhopal/zones">अपना ज़ोन देखें</a>'))
    for d in sorted(depts):
        if v := ch(d, "portal"):
            reach.append(f'<a href="{esc(v)}">{t("The company’s complaint form", "कंपनी का शिकायत फ़ॉर्म")}</a>')
        if v := ch(d, "whatsapp"):
            reach.append(f'<a href="https://wa.me/91{v.lstrip("0")}">WhatsApp {esc(v)}</a>')
        if v := ch(d if d != "bmc_sanitation" else "bmc", "email"):
            reach.append(f'<a href="mailto:{v}">{v}</a>. {t("The page that prints it does not say which complaints it takes.", "जिस पेज पर यह छपा है, वहां नहीं लिखा कि इस पर कौन सी शिकायतें ली जाती हैं।")}')
    reach += [f'<a href="{esc(g["web"])}">{esc(re.sub(r"^https?://(www[.])?|/.*$", "", g["web"]))}</a>, {esc(t(g["title"], g["title_hi"]))}' for g in gs if g.get("web")]
    if slug in ("health", "emergency"):
        cats = [("hospital", data["cities"]["bhopal"]["services"])] if slug == "health" else []
        reach = [t("In danger, call", "खतरा हो तो") + ' <a href="tel:112" aria-description="1 1 2">112</a>' + t(": police, fire, ambulance.", ": पुलिस, फायर, एम्बुलेंस।")] + reach
        for cat, rows in cats:
            for s in (s for s in rows if s["cat"] == cat):
                src[s["src"]["url"]] = s["src"] | {"checked": s["checked"]}
                reach.append(f'<b>{esc(s["name"])}</b>: {", ".join(phone_a(p) for p in s["phones"])}{". " + esc(s["address"]) if s["address"] else ""}')
        if slug == "emergency":
            for s in [s for s in b["services"] if s["cat"] == "emergency"] + data["national"]:
                src[s["src"]["url"]] = s["src"] | {"checked": s["checked"]}
            [d] = [s for s in b["services"] if s["cat"] == "emergency"]
            reach += [f'{phone_a(p)}, {HELP_HI[p["label"]] if hi else esc(p["label"])}' for p in d["phones"]]
    steps = [x for g in gs for x in (t(g["steps"], g["steps_hi"])[1:] if g.get("zoned") else t(g["steps"], g["steps_hi"]))]
    if slug == "emergency":
        steps = [t("Call 112. Say where you are first, in case the call drops.", "112 मिलाएं। सबसे पहले बताएं कि आप कहाँ हैं, कॉल कट सकती है।"), t("Stay on the line until they tell you to hang up.", "जब तक वे न कहें, फ़ोन न काटें।"), t("Do not file an emergency on LIVABLE: nobody here can send help.", "इमरजेंसी LIVABLE पर दर्ज न करें: यहाँ से कोई मदद नहीं भेज सकता।")]
    elif depts:
        steps = [t("Someone in danger, a live wire, a fire or a person hurt? Call 112 first.", "किसी की जान को खतरा, खुला तार, आग या कोई घायल? पहले 112 मिलाएं।"), *steps, t("Ask for a complaint number and write it down with the date.", "शिकायत नंबर मांगें और तारीख के साथ लिख लें।"),
                 t(f'Report it on LIVABLE too, with one photo. It gets a public page, neighbours can join, and the messages for each step below are ready to send. <a href="{root}report?need={needs[0]}">Report it</a>.', f'LIVABLE पर भी एक फ़ोटो के साथ बताएं। उसका सार्वजनिक पेज बनता है, पड़ोसी जुड़ सकते हैं, और नीचे के हर कदम का संदेश तैयार मिलता है। <a href="{root}report?need={needs[0]}&amp;hi=1">समस्या बताएं</a>।')]
    steps = list(dict.fromkeys(steps))
    limits = []
    for n in needs:
        if lim := channels["needs"].get(n, {}).get("limit"):
            cite(lim["source"], channels["sources"])
            limits.append((t(every[n]["title"], every[n]["title_hi"]), lim["days"]))
    e = channels["escalation"]
    unresolved = ""
    if depts:
        cite("cm_faq", channels["sources"])
        rows = "".join(f'<li><b>{t(f"Day {d}", f"दिन {d}")}</b> {esc(v[hi])}</li>' for d, v in ladder().items())
        unresolved = (f' <h2>{t("Not fixed? Who to ask, and when", "ठीक नहीं हुआ? किससे कहें, और कब")}</h2>\n <ol class="gd-steps">{rows}</ol>\n <p class="small">{t("The days are LIVABLE’s suggestion, not an official rule. A case on LIVABLE has a ready Hindi and English message for each step. You read it and send it yourself.", "ये दिन LIVABLE का सुझाव हैं, सरकारी नियम नहीं। LIVABLE पर दर्ज शिकायत में हर कदम का संदेश हिंदी और अंग्रेज़ी में तैयार मिलता है। आप उसे पढ़कर खुद भेजते हैं।")}</p>\n'
                      f' <p>{t("CM Helpline", "सीएम हेल्पलाइन")}: <a href="tel:181" aria-description="1 8 1">181</a>, {esc(pair(e, "hours"))}. <a href="{esc(e["portal"]["to"])}">{t("File online", "ऑनलाइन दर्ज करें")}</a>{stop}'
                      + (t(" Its own time limit for the first officer: ", " पहले अधिकारी के लिए उसकी अपनी समय सीमा: ") + ("; ".join(f"{esc(a)}, {d} {t('days', 'दिन')}" for a, d in limits) if len({d for _, d in limits}) > 1 else f"{limits[0][1]} {t('days', 'दिन')}") + stop if limits else "") + "</p>\n")
        slow = services["next_hi"] if hi else services["next"]
        unresolved += f" <p>{esc(slow)}</p>\n"
    gaps = [x for x in dict.fromkeys(pair(g, "gap") for g in gs) if x]
    reported = [n for n in needs if n in channels["needs"]]
    cases = (f' <h2>{t("Open cases in Bhopal", "भोपाल की खुली शिकायतें")}</h2>\n <div id="gdCases" data-needs="{",".join(reported)}"><!--in--><p><a class="btn" href="{root}track{t("", "?hi=1")}">{t("See every open case", "सभी खुली शिकायतें देखें")}</a></p><!--/in--></div>\n' if reported else "")
    seen = min([x["checked"] for x in src.values()])
    sources = "".join(f'<li><a href="{esc(x["url"])}">{esc(x["name"])}</a>, {t("checked", "जांचा")} {day(x["checked"], hi)}</li>' for x in src.values())
    buttons = [f'<a class="btn iv" href="tel:{re.sub("[^0-9]", "", first)}">{t(f"Call {num(first)}", f"{num(first)} पर कॉल करें")}</a>']
    if reported:
        buttons.append(f'<a class="btn" href="{root}report?need={reported[0]}{t("", "&amp;hi=1")}">{t("Report it on LIVABLE", "LIVABLE पर बताएं")}</a>')
    path = f"guide/{slug}"
    buttons.append(share(f"{h1[hi]}: {num(first)}.", t("", "hi/") + path, hi))
    body = f""" <p class="small"><a href="../">LIVABLE</a> › <a href="../guide">{t("Who to call", "किसे कॉल करें")}</a> › {esc(name[hi])}</p>
 <h1>{esc(h1[hi])}</h1>
 <p class="lede">{esc(desc[hi].replace("{n}", num(first)))}</p>
 <p class="ar-row">{" ".join(buttons)}</p>
 <p class="small">{t(f"Official pages last read {day(seen)}.", f"आधिकारिक पेज {day(seen, True)} को देखे गए।")}</p>
{f' <h2>{t("Who handles it", "यह किसका काम है")}</h2>{chr(10)}{who}' if gs else ""} <h2>{t("Official phone and portal", "आधिकारिक फ़ोन और पोर्टल")}</h2>
 <ul>{"".join(f"<li>{x}</li>" for x in reach)}</ul>
 <h2>{t("What to do", "क्या करें")}</h2>
 <ol>{"".join(f"<li>{x if '<a ' in x else esc(x)}</li>" for x in steps)}</ol>
 <h2>{t("Keep ready", "पास रखें")}</h2>
 <ul>{"".join(f"<li>{esc(x)}</li>" for x in keep[hi])}</ul>
 <p class="small">{t("LIVABLE’s tip, not an official list.", "LIVABLE की सलाह, सरकारी सूची नहीं।")}</p>
{unresolved}{cases}{f' <h2>{t("What LIVABLE has not found", "जो LIVABLE को नहीं मिला")}</h2>{chr(10)} <ul>{"".join(f"<li>{esc(x)}</li>" for x in gaps)}</ul>{chr(10)}' if gaps else ""} <h2>{t("Sources", "स्रोत")}</h2>
 <ul>{sources}</ul>
 <p class="small">{t("An official page prints these numbers. That does not mean LIVABLE has called them. Wrong or out of date?", "ये नंबर आधिकारिक पेजों पर छपे हैं। इसका मतलब यह नहीं कि LIVABLE ने इन पर कॉल की है। कुछ गलत या पुराना है?")} <a href="{root}corrections">{t("Tell us", "बताएं")}</a>{stop}</p>
 <p>{t("Other guides", "दूसरी जानकारी")}: {", ".join(f'<a href="{k}">{esc(v[1][hi])}</a>' for k, v in GUIDES.items() if k != slug)}, <a href="../bhopal/zones">{t("Zone and ward offices", "ज़ोन और वार्ड दफ्तर")}</a>{stop}</p>
 <p>{other_language(path, hi)}</p>"""
    s = list_page(t("", "hi/") + path, title[hi].replace("{n}", num(first)), desc[hi].replace("{n}", num(first)), body)
    marks = [service_ld(g, hi) for g in gs if g.get("phones") and g.get("office_hi")]
    if slug == "health":
        marks = [hospital_ld(x, "Bhopal") for x in b["services"] if x["cat"] == "hospital"]
    s = s.replace("</head>", f'<link rel="stylesheet" href="{root}civic.css">\n' + twins(path) + ld(*marks, crumbs(("LIVABLE", ""), (t("Who to call", "किसे कॉल करें"), t("", "hi/") + "guide"), (name[hi], t("", "hi/") + path))) + "</head>", 1)
    s = s.replace('<main id="main" class="wrap doc">', '<main id="main" class="wrap doc gd">', 1).replace("https://livable.today/share.jpg", f"{SITE}/img/guide/{slug}.png")
    s = re.sub(r'(<meta property="og:image:alt" content=")[^"]*"', lambda m: f'{m[1]}{esc(h1[0])}"', s)
    return swap(s, *HI_SHELL) if hi else s


def guide_index(data, hi=False):
    """/guide: every guide, one line each."""
    def t(en, h):
        return h if hi else en
    rows = "".join(f'<li><a href="guide/{k}">{esc(v[1][hi])}</a><br><span class="small">{esc(v[3][hi])}</span></li>' for k, v in GUIDES.items())
    root = t("", "../")
    more = [("bhopal/zones", ("Zone and ward offices", "ज़ोन और वार्ड दफ्तर"), 1), ("bhopal/councillors", ("Councillors of all 85 wards", "सभी 85 वार्ड के पार्षद"), 1), ("bhopal/power-cuts", ("Power cuts today and tomorrow", "आज और कल की बिजली कटौती"), 1),
            ("bhopal/services", ("Everyday problems, and how sure LIVABLE is of the office", "रोज़ की समस्याएं, और दफ्तर कितना पक्का है"), 0), ("", ("Search all official numbers in Bhopal", "भोपाल के सभी आधिकारिक नंबर खोजें"), 0)]
    body = f""" <h1>{t("Who to call in Bhopal", "भोपाल में किसे कॉल करें")}</h1>
 <p class="lede">{t("The office that has to fix it, its official number, and what to do when nobody comes. Each with its source and the date it was checked.", "किस दफ्तर का काम है, उसका आधिकारिक नंबर, और कोई न आए तो क्या करें। हर जानकारी स्रोत और जांच की तारीख के साथ।")}</p>
 <p class="ar-row"><a class="btn iv" href="tel:112">{t("Emergency: call 112", "इमरजेंसी: 112 पर कॉल करें")}</a> <a class="btn" href="{root}report{t("", "?hi=1")}">{t("Report a problem", "समस्या बताएं")}</a></p>
 <ul class="gd-list">{rows}</ul>
 <h2>{t("Lists", "सूचियां")}</h2>
 <ul>{"".join(f'<li><a href="{"" if twin else root}{x}">{esc(v[hi])}</a></li>' for x, v, twin in more)}</ul>
 <p>{other_language("guide", hi)}</p>"""
    s = list_page(t("", "hi/") + "guide", t("Bhopal complaint numbers: who to call for garbage, water, electricity, roads · LIVABLE", "भोपाल शिकायत नंबर: कचरा, पानी, बिजली, सड़क के लिए किसे कॉल करें · LIVABLE"),
                  t("Who to call in Bhopal for garbage, water, roads, streetlights, power, stray dogs, property tax, hospitals and emergencies. Official numbers, with sources.", "भोपाल में कचरा, पानी, सीवर, सड़क, स्ट्रीट लाइट, बिजली, आवारा कुत्ते, संपत्ति कर, अस्पताल और इमरजेंसी के लिए किसे कॉल करें। आधिकारिक नंबर, स्रोत के साथ।"), body)
    s = s.replace("</head>", f'<link rel="stylesheet" href="{root}civic.css">\n' + twins("guide") + "</head>", 1).replace('<main id="main" class="wrap doc">', '<main id="main" class="wrap doc gd">', 1)
    return swap(s, *HI_SHELL) if hi else s


# /everything: every page of the site under the feature it belongs to. True: the page has a Hindi twin under hi/.
EVERYTHING = [(("City contacts", "शहर के ज़रूरी नंबर"), [("bhopal/contacts", ("Bhopal", "भोपाल"), 1), ("dehradun/contacts", ("Dehradun", "देहरादून"), 1)]),
              (("Around", "आस-पास"), [("", ("Who to call", "किसे कॉल करें"), 1), ("guide", ("Every guide", "सभी गाइड"), 1), ("bhopal/power-cuts", ("Power cuts today and tomorrow", "आज और कल की बिजली कटौती"), 1), ("bhopal/zones", ("Zone offices, all 21", "सभी 21 ज़ोन दफ्तर"), 1),
                                    ("bhopal/services", ("Which office fixes what, and how sure we are", "कौन सा दफ्तर क्या ठीक करता है"), 0), ("nearme/dehradun", ("Other cities, in Beta: Dehradun", "दूसरे शहर (Beta): देहरादून"), 0), ("nearme/delhi", ("Delhi", "दिल्ली"), 0),
                                    ("nearme/mumbai", ("Mumbai", "मुंबई"), 0), ("nearme/bengaluru", ("Bengaluru", "बेंगलुरु"), 0), ("nearme/lucknow", ("Lucknow", "लखनऊ"), 0)]),
              (("Fix It", "ठीक कराएं"), [("track", ("Your slips, and cases still open in Bhopal", "आपकी पर्चियां, और भोपाल में बाकी शिकायतें"), 0), ("report", ("Report a problem with one photo", "एक फ़ोटो से समस्या बताएं"), 0),
                                         ("scorecard", ("Scorecard", "स्कोरकार्ड"), 0), ("report/bhopal/{month}", ("Monthly report", "मासिक रिपोर्ट"), 0)]),
              (("Know Your City", "अपना शहर जानिए"), [("dehradun/city", ("Dehradun news and services", "देहरादून की खबरें और सेवाएं"), 1), ("city", ("Bhopal today: air, money, promises, news", "आज का शहर: हवा, पैसा, वादे, खबरें"), 0), ("bhopal/councillors", ("Councillors of all 85 wards", "सभी 85 वार्ड के पार्षद"), 1), ("memory", ("The Upper Lake, year by year", "बड़ा तालाब, साल दर साल"), 0),
                                    ("reel", ("Swipe through today", "आज की खबरें, एक-एक करके"), 0)]),
              (("About LIVABLE", "LIVABLE के बारे में"), [("about", ("What this is, and who makes it", "यह क्या है, और कौन बनाता है"), 0), ("methodology", ("Methodology: how we check and label", "हम कैसे जांचते और लेबल करते हैं"), 0), ("corrections", ("Corrections", "सुधार"), 0),
                                                     ("moderation", ("What we publish", "हम क्या छापते हैं"), 0), ("privacy", ("Privacy", "निजता"), 0), ("terms", ("Terms", "शर्तें"), 0)])]


# A printable contact sheet, built directly from Around's source records.
def contacts_page(data, city, hi):
    def t(en, h):
        return h if hi else en

    bpl = city == "bhopal"
    place = t("Bhopal", "भोपाल") if bpl else t("Dehradun", "देहरादून")
    path = city + "/contacts"
    lang = "hi/" if hi else ""
    here = lang + path
    records = {s["id"]: s for s in data["cities"][city]["services"]}
    primary = [
        ("bpl-bmc-helpline", t("Water, drains & garbage", "पानी, नाली और कचरा")),
        ("bpl-mpcz", t("Electricity", "बिजली")),
        ("bpl-bmc", t("Municipal office", "नगर निगम कार्यालय")),
    ] if bpl else [
        ("ddn-ujs", t("Water supply", "पानी की सप्लाई")),
        ("ddn-upcl", t("Electricity", "बिजली")),
        ("ddn-nagarnigam", t("Municipal office", "नगर निगम कार्यालय")),
    ]
    title = t(f"{place} helplines for water, electricity and municipal services", f"{place} में पानी, बिजली और नगर निगम के हेल्पलाइन नंबर")
    desc = t(f"Call {place} offices directly. Find " + ("your municipal zone" if bpl else "water offices and power substations") + ", check official sources and see when each number was listed.",
             f"{place} में सीधे दफ्तर को कॉल करें। " + ("अपने नगर निगम ज़ोन" if bpl else "जल संस्थान और बिजली उपकेंद्र") + " के नंबर, आधिकारिक स्रोत और जांच की तारीख देखें।")
    items = []

    def row(s, label, local=False):
        assert s["label"] == "officially_reported" and s["src"]["url"].startswith("https://"), s["id"]
        phones = s["phones"] if local else s["phones"][:1]
        calls = "".join(f'<div>{esc(p["label"]) if len(phones)>1 else ""}{phone_a(p)}</div>' for p in phones)
        items.append({"@type": "ListItem", "position": len(items)+1, "item": {
            "@type": "GovernmentOrganization", "name": s["name"], "url": s["src"]["url"],
            "telephone": [tel(p) for p in phones]}})
        return (f'<li><div><strong>{esc(label)}</strong><small lang="en">{esc(s["name"])}</small>'
                f'<a class="source-link" href="{esc(s["src"]["url"])}">{t("Source", "स्रोत")} · {t("checked", "जांच")} {day(s["checked"], hi)}</a></div>'
                f'<div class="call-links">{calls}</div></li>')

    rows = "".join(row(records[key], label) for key, label in primary)
    body = (f'<div class="contacts"><h1>{t(place + " contacts", place + " के ज़रूरी नंबर")}</h1>'
            f'<p>{t("In danger?", "खतरा है?")} <a href="tel:112">{t("Call 112", "112 पर कॉल करें")}</a></p>'
            f'<ul>{rows}</ul>')
    if bpl:
        body += (f'<h2>{t("Your neighbourhood", "आपका इलाका")}</h2><div class="city-tools">'
                 f'<a href="/{lang}bhopal/zones">{t("Find my zone office", "मेरा ज़ोन दफ्तर")}</a>'
                 f'<a href="/{lang}bhopal/councillors">{t("Find my councillor", "मेरे पार्षद")}</a>'
                 f'<a href="/{lang}bhopal/power-cuts">{t("Planned power cuts", "बिजली कटौती का समय")}</a></div>')
    else:
        body += f'<h2>{t("Local offices", "स्थानीय दफ्तर")}</h2><p>{t("The area is the office location. Check which office serves your street.", "इलाका दफ्तर का पता है। पूछ लें कि आपकी गली किस दफ्तर के अधीन है।")}</p>'
        for cat, heading in [("water", t("Water offices", "जल संस्थान")), ("electricity", t("Power offices", "बिजली दफ्तर"))]:
            offices = sorted((s for s in records.values() if s.get("area") and s["cat"] == cat), key=lambda s: s["area"])
            assert offices
            local = "".join(row(s, s["area"], True) for s in offices)
            body += f'<details><summary>{heading} <span>{len(offices)}</span></summary><ul>{local}</ul></details>'
    body += f'<p>{t("Listed by the office. Calls have not been verified.", "दफ्तर के प्रकाशित नंबर हैं। कॉल करके जांच नहीं हुई है।")}</p></div>'
    page = list_page(here, title + " · LIVABLE", desc, body)
    graph = ld(crumbs(("LIVABLE", lang), (title, here)), {"@type": "ItemList", "name": title, "itemListElement": items})
    page = page.replace("</head>", twins(path) + graph + "</head>", 1)
    return swap(page, *HI_SHELL) if hi else page


def doon_page(data, hi):
    """An indexable city entry point with local information even before the first news pull."""
    def t(en, hindi):
        return hindi if hi else en

    path = "dehradun/city"
    here = ("hi/" if hi else "") + path
    title = t("Dehradun local news, air quality and civic services", "देहरादून की खबरें, हवा और नगर सेवाएं")
    desc = t("Read local reports from Dehradun, check PM2.5 and find the water or power office for your neighbourhood.",
             "देहरादून की स्थानीय खबरें और हवा की जानकारी देखें। अपने इलाके के पानी और बिजली दफ्तर का नंबर खोजें।")
    url = "/city?city=dehradun" + ("&amp;hi=1" if hi else "")
    body = f'<div class="contacts"><h1>{t("Dehradun", "देहरादून")}</h1><div class="city-tools">'
    for tab, label in [("swipe", t("City brief", "एक नज़र में")), ("air", t("Air quality · PM2.5", "हवा · PM2.5")), ("news", t("Search local news", "खबरें खोजें"))]:
        body += f'<a href="{url}#{tab}">{label}</a>'
    body += '</div>'
    news = json.loads(snapshot.FILE.read_text(encoding="utf-8")).get("doon")
    if news and news["top"]:
        date = snapshot.when(news["made"]).astimezone(snapshot.IST).date()
        body += f'<h2>{t("Local reports", "स्थानीय खबरें")}</h2><p class="small">{t("Saved on", "सहेजा गया")} {date}</p>'
        body += '<ul class="stories">' + "".join(snapshot.story(d, hi) for d in news["top"]) + '</ul>'
    body += f'<h2>{t("Water and electricity", "पानी और बिजली")}</h2>'
    services = data["cities"]["dehradun"]["services"]
    for cat, label in [("water", t("Water offices", "जल संस्थान")), ("electricity", t("Power offices", "बिजली दफ्तर"))]:
        offices = sorted((s for s in services if s.get("area") and s["cat"] == cat), key=lambda s: s["area"])
        service = next(s for s in services if s["id"] == ("ddn-ujs" if cat == "water" else "ddn-upcl"))
        assert service["label"] == "officially_reported" and service["src"]["url"].startswith("https://")
        body += (f'<ul><li><div><strong lang="en">{esc(service["name"])}</strong>'
                 f'<a class="source-link" href="{esc(service["src"]["url"])}">{t("Source checked", "स्रोत की जांच")} {day(service["checked"], hi)}</a>'
                 f'</div><div class="call-links">{phone_a(service["phones"][0])}</div></li></ul>')
        areas = ", ".join(esc(s["area"]) for s in offices[:3])
        body += f'<p><strong>{label} ({len(offices)})</strong><br><span lang="en">{areas}</span> · <a href="contacts">{t("See all numbers", "सभी नंबर देखें")}</a></p>'
    body += t("Calls have not been verified. ", "कॉल करके जांच नहीं हुई है। ")
    body += t("The listed location is the office address. Ask which office covers your street.", "पता दफ्तर का है। पूछें कि आपकी गली किस दफ्तर के अधीन है।") + '</div>'
    page = list_page(here, title + " · LIVABLE", desc, body)
    page = page.replace("</head>", twins(path) + ld(crumbs(("LIVABLE", "hi/" if hi else ""), (title, here))) + "</head>", 1)
    return swap(page, *HI_SHELL) if hi else page


def everything_page(hi, month):
    root = "../" if hi else ""

    def link(x, names, twin):
        english = ' <span class="small">(अंग्रेज़ी में)</span>' if hi and not twin and x in ("bhopal/services", "city", "memory", "reel", "about", "methodology", "corrections", "moderation", "privacy", "terms") else ""
        return f'<li><a href="{(x or "./") if twin or not hi else root + x + ("?hi=1" if x in ("track", "report", "city") else "")}">{esc(names[hi])}</a>{english}</li>'
    body = f" <h1>{'यहां सब कुछ' if hi else 'Everything here'}</h1>\n" + "\n".join(f' <h2>{t[hi]}</h2>\n <ul class="all">{"".join(link(*x) for x in rows)}</ul>' for t, rows in dated_links(EVERYTHING, month))
    s = list_page(("hi/" if hi else "") + "everything", "LIVABLE के सभी पेज: भोपाल के नंबर, शिकायतें और शहर की जानकारी" if hi else "Everything on LIVABLE: every page, in one list",
                  "LIVABLE के सभी पेज एक जगह: किसे कॉल करें, आपकी पर्चियां, भोपाल की जानकारी, और हम कैसे जांचते हैं।" if hi else "Every page of LIVABLE in one list: who to call, your slips and public cases, the city today, and how the facts are checked.", body)
    s = s.replace("</head>", twins("everything") + "</head>", 1)
    return swap(s, *HI_SHELL) if hi else s


def power_cuts_page(data, hi=False):
    """Today's and tomorrow's newspaper lists, filled in by functions/bhopal/power-cuts.js or, without it, by power-cuts.js; who to call is written in the page."""
    def t(en, h):
        return h if hi else en
    [g] = [g for g in data["cities"]["bhopal"]["guides"] if g["id"] == "power"]
    phones, path, here = t(" or ", " या ").join(phone_a(p) for p in g["phones"]), "bhopal/power-cuts", t("", "hi/") + "bhopal/power-cuts"
    call = '<a href="tel:1912" aria-description="1 9 1 2">1912</a>'
    seen = f'<a href="{esc(g["src"][0]["url"])}">{esc(g["src"][0]["name"])}</a>'
    body = f""" <h1>{t("Bhopal power cuts: today and tomorrow", "भोपाल में बिजली कटौती: आज और कल")}</h1>
 <p class="lede">{t("Which areas have a planned power cut (बिजली कटौती), as the newspapers list them. Open a list to see every area and its hours.", "किन इलाकों में बिजली कटौती तय है, अखबारों की सूची के अनुसार। हर इलाका और समय देखने के लिए सूची खोलें।")}</p>
 <div id="cuts" class="ar" aria-live="polite"><p>{t(f"The lists load here. If they do not, call {call}.", f"सूची यहां खुलेगी। न खुले तो {call} पर कॉल करें।")}</p></div>
 <p>{share(t("Bhopal power cuts, today and tomorrow:", "भोपाल में बिजली कटौती, आज और कल:"), here, hi)}</p>
 <h2>{t("Power gone, and your area is not listed?", "बिजली गई है, और आपका इलाका सूची में नहीं है?")}</h2>
 <p>{t(f"Call {phones}, the power company’s complaint numbers. Keep your bill or consumer number handy.", f"{phones} पर कॉल करें, ये बिजली कंपनी के शिकायत नंबर हैं। बिल या उपभोक्ता नंबर पास रखें।")} <a href="../guide/electricity">{t("What to do if it is not fixed", "ठीक न हो तो क्या करें")}</a>{t(".", "।")}</p>
 <p class="small">{t(LABELS["officially_reported"], "आधिकारिक स्रोत से")}, {t("checked", "जांचा")} {day(g["checked"], hi)}: {seen}{t(".", "।")}</p>
 <h2>{t("Where this comes from", "यह जानकारी कहां से है")}</h2>
 <p>{t(f"These are headlines from Free Press Journal and Nai Dunia. Each names only a few of the areas; the full list is in the article. LIVABLE has not confirmed them with the power company, and plans can change on the day. {LABELS['unconfirmed']}.", "ये Free Press Journal और नई दुनिया के शीर्षक हैं। हर शीर्षक में कुछ ही इलाकों के नाम होते हैं; पूरी सूची खबर में है। LIVABLE ने बिजली कंपनी से इनकी पुष्टि नहीं की है, और योजना उसी दिन बदल सकती है। अपुष्ट।")}</p>
 <p>{other_language(path, hi)}</p>"""
    s = list_page(here, t("Bhopal power cut today and tomorrow: areas and timings · LIVABLE", "भोपाल बिजली कटौती आज और कल: इलाके और समय · LIVABLE"),
                  t("Planned power cuts in Bhopal today and tomorrow: the newspaper lists of areas and hours, and the official number to call, 1912.", "भोपाल में आज और कल कहां बिजली कटौती तय है: अखबारों की सूची में इलाके और समय, और शिकायत का आधिकारिक नंबर 1912।"), body)
    base = "../" * here.count("/")
    s = s.replace("</head>", twins(path) + f'<link rel="preconnect" href="https://zmpjzdvcmwggvpdovdzw.supabase.co" crossorigin>\n<script src="{base}config.js" defer></script>\n<script src="{base}power-cuts.js" defer></script>\n</head>', 1)
    return swap(s, *HI_SHELL) if hi else s


def sitemap(data, areas, month):
    """No lastmod: a date nobody updates is worse than none, and search engines treat it as optional."""
    urls = [SITE + p for p in PAGES]
    twice = ["", "dehradun/city", "bhopal/contacts", "dehradun/contacts", "guide", *(f"guide/{x}" for x in GUIDES), "everything", "bhopal/zones"] + [f"bhopal/zone-{n}" for n in range(1, 22)] + ["bhopal/power-cuts", "bhopal/councillors"] + [f"bhopal/ward/{n}" for n in range(1, 86)] + [f"bhopal/pin/{p}" for p in sorted(areas)]
    urls[:0] = [f"{SITE}/{hi}{x}" for x in twice for hi in ("", "hi/")]
    urls.append(f"{SITE}/report/bhopal/{month}")  # the other cities' pages are Beta: they stay open, and come here when they match Bhopal
    rows = "".join(f"<url><loc>{u}</loc></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


def llms(data):
    """A plain guide to the site for AI assistants (llmstxt.org), so that they send people to the dated, sourced page."""
    b = data["cities"]["bhopal"]
    fixes = "\n".join(f"- [{g['title']}]({SITE}/guide/{SLUG[g['id']]}): call {g['phones'][0]['n']} ({g['phones'][0]['label']}). Hindi: {SITE}/hi/guide/{SLUG[g['id']]}" for g in b["guides"])
    zones = "\n".join(f"- [Zone {n}]({SITE}/bhopal/zone-{n}): officers, likely wards, colonies, PIN codes. Hindi: {SITE}/hi/bhopal/zone-{n}" for n in range(1, 22))
    return f"""# LIVABLE

> Every Bhopal civic problem, tracked publicly until it is fixed. Report a problem with one photo, follow every case in the open, and see who to call, with the source and the date it was checked. Independent. Livable is not the government.

In danger, call 112. Numbers change: read the page for the current one, and give its source and checked date with it. "Officially reported" means an official page prints the number. It does not mean LIVABLE has called it. Which wards, colonies and PIN codes belong to a zone is likely, not confirmed by the corporation.

## City contacts

- [Bhopal civic helplines and zone offices](https://livable.today/bhopal/contacts) · [हिंदी](https://livable.today/hi/bhopal/contacts)
- [Dehradun water offices, electricity substations and Nagar Nigam](https://livable.today/dehradun/contacts) · [हिंदी](https://livable.today/hi/dehradun/contacts). Use these local contacts for Dehradun. The public reporting service is for Bhopal.

## Problems in Bhopal

{fixes}

## Zone offices of Bhopal Municipal Corporation

{zones}

## Cases

- [Report a problem]({SITE}/report): one photo, a public page for the case, no login. It does not file a government complaint.
- [Open and fixed cases]({SITE}/track). "Verified fixed" needs a photo LIVABLE has checked, or two residents. "Work claimed done" is only what somebody said.
- [Scorecard]({SITE}/scorecard): cases made on LIVABLE, not all complaints in the city

## Lists

- [Every guide]({SITE}/guide): hospitals, blood, licences and emergency numbers too
- [Who fixes what]({SITE}/bhopal/services): {len(load_services()["services"])} problems, the office responsible and how sure LIVABLE is. As data: {SITE}/bhopal/services.json
- [All zone offices]({SITE}/bhopal/zones)
- [All 85 ward councillors]({SITE}/bhopal/councillors). One ward: {SITE}/bhopal/ward/45 (any number from 1 to 85): councillor, likely zone office, PIN code, open complaints
- One PIN code: {SITE}/bhopal/pin/462016 (any Bhopal PIN code listed on a zone page): likely wards, councillors, zone offices
- [Planned power cuts, today and tomorrow]({SITE}/bhopal/power-cuts): newspaper lists of areas, by the day of the cut
- [All official numbers in Bhopal]({SITE}/)

## About

- [How the numbers are chosen]({SITE}/methodology#around)
- [Corrections]({SITE}/corrections)

Other cities on this site are in Beta and less complete.
"""


def around_css(css, used):
    """The rules of styles.css whose classes and ids the home page, the city pages and their scripts mention. styles.css stays the one place to edit."""
    words = set(re.findall(r"[\w-]+", used))

    def mentioned(sel):
        while (bare := re.sub(r":(?:not|is|has|where)\([^()]*\)", "", sel)) != sel:  # what is inside them may be missing without the rule being dead
            sel = bare
        return all(n in words for n in re.findall(r"[.#]([A-Za-z_][\w-]*)", re.sub(r"\[[^]]*\]|\d\.\d+", "", sel)))

    def keep(block):
        out, i = [], 0
        while (j := block.find("{", i)) >= 0:
            depth, k = 1, j + 1
            while depth:
                depth += {"{": 1, "}": -1}.get(block[k], 0)
                k += 1
            sel, body, i = block[i:j].strip(), block[j + 1:k - 1], k
            if sel.startswith(("@media", "@supports")):
                body = keep(body)
            elif not sel.startswith("@"):
                sel = ",".join(x for x in re.split(r",(?![^(]*\))", sel) if mentioned(x))
            if sel and body:
                out.append(f"{sel}{{{body.strip()}}}")
        return "\n".join(out)

    css = keep(re.sub(r"/\*.*?\*/", "", css, flags=re.S))
    css = re.sub(r"@keyframes ([\w-]+)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}\n?", lambda m: m[0] if css.count(m[1]) > 1 else "", css)
    return f"/* Cut from styles.css by backend/scripts/build_site_pages.py: only what the home page and the city pages use. Do not edit. */\n{css}\n"


def scale(css):
    """Lengths are written in px and sent as rem and em, so that a reader's larger text setting makes everything larger and the layout follows it."""
    def em(unit, m):
        return m[0] if float(m[1]) < 2 else f"{float(m[1]) / 16:.5f}".rstrip("0").rstrip(".") + unit
    parts = re.split(r'(url\("data:.*?"\)|@media[^{]*)', css)
    return "".join(re.sub(r"(?<![\w.#])(\d*\.?\d+)px", lambda m: em("em", m), p) if p.startswith("@media") else p if p.startswith("url(") else re.sub(r"(?<![\w.#])(\d*\.?\d+)px", lambda m: em("rem", m), p) for p in parts)


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()[:10]


def bundle(files):
    """Returns name(x): the address in b/ of a page's script or stylesheet, shrunk and named by its contents, so that it can be kept for a year.
    The mark is in the file's name, not after a "?": in the seconds between two deploys a phone then gets "not found", never an old file under a new address."""
    import minify  # here, not at the top: recheck_numbers.py uses this file without it
    done = {}

    def read(x):
        return files[x] if x in files else (FRONTEND / x).read_text(encoding="utf-8")

    def name(x):
        if x not in done:
            stem, kind = x.rsplit(".", 1)
            if kind == "css":
                text = minify.string("text/css", scale(read(x)).replace("url(fonts/", "url(../fonts/").replace("url(img/", "url(../img/"))
            else:
                text = "'use strict';\n" + "\n;".join(read(f) for f in BUNDLES.get(x, [x]))
                if x == "sky-worker.js":  # the worker carries sky.js itself
                    text = text.replace("importScripts('sky.js');", "")
                else:  # files that scripts load themselves
                    text = re.sub(r"'((?:nearme-data/)?[\w-]+\.(?:js|css))'", lambda m: m[0] if m[1] == "sw.js" else f"'{name(m[1])}'", text)
                text = minify.string("application/javascript", text)
            done[x] = f"b/{stem.replace('/', '-')}.{digest(text)}.{kind}"
            files[done[x]] = text
        return done[x]
    return name


def stamp(text, name):
    """A page's HTML with every script and stylesheet of ours at its address in b/. A page may name the plain file ("report.js"); this rewrites it."""
    return re.sub(r'((?:src|href)=")(/|(?:\.\./)*)(?:b/)?([\w-]+)(?:\.[0-9a-f]{10})?\.(js|css)"', lambda m: f'{m[1]}{m[2]}{name(f"{m[3]}.{m[4]}")}"', text)


def service_worker(text, home, reel, name):
    """sw.js with the list of files the home page, the phone numbers and the reel need offline, and a cache name that changes when any of them does."""
    rest = [name("sky-worker.js"), "icon.svg", "icon-192.png", "fonts/inter-tight-latin.woff2"]

    def own(page):
        return re.findall(r'(?:src|href)="(?:\.\./)*(b/[^"]+)"', page)
    lists = {"AROUND": ["./", *own(home), "around.webmanifest", *rest, "fonts/inter-tight-rupee.woff2", "fonts/instrument-serif.woff2", "fonts/instrument-serif-italic.woff2", "img/city/upper-lake-band-tall.webp", name("map-data.js"), name("map-places.js")], "REEL": ["reel", *own(reel), "around.webmanifest", *rest],
             "CITY": {c: name(f"around-{c}.js") for c in CITIES}}
    for key, files in lists.items():
        text = re.sub(rf"const {key}=.*;", lambda _: f"const {key}={json.dumps(files, separators=(',', ':'))};", text, count=1)
    return re.sub(r"const V='[^']*'", "const V='livable-" + digest(re.sub(r"const V='[^']*'", "", text) + home + reel) + "'", text, count=1)


def build():
    month = snapshot.month()
    data = load_data()
    template = (FRONTEND / "nearme.html").read_text(encoding="utf-8")
    files = {"index.html" if k == "bhopal" else f"nearme/{k}.html": city_page(template, data, k) for k in data["cities"]}
    files["hi/index.html"] = hindi_home(files["index.html"], data)
    services, channels = load_services(), json.loads((FRONTEND / "bhopal/channels.json").read_text(encoding="utf-8"))
    files |= {f"{h}guide/{k}.html": guide_page(data, services, channels, k, bool(h)) for k in GUIDES for h in ("", "hi/")} | {f"{h}guide.html": guide_index(data, bool(h)) for h in ("", "hi/")}
    files |= {f"{h}everything.html": everything_page(bool(h), month) for h in ("", "hi/")}
    files |= {f"{h}{city}/contacts.html": contacts_page(data, city, bool(h)) for city in ("bhopal", "dehradun") for h in ("", "hi/")}
    files |= bhopal_lists(data)
    files |= {f"{h}bhopal/power-cuts.html": power_cuts_page(data, bool(h)) for h in ("", "hi/")}
    areas = load_areas()
    files |= {f"{h}bhopal/zone-{s['area'].split()[1]}.html": zone_page(data, areas, s, bool(h)) for s in data["cities"]["bhopal"]["services"] if s.get("area") for h in ("", "hi/")}
    files |= area_pages(data, areas) | area_pages(data, areas, True)
    files["llms.txt"] = llms(data)
    files["nearme-services.js"] = services_js(services)
    files["channels.js"] = channels_js()
    files["zones.js"] = zones_js(data["cities"]["bhopal"], areas)
    files["bhopal/services.html"] = services_page(services, data)
    files["memory.html"] = memory_page((FRONTEND / "memory.html").read_text(encoding="utf-8"))
    files |= {f"{h}dehradun/city.html": doon_page(data, bool(h)) for h in ("", "hi/")}
    files["sitemap.xml"] = sitemap(data, areas["pins"]["list"], month)
    files["nearme.html"] = template
    for path in FRONTEND.rglob("*.html"):  # the pages written by hand
        files.setdefault(path.relative_to(FRONTEND).as_posix(), path.read_text(encoding="utf-8"))
    for page in [f for f in files if f.endswith(".html")]:
        files[page] = snapshot.pages(page, shell(page, files[page], month))
    pages = "".join(snapshot.plain(t) for n, t in files.items() if n.startswith(("index.html", "hi/index.html", "nearme")))
    scripts = "".join((FRONTEND / f).read_text(encoding="utf-8") for f in ("config.js", "nearme.js", "nearme-needs.js", "nearme-ads.js", "pill.js"))
    files["around.css"] = around_css((FRONTEND / "styles.css").read_text(encoding="utf-8"), pages + scripts)
    name = bundle(files)
    for page in [f for f in files if f.endswith(".html")]:
        files[page] = stamp(files[page], name)
    files["sw.js"] = service_worker((FRONTEND / "sw.js").read_text(encoding="utf-8"), snapshot.plain(files["index.html"]), files["reel.html"], name)
    return files


if __name__ == "__main__":
    for d in ("hi/dehradun", "nearme", "guide", "bhopal", "bhopal/ward", "bhopal/pin", "hi/guide", "hi/bhopal", "hi/bhopal/ward", "hi/bhopal/pin", "b"):
        (FRONTEND / d).mkdir(parents=True, exist_ok=True)
    if "--fresh" in sys.argv:
        snapshot.fetch(area_names(load_data()["cities"]["bhopal"], load_areas()))
    files = build()
    for old in (FRONTEND / "b").iterdir():
        if f"b/{old.name}" not in files:
            old.unlink()
    for name, text in files.items():
        (FRONTEND / name).write_text(text, encoding="utf-8")
        print("wrote", name)
