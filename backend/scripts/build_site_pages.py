"""Build the static pages search engines and WhatsApp read, and sitemap.xml:
the contact list inside the home page (index.html), one page per Bhopal answer (fix/<need>), one per city (nearme/<city>),
Bhopal's councillor and zone office lists (bhopal/) and the timeline inside memory.html.

Run after editing frontend/nearme.html, bhopal/services.json, nearme-data.js or nearme-data/, styles.css, any script Around loads, representatives-data.js, memory-data.js, about.html (the shell of the bhopal/ lists) or the page list below:
    python backend/scripts/build_site_pages.py
backend/tests/test_site_pages.py fails when the committed files are out of date.

Each Around page is nearme.html with the city's own title, description, address and
entries written into the HTML, so a crawler sees them without running JavaScript. nearme.js then
draws the interactive page over it, exactly as on nearme.html.
"""
import hashlib
import html
import json
import re
from pathlib import Path

SITE = "https://livable.today"
# answer page titles, in the words people type into a search engine; the number is added from the data
TITLES = {
    "water": ("Bhopal nagar nigam water complaint number", ""),
    "water_dirty": ("Bhopal dirty water complaint number", "ganda paani"),
    "sewage": ("Bhopal sewage complaint number", "naali, nagar nigam"),
    "garbage": ("Bhopal garbage complaint number", "kachra, nagar nigam"),
    "drainage": ("Bhopal waterlogging complaint number", "paani bhar gaya"),
    "roads": ("Bhopal pothole complaint number", "kharab sadak"),
    "streetlight": ("Bhopal streetlight complaint number", "light band hai"),
    "power": ("Bhopal bijli complaint number", "power cut, MPEB"),
    "power_bill": ("Bhopal bijli bill complaint number", "MPEB"),
    "other": ("Bhopal park, toilet, encroachment complaint number", ""),
    "animals": ("Bhopal stray dog complaint number", "aawara kutte"),
    "licence": ("Bhopal shop licence help number", "nagar nigam"),
    "tax": ("Bhopal property tax help number", "nagar nigam"),
}
FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
# public pages, extensionless as Cloudflare Pages serves them
LABELS = {"verified": "Verified", "officially_reported": "Officially reported", "independently_reported": "Independently reported",
          "citizen_submitted": "Citizen submitted", "unconfirmed": "Unconfirmed", "disputed": "Disputed", "no_public_update_found": "No public update found"}
