"""Build the static pages search engines and WhatsApp read, and sitemap.xml:
the home page (index.html, Around for Bhopal), one page per Bhopal answer (fix/<need>) and one per city (nearme/<city>).

Run after editing frontend/nearme.html, nearme-data.js or the page list below:
    python backend/scripts/build_site_pages.py
backend/tests/test_site_pages.py fails when the committed files are out of date.

Each page is nearme.html with the city's own title, description, address and
entries written into the HTML, so a crawler sees them without running JavaScript. nearme.js then
draws the interactive page over it, exactly as on nearme.html.
"""
import html
import json
import re
from pathlib import Path

THESIS = "Around: the trusted way to fix any civic problem in Bhopal"
SITE = "https://livable.pages.dev"
# answer page titles, in the words people type into a search engine; the number is added from the data
TITLES = {
    "water": ("Bhopal water complaint", "paani nahi aaya"),
    "sewage": ("Bhopal sewage complaint", "naali overflow"),
    "garbage": ("Bhopal garbage complaint", "kachra nahi utha"),
    "drainage": ("Bhopal waterlogging complaint", "paani bhar gaya"),
    "roads": ("Bhopal pothole complaint", "road toot gayi"),
    "streetlight": ("Bhopal streetlight complaint", "light band hai"),
    "power": ("Bhopal power cut complaint", "bijli chali gayi"),
    "other": ("Bhopal park, toilet or encroachment complaint", ""),
    "animals": ("Bhopal stray dog complaint", "aawara kutte"),
    "licence": ("Bhopal shop licence help", ""),
    "tax": ("Bhopal property tax help", ""),
}
FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
# public pages, extensionless as Cloudflare Pages serves them
PAGES = ["/", "/city", "/reel", "/memory", "/about", "/methodology", "/corrections", "/privacy"]


def load_data():
    text = (FRONTEND / "nearme-data.js").read_text(encoding="utf-8")
    return json.loads(text.split("\nwindow.LIVABLE_NEARME=", 1)[1].rsplit(";", 1)[0])


def esc(s):
    return html.escape(str(s or ""), quote=True)


def tel(p):
    return re.sub(r"[^\d+]", "", p.get("tel") or p["n"])


def guides_html(city, guides, link=None):
    """link: path to the fix/ folder; each guide with its own page then links to it"""
    out = [f' <h2>Who handles what in {esc(city)}</h2>\n <ul class="nm-pre">']
    for g in guides:
        phones = ", ".join(f'<a href="tel:{esc(tel(p))}">{esc(p["n"])}</a> ({esc(p["label"])})' for p in g["phones"])
        srcs = ", ".join(f'<a href="{esc(x["url"])}">{esc(x["name"])}</a>' for x in g["src"])
        title = esc(g["title"]) if link is None or g["id"] not in TITLES else f'<a href="{link}fix/{g["id"]}">{esc(g["title"])}</a>'
        out.append(
            f'  <li><b>{title}</b>. Who handles it: {esc(g["authority"])}. {" ".join(esc(x) for x in g["steps"])}'
            f'{" " + phones + "." if phones else ""} If it is not fixed: {esc(g["escalate"])} Not found yet: {esc(g["gap"])}'
            f' Sources: {srcs}, checked {esc(g["checked"])}.</li>')
    out.append(" </ul>")
    return "\n".join(out)


def entries_html(data, city, base="../"):
    c = data["cities"][city]
    services = c["services"] + data["national"]
    out = []
    zoned = [s for s in services if s.get("area")]
    sections = [(g["name"], [s for s in services if s["cat"] in g["cats"] and not s.get("area")]) for g in data["groups"]]
    if zoned:
        sections.append(("Area offices", zoned))
    for name, items in sections:
        if not items:
            continue
        out.append(f' <h2>{esc(name)} in {esc(c["name"])}</h2>\n <ul class="nm-pre">')
        for s in items:
            phones = ", ".join(f'<a href="tel:{esc(tel(p))}">{esc(p["n"])}</a> ({esc(p["label"])})' for p in s["phones"])
            out.append(
                f'  <li><b>{esc(s["name"])}</b>{" (" + esc(s["area"]) + ")" if s.get("area") else ""}. {phones or "No verified contact found."}'
                f'{" " + esc(s["address"]) + "." if s["address"] else ""}'
                f' Source: <a href="{esc(s["src"]["url"])}">{esc(s["src"]["name"])}</a>, checked {esc(s["checked"])}.</li>')
        out.append(" </ul>")
    if guides := c.get("guides", []) + data.get("guides", []):
        out.append(guides_html(c["name"], guides, base if city == "bhopal" else None))
    return "\n".join(out)


