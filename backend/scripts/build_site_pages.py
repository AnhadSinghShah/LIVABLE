"""Build the static pages search engines read: one Near Me page per city and sitemap.xml.

Run after editing frontend/nearme.html, nearme-data.js or the page list below:
    python backend/scripts/build_site_pages.py
backend/tests/test_site_pages.py fails when the committed files are out of date.

Each nearme/<city>.html is nearme.html with the city's own title, description, address and
entries written into the HTML, so a crawler sees them without running JavaScript. nearme.js then
draws the interactive page over it, exactly as on nearme.html.
"""
import html
import json
import re
from pathlib import Path

SITE = "https://livable.pages.dev"
FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
# public pages, extensionless as Cloudflare Pages serves them
PAGES = ["/", "/nearme", "/reel", "/memory", "/about", "/methodology", "/corrections", "/privacy"]


def load_data():
    text = (FRONTEND / "nearme-data.js").read_text(encoding="utf-8")
    return json.loads(text.split("\nwindow.LIVABLE_NEARME=", 1)[1].rsplit(";", 1)[0])


def esc(s):
    return html.escape(str(s or ""), quote=True)


def tel(p):
    return re.sub(r"[^\d+]", "", p.get("tel") or p["n"])


def entries_html(data, city):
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
    if c.get("guides"):
        out.append(f' <h2>Report a problem in {esc(c["name"])}</h2>\n <ul class="nm-pre">')
        for g in c["guides"]:
            phones = ", ".join(f'<a href="tel:{esc(tel(p))}">{esc(p["n"])}</a> ({esc(p["label"])})' for p in g["phones"])
            srcs = ", ".join(f'<a href="{esc(x["url"])}">{esc(x["name"])}</a>' for x in g["src"])
            out.append(
                f'  <li><b>{esc(g["title"])}</b>. Who handles it: {esc(g["authority"])}. {" ".join(esc(x) for x in g["steps"])}'
                f'{" " + phones + "." if phones else ""} If it is not fixed: {esc(g["escalate"])} Not found yet: {esc(g["gap"])}'
                f' Sources: {srcs}, checked {esc(g["checked"])}.</li>')
        out.append(" </ul>")
    return "\n".join(out)


def city_page(template, data, city):
    c = data["cities"][city]
    have = [g["name"].lower() for g in data["groups"] if any(s["cat"] in g["cats"] for s in c["services"] + data["national"])]
    desc = (f"Official {', '.join(have[:-1])} and {have[-1]} contacts in {c['name']}, copied from government "
            f"and utility websites, each with its source and the date it was checked."
            f"{' Who handles water, sewage, garbage, road and power problems, and how to report them.' if c.get('guides') else ''} Free, no ads.")
    title = f"Near Me: public services in {c['name']} · LIVABLE"
    url = f"{SITE}/nearme/{city}"
    s = template
    # one level deeper: point relative links and files back up (CSP forbids <base>)
    s = re.sub(r'(href|src)="(?!https?:|#|/|\.\./|data:|tel:|mailto:)(?:\./)?([^"]*)"', r'\1="../\2"', s)
    s = re.sub(r"<title>.*?</title>", f"<title>{esc(title)}</title>", s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*"', rf'\g<1>{esc(desc)}"', s)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*"', rf'\g<1>{esc(title)}"', s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*"', rf'\g<1>{url}"', s)
    s = re.sub(r'(<link rel="canonical" href=")[^"]*"', rf'\g<1>{url}"', s)
    s = s.replace('<body class="docpage">', f'<body class="docpage" data-city="{city}">')
    s = s.replace('<h1 id="nmTitle">Find what you need nearby</h1>',
                  f'<h1 id="nmTitle">Find what you need nearby in {esc(c["name"])}</h1>')
    s = s.replace("water and electricity, each with", f"water and electricity in {esc(c['name'])}, each with", 1)
    others = " · ".join(f'<a href="{k}">{esc(v["name"])}</a>' for k, v in data["cities"].items() if k != city)
    s, n = re.subn(r'<div id="nm">.*?</div>',
                   lambda _: f'<div id="nm">\n{entries_html(data, city)}\n <p>Other cities: {others}</p>\n</div>', s, count=1, flags=re.S)
    assert n == 1, "nearme.html lost its <div id=\"nm\"> placeholder"
    assert f'data-city="{city}"' in s and url in s and "nm-pre" in s, city
    return s


def sitemap(data):
    urls = [(SITE + p, None) for p in PAGES]
    urls[1] = (urls[1][0], data["checked"])
    urls[2:2] = [(f"{SITE}/nearme/{k}", data["checked"]) for k in data["cities"]]
    rows = "".join(f"<url><loc>{u}</loc>{f'<lastmod>{d}</lastmod>' if d else ''}</url>\n" for u, d in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}</urlset>\n'


def build():
    data = load_data()
    template = (FRONTEND / "nearme.html").read_text(encoding="utf-8")
    files = {f"nearme/{k}.html": city_page(template, data, k) for k in data["cities"]}
    files["sitemap.xml"] = sitemap(data)
    return files


if __name__ == "__main__":
    (FRONTEND / "nearme").mkdir(exist_ok=True)
    for name, text in build().items():
        (FRONTEND / name).write_text(text, encoding="utf-8")
        print("wrote", name)