MON = "Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec".split()
PAGES = ["/", "/city", "/reel", "/memory", "/about", "/methodology", "/corrections", "/privacy", "/bhopal/services", "/bhopal/councillors", "/bhopal/zones"]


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
        first = a.get("first") or [("Or c" + who["step"][1:]) if zone else who["step"]]
        g = {"id": n["id"], "title": a["title"], "short": a.get("short", who["short"]),
             "authority": a.get("who") or who["name"] + (f", {a['branch']}" if a.get("branch") else ""),
             "aka": who.get("aka"), "zoned": bool(zone), "steps": zone + first + a.get("steps", []), "phones": who["phones"],
             "escalate": a.get("next", s["next"]), "src": [s["sources"][k] for k in a["sources"]]}
        # the office a letter goes to, and the Hindi twins of what the answer card shows
        g |= {"office": who["name"] + (f", {a['branch']}" if a.get("branch") else ""), "office_hi": who["name_hi"], "authority_hi": a.get("who_hi", who["name_hi"]),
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
    short = [{k: v for k, v in g.items() if k not in ("steps", "gap", "escalate")} for g in write_answers(s)]
    for g in short:
        g["src"] = [{"name": x["name"], "url": x["url"]} for x in g["src"]]
    return ("/* Built from bhopal/services.json by backend/scripts/build_site_pages.py. Do not edit. */\n"
            f"window.LIVABLE_SERVICES={json.dumps({'needs': needs, 'guides': short}, ensure_ascii=False, separators=(',', ':'))};\n")


STATUS = {"official": "An official page says so", "likely": "Likely", "unknown": "Not known yet"}


def services_page(s, data):
    pages = {g["id"] for g in data["cities"]["bhopal"]["guides"]}
    rows = []
    for x in s["services"]:
        who = s["authorities"][x["authority"]]
        call = x.get("call") or next((p["n"] for p in who.get("phones", [])), "")
        name = f'<a href="../fix/{x["need"]}">{esc(x["name"])}</a>' if x["need"] in pages else esc(x["name"])
        link = f'<br><a href="tel:{call}">{call}</a>' if call else ""
        ask = "Ask " if x["status"] == "unknown" else ""
        srcs = ", ".join(f'<a href="{esc(s["sources"][k]["url"])}">{esc(s["sources"][k]["name"])}</a>, checked {day(s["sources"][k]["checked"])}' for k in x["sources"])
        rows.append(f'  <tr id="{x["code"].lower()}"><td>{name}<br><span lang="hi">{esc(x["name_hi"])}</span></td>'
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
    return list_page("bhopal/services", "Who fixes what in Bhopal: nagar nigam, bijli and more · LIVABLE",
                     "Which office handles water, garbage, bijli, roads, trees, certificates and other problems in Bhopal, with the number to call and the source.", body)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def tel(p):
    return re.sub(r"[^\d+]", "", p.get("tel") or p["n"])


def called(p, calls):
    """When LIVABLE last called this number ("calls" in nearme-data/<city>.js), or nothing."""
    c = calls.get(tel(p))
    return f', last called by LIVABLE {day(c["called"])}, {"answered" if c["answered"] else "nobody answered"}' if c else ""


def phone_html(p, calls):
    return f'<a href="tel:{esc(tel(p))}">{esc(p["n"])}</a> ({esc(p["label"])}{called(p, calls)})'


def guides_html(city, guides, link=None, calls={}):
    """link: path to the fix/ folder; each guide with its own page then links to it"""
    out = [f' <h2>Who handles what in {esc(city)}</h2>\n <ul class="nm-pre">']
    for g in guides:
        phones = ", ".join(phone_html(p, calls) for p in g["phones"])
        srcs = ", ".join(f'<a href="{esc(x["url"])}">{esc(x["name"])}</a>' for x in g["src"])
        title = esc(g["title"]) if link is None or g["id"] not in TITLES else f'<a href="{link}fix/{g["id"]}">{esc(g["title"])}</a>'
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


def up(s):
    """one level deeper: point relative links and files back up (CSP forbids <base>)"""
    return re.sub(r'(href|src)="(?!https?:|#|/|\.\./|data:|tel:|mailto:)(?:\./)?([^"]*)"', r'\1="../\2"', s)


def head(s, title, desc, url):
    s = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*"', rf'\g<1>{esc(desc)}"', s)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*"', rf'\g<1>{esc(title)}"', s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*"', rf'\g<1>{url}"', s)
    return re.sub(r'(<link rel="canonical" href=")[^"]*"', rf'\g<1>{url}"', s)


def page(template, data, city, path, title, desc, body, sub="", need="", h1=""):
    """nearme.html as the page at `path`, with its own title, description, address and list."""
    name = data["cities"][city]["name"]
    url = f"{SITE}/{path}"
    s = template
    base = "../" if "/" in path else ""
    s = head(up(s) if base else s, title, desc, url)
    attrs = f' data-city="{city}"' + (f' data-base="{base}"' if base else "") + (f' data-need="{need}"' if need else "") + ("" if path.startswith("nearme/") else " data-home")
    s = s.replace('<body class="docpage">', f'<body class="docpage"{attrs}>')
    s = s.replace("One need, one official number.", f"One need, one official number in {esc(name)}.{sub}", 1)
    if h1:
        s = s.replace('<h1 id="nmTitle">What’s wrong?</h1>', f'<h1 id="nmTitle">{esc(h1)}</h1>', 1)
    s = s.replace("nearme-data/bhopal.js", f"nearme-data/{city}.js")
    if city != "bhopal":  # the record it links to is Bhopal's
        s = re.sub(r' <section class="ar-home ar-mem".*?</section>\n', "", s, flags=re.S)
    s, n = re.subn(r'<div id="nm">.*?</div>', lambda _: f'<div id="nm">\n{body}\n</div>', s, count=1, flags=re.S)
    assert n == 1, "nearme.html lost its <div id=\"nm\"> placeholder"
    assert f'data-city="{city}"' in s and url in s, path
    return s


def city_page(template, data, city):
    c = data["cities"][city]
    have = [g["name"].lower() for g in data["groups"] if any(s["cat"] in g["cats"] for s in c["services"] + data["national"])]
    desc = f"Official {', '.join(have[:-1])} and {have[-1]} numbers in {c['name']}, each with its source and the date it was checked. Free."
    others = " · ".join(f'<a href="{k}">{esc(v["name"])}</a>' for k, v in data["cities"].items() if k != city)
    return page(template, data, city, f"nearme/{city}", f"{c['name']} helpline numbers: who to call · LIVABLE", desc,
                f"{entries_html(data, city)}\n <p>Other cities: {others}</p>",
                sub="" if city == "bhopal" else " Beta: LIVABLE is working on Bhopal first.", h1=f"Who to call in {c['name']}")


def home_page(html_now, data):
    """index.html is written by hand; only Around's plain list inside it is filled in from the data.
    Hospitals, offices and zones are left to nearme/bhopal: with the same list on both, search engines would show only one of them."""
    body = entries_html(data, "bhopal", "", ("Emergency",)) + '\n <p><a href="nearme/bhopal">All official numbers in Bhopal: hospitals, offices, zones</a></p>'
    s, n = re.subn(r'<div id="nm">.*?</div>', lambda _: f'<div id="nm">\n{body}\n</div>', html_now, count=1, flags=re.S)
    assert n == 1, "index.html lost its <div id=\"nm\"> placeholder"
    return s


def fix_page(template, data, g):
    """One Bhopal answer: opens on the answer, and gives WhatsApp a card that names the problem and the number."""
    p = g["phones"][0]
    head, say = TITLES[g["id"]]
    return page(template, data, "bhopal", f"fix/{g['id']}", f"{head}: {p['n']}{f' ({say})' if say else ''}",
                f"Call {p['n']} ({p['label']}). Who handles it: {g['short']}. What to do if nobody answers. "
                f"From an official source, checked {day(g['checked'])}.",
                guides_html("Bhopal", [g], calls=data["cities"]["bhopal"].get("calls", {})), need=g["id"], h1=f"{g['title']} in Bhopal")


def day(v):
    y, m, d = v.split("-")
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
    s = up((FRONTEND / "about.html").read_text(encoding="utf-8")).replace(' aria-current="page"', "")
    s, n = re.subn(r'(<main id="main" class="wrap doc">).*?(</main>)', lambda m: f"{m[1]}\n{body}\n{m[2]}", s, count=1, flags=re.S)
    assert n == 1, "about.html lost its <main>"
    return head(s, title, desc, f"{SITE}/{path}")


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
        f'  <tr id="ward-{n}"><td>{n}. {esc(ward)}</td><td>{esc(names[n - 1][0])}<br><span lang="hi">{esc(names[n - 1][1])}</span></td>'
        f'<td><a href="zones#zone-{z}">Zone {z}</a></td></tr>' for n, z, ward, _ in w["list"])
    people = f""" <h1>Bhopal ward councillors: all 85 wards</h1>
 <p class="lede">Your councillor (parshad, पार्षद) represents your ward in Bhopal nagar nigam (नगर निगम), the municipal corporation.</p>
 <p>For a phone number, open <a href="{esc(url)}">the corporation’s own list</a>. For water, garbage or a broken road, <a href="../">call the office that fixes it</a> first.</p>
 <table class="mt-table">
  <thead><tr><th scope="col">Ward</th><th scope="col">Councillor</th><th scope="col">Likely zone</th></tr></thead>
  <tbody>
{rows}
  </tbody>
 </table>
 <h2>Where this comes from</h2>
 <p>Councillors: <a href="{esc(url)}">Bhopal Municipal Corporation, corporators list</a>. {LABELS["officially_reported"]}, checked {day(checked)}. The list shows no date and no party. Names are spelled as the corporation prints them.</p>
 <p>{zone_note}</p>"""
    zones = [s for s in b["services"] if s.get("area")]
    blocks = []
    for s in zones:
        n = int(s["area"].split()[1])
        phones = "".join(f'<li>{esc(p["label"])}: <a href="tel:{esc(tel(p))}">{esc(p["n"])}</a>{called(p, b.get("calls", {}))}</li>' for p in s["phones"])
        wards = ", ".join(f'<a href="councillors#ward-{x[0]}">{x[0]} {esc(x[2])}</a>' for x in w["list"] if x[1] == n)
        blocks.append(f' <h2 id="zone-{n}">Zone {n}</h2>\n <ul>{phones}</ul>\n <p>Likely wards: {wards}.</p>')
    src, seen = zones[0]["src"], min(s["checked"] for s in zones)
    offices = f""" <h1>Bhopal nagar nigam zone office numbers</h1>
 <p class="lede">All 21 zones of Bhopal Municipal Corporation (नगर निगम): the zonal officer, the garbage in-charge and the water and sewage engineer.</p>
 <p>Not sure of your zone? Find your ward in <a href="councillors">the ward list</a>, or call the city-wide number, <a href="tel:155304">155304</a>.</p>
{chr(10).join(blocks)}
 <h2>Where this comes from</h2>
 <p>Names and numbers: <a href="{esc(src["url"])}">{esc(src["name"])}</a>. {LABELS[zones[0]["label"]]}, checked {day(seen)}. A number LIVABLE has called shows the date beside it.</p>
 <p>{zone_note}</p>"""
    return {
        "bhopal/councillors.html": list_page("bhopal/councillors", "Bhopal ward councillor (parshad) list: all 85 wards · LIVABLE",
                                             "Who is the parshad of your ward in Bhopal? All 85 nagar nigam councillors by ward number, in English and Hindi, with the source and date.", people),
        "bhopal/zones.html": list_page("bhopal/zones", "Bhopal nagar nigam zone office numbers: all 21 zones · LIVABLE",
                                       "Phone numbers for all 21 Bhopal nagar nigam zones: zonal officer, garbage in-charge and water engineer, from the corporation’s own directory.", offices),
    }


def sitemap(data):
    """No lastmod: a date nobody updates is worse than none, and search engines treat it as optional."""
    urls = [SITE + p for p in PAGES]
    urls[1:1] = [f"{SITE}/fix/{g['id']}" for g in data["cities"]["bhopal"]["guides"]]
    urls += [f"{SITE}/nearme/{k}" for k in data["cities"]]
    rows = "".join(f"<url><loc>{u}</loc></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


def around_css(css, used):
    """The rules of styles.css whose classes and ids Around's pages and scripts mention. styles.css stays the one place to edit."""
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
    return f"/* Cut from styles.css by backend/scripts/build_site_pages.py: only what Around uses. Do not edit. */\n{css}\n"


def stamp(files):
    """Each script and stylesheet address ends in a mark made from the file's own contents, so a changed file is always fetched and an unchanged one never is."""
    def mark(m):
        name = m[3]
        text = files[name] if name in files else (FRONTEND / name).read_text(encoding="utf-8")
        return f'{m[1]}{m[2]}{name}?v={hashlib.sha256(text.encode()).hexdigest()[:10]}"'
    for name, text in files.items():
        if name.startswith(("index.html", "nearme.html", "nearme/", "fix/")):
            files[name] = re.sub(r'((?:src|href)=")((?:\.\./)*)([\w/-]+\.(?:js|css))(?:\?v=\w+)?"', mark, text)


def service_worker(text, home):
    """sw.js with the list of files Around needs offline, and a cache name that changes when any of them does."""
    files = ["./", *re.findall(r'(?:src|href)="([\w/-]+\.(?:js|css)\?v=\w+)"', home), "sky-worker.js", "around.webmanifest", "icon.svg", "icon-192.png",
             "fonts/inter-tight-latin.woff2", "fonts/inter-tight-rupee.woff2"]
    text = re.sub(r"const AROUND=\[.*?\];", lambda _: f"const AROUND={json.dumps(files, separators=(',', ':'))};", text, count=1, flags=re.S)
    return re.sub(r"const V='[^']*'", "const V='livable-" + hashlib.sha256((re.sub(r"const V='[^']*'", "", text) + home).encode()).hexdigest()[:10] + "'", text, count=1)


def build():
    data = load_data()
    template = (FRONTEND / "nearme.html").read_text(encoding="utf-8")
    files = {f"nearme/{k}.html": city_page(template, data, k) for k in data["cities"]}
    files["index.html"] = home_page((FRONTEND / "index.html").read_text(encoding="utf-8"), data)
    files |= {f"fix/{g['id']}.html": fix_page(template, data, g) for g in data["cities"]["bhopal"]["guides"]}
    files |= bhopal_lists(data)
    services = load_services()
    files["nearme-services.js"] = services_js(services)
    files["bhopal/services.html"] = services_page(services, data)
    files["memory.html"] = memory_page((FRONTEND / "memory.html").read_text(encoding="utf-8"))
    files["sitemap.xml"] = sitemap(data)
    files["nearme.html"] = template
    pages = "".join(t for n, t in files.items() if n.startswith(("index.html", "nearme", "fix/")))
    scripts = "".join((FRONTEND / f).read_text(encoding="utf-8") for f in ("nearme.js", "nearme-needs.js", "nearme-ads.js", "home.js", "hero.js", "sky.js", "reel-cards.js"))
    files["around.css"] = around_css((FRONTEND / "styles.css").read_text(encoding="utf-8"), pages + scripts)
    stamp(files)
    files["sw.js"] = service_worker((FRONTEND / "sw.js").read_text(encoding="utf-8"), files["index.html"])
    return files


if __name__ == "__main__":
    for d in ("nearme", "fix", "bhopal"):
        (FRONTEND / d).mkdir(exist_ok=True)
    for name, text in build().items():
        (FRONTEND / name).write_text(text, encoding="utf-8")
        print("wrote", name)