def page(template, data, city, path, title, desc, body, sub="", need="", canonical="", h1=""):
    """nearme.html as the page at `path` ("" is the home page), with its own title, description, address and list."""
    name = data["cities"][city]["name"]
    url = f"{SITE}/{path}"
    s = template
    base = "../" if "/" in path else ""
    if base:  # one level deeper: point relative links and files back up (CSP forbids <base>)
        s = re.sub(r'(href|src)="(?!https?:|#|/|\.\./|data:|tel:|mailto:)(?:\./)?([^"]*)"', r'\1="../\2"', s)
    s = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*"', rf'\g<1>{esc(desc)}"', s)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*"', rf'\g<1>{esc(title)}"', s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*"', rf'\g<1>{url}"', s)
    s = re.sub(r'(<link rel="canonical" href=")[^"]*"', rf'\g<1>{canonical or url}"', s)
    attrs = f' data-city="{city}"' + (f' data-base="{base}"' if base else "") + (f' data-need="{need}"' if need else "") + ("" if path.startswith("nearme/") else " data-home")
    s = s.replace('<body class="docpage">', f'<body class="docpage"{attrs}>')
    s = s.replace("One need, one official number.", f"One need, one official number in {esc(name)}.{sub}", 1)
    if h1:
        s = s.replace('<h1 id="nmTitle">What’s wrong?</h1>', f'<h1 id="nmTitle">{esc(h1)}</h1>', 1)
    if city != "bhopal":  # the record it links to is Bhopal's
        s = re.sub(r' <section class="ar-home ar-mem".*?</section>\n', "", s, flags=re.S)
    s, n = re.subn(r'<div id="nm">.*?</div>', lambda _: f'<div id="nm">\n{body}\n</div>', s, count=1, flags=re.S)
    assert n == 1, "nearme.html lost its <div id=\"nm\"> placeholder"
    assert f'data-city="{city}"' in s and url in s, path
    return s


def city_page(template, data, city):
    c = data["cities"][city]
    have = [g["name"].lower() for g in data["groups"] if any(s["cat"] in g["cats"] for s in c["services"] + data["national"])]
    desc = (f"Official {', '.join(have[:-1])} and {have[-1]} contacts in {c['name']}, copied from government "
            f"and utility websites, each with its source and the date it was checked."
            f"{' Who handles water, sewage, garbage, road and power problems, and how to report them.' if c.get('guides') else ''} Always free.")
    others = " · ".join(f'<a href="{k}">{esc(v["name"])}</a>' for k, v in data["cities"].items() if k != city)
    # Bhopal's page repeats the home page, so search engines are pointed there
    return page(template, data, city, f"nearme/{city}", f"Around {c['name']}: who to call for public services · LIVABLE", desc,
                f"{entries_html(data, city)}\n <p>Other cities: {others}</p>",
                sub="" if city == "bhopal" else " Beta: LIVABLE is working on Bhopal first.", canonical=f"{SITE}/" if city == "bhopal" else "")


def home_page(template, data):
    return page(template, data, "bhopal", "", f"{THESIS} · LIVABLE",
                f"{THESIS}. No water, garbage, power cut, drain, pothole or hospital: say what’s wrong in Hindi, Hinglish or English and "
                "get the one official number to call, with its source. Free.", entries_html(data, "bhopal", ""))


def fix_page(template, data, g):
    """One Bhopal answer: opens on the answer, and gives WhatsApp a card that names the problem and the number."""
    p = g["phones"][0] if g["phones"] else None
    call = f"call {p['n']}" if p else f"apply to {g['short']}"
    head, say = TITLES[g["id"]]
    return page(template, data, "bhopal", f"fix/{g['id']}", f"{head}: {call}{f' ({say})' if say else ''} · Around",
                f"Who handles it: {g['authority']}. {'Call ' + p['n'] + ' (' + p['label'] + '). ' if p else ''}"
                f"Official source, checked {g['checked']}, and what to do if nobody answers.",
                guides_html("Bhopal", [g]), need=g["id"], h1=f"{g['title']} in Bhopal")


def sitemap(data):
    urls = [(SITE + p, None) for p in PAGES]
    urls[0] = (urls[0][0], data["checked"])
    urls[1:1] = [(f"{SITE}/fix/{g['id']}", g["checked"]) for g in data["cities"]["bhopal"]["guides"]]
    urls += [(f"{SITE}/nearme/{k}", data["checked"]) for k in data["cities"] if k != "bhopal"]
    rows = "".join(f"<url><loc>{u}</loc>{f'<lastmod>{d}</lastmod>' if d else ''}</url>\n" for u, d in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


def build():
    data = load_data()
    template = (FRONTEND / "nearme.html").read_text(encoding="utf-8")
    files = {f"nearme/{k}.html": city_page(template, data, k) for k in data["cities"]}
    files["index.html"] = home_page(template, data)
    files |= {f"fix/{g['id']}.html": fix_page(template, data, g) for g in data["cities"]["bhopal"]["guides"]}
    files["sitemap.xml"] = sitemap(data)
    return files


if __name__ == "__main__":
    for d in ("nearme", "fix"):
        (FRONTEND / d).mkdir(exist_ok=True)
    for name, text in build().items():
        (FRONTEND / name).write_text(text, encoding="utf-8")
        print("wrote", name)
