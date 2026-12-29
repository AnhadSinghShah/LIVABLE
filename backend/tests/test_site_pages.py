"""The per-city Near Me pages and sitemap.xml are generated; they must match their sources."""
import gzip
import hashlib
import html
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("build_site_pages", ROOT / "backend" / "scripts" / "build_site_pages.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def test_generated_pages_are_up_to_date():
    for name, text in build.build().items():
        path = ROOT / "frontend" / name
        assert path.exists() and path.read_text(encoding="utf-8") == text, \
            f"{name} is stale: run python backend/scripts/build_site_pages.py"


def test_city_pages_carry_their_city_and_entries():
    data = build.load_data()
    files = build.build()
    for city, c in data["cities"].items():
        page = files[f"nearme/{city}.html"]
        assert f'<link rel="canonical" href="https://livable.today/nearme/{city}">' in page
        assert f'data-city="{city}"' in page and 'href="../b/around.' in page and f'src="../b/around-{city}.' in page
        for s in c["services"]:
            assert build.esc(s["name"]) in page, s["id"]
        # the other cities are Beta: their pages stay open but are not offered to search engines yet
        assert (f"https://livable.today/nearme/{city}</loc>" in files["sitemap.xml"]) == (city == "bhopal")


def test_home_is_around_for_bhopal_and_each_answer_has_its_own_card():
    data, files = build.load_data(), build.build()
    home = files["index.html"]
    assert "data-home" in home and "What’s wrong?" in home and "<title>LIVABLE Bhopal: know your city, fix it with Around</title>" in home
    assert 'href="city#news"' in home and '"@type": "WebSite"' in home and "What’s wrong?" not in (ROOT / "frontend" / "city.html").read_text(encoding="utf-8")
    for g in data["cities"]["bhopal"]["guides"]:
        page = files[f"fix/{g['id']}.html"]
        assert f'data-need="{g["id"]}"' in page and 'src="../b/around-bhopal.' in page and f"https://livable.today/fix/{g['id']}</loc>" in files["sitemap.xml"]
        assert f'<title>{build.TITLES[g["id"]][0]}: {g["phones"][0]["n"]}' in page and build.esc(g["aka"]) in page
        assert f'<h1 id="nmTitle">{build.esc(g["title"])} in Bhopal</h1>' in page
        assert f'href="fix/{g["id"]}"' in home and f'href="../fix/{g["id"]}"' in files["nearme/bhopal.html"]


def test_home_opens_on_bhopal_then_around_then_the_other_two_features():
    home = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
    order = [home.index(x) for x in ('id="h-hero">Bhopal', 'id="nmTitle"', 'class="wrap duo"', "Today in Bhopal", "How Bhopal is doing")]
    assert order == sorted(order) and home.count("<section") == 5
    assert '<link rel="canonical" href="https://livable.today/">' in home and '<a class="on" aria-current="page" href="./">' in home
    # the same versions of Around's scripts as every other Around page
    scripts = r'<script src="(b/\S+)" defer'
    assert re.findall(scripts, home.split("</head>")[0]) == re.findall(scripts, (ROOT / "frontend" / "nearme.html").read_text(encoding="utf-8"))


def test_home_script_matches_city_memory():
    # home.js repeats app.js line for line, so the air bands and labels cannot drift apart
    app = set((ROOT / "frontend" / "app.js").read_text(encoding="utf-8").splitlines())
    copied = (ROOT / "frontend" / "home.js").read_text(encoding="utf-8").split("// ---- copied from app.js\n")[1].split("// ---- end of copy")[0]
    assert [x for x in copied.splitlines() if x not in app] == []


def test_the_written_list_survives_the_script():
    # search engines read the page after nearme.js has drawn over it
    js = (ROOT / "frontend" / "nearme.js").read_text(encoding="utf-8")
    assert "${fallback}</details>" in js and "const fallback=box.innerHTML" in js


def test_first_paint_is_the_finished_page():
    # the scripts sit in the head and hold the first paint; at the end of the body they made the page jump on slow phones
    page = build.build()["fix/water.html"]
    head, body = page.split("</head>")
    assert head.count(' defer blocking="render"></script>') == 2 and "around-bhopal" in head and "around-bhopal" not in body


def around_pages():
    return {n: t for n, t in build.build().items() if n.startswith(("index.html", "nearme.html", "nearme/", "fix/", "hi/fix/"))}


def scripts_and_styles(page):
    """Every script and stylesheet of ours that a page names, as written."""
    tags = re.findall(r"<script[^>]*\bsrc=[^>]*>|<link[^>]*\brel=\"stylesheet\"[^>]*>", page)
    return [x for x in (re.search(r'(?:src|href)="([^"]+)"', t)[1] for t in tags) if not x.startswith("https://")]


def test_every_page_names_its_files_by_their_contents():
    # an unmarked script is kept by phones and runs, old, in a new page: /report stuck on "Loading…" on 27 Dec 2026
    site = ROOT / "frontend"
    for path in site.rglob("*.html"):
        for address in scripts_and_styles(path.read_text(encoding="utf-8")):
            f = re.fullmatch(r"(?:/|(?:\.\./)*)(b/[\w-]+\.([0-9a-f]{10})\.(?:js|css))", address)
            assert f, f"{path.name}: {address} has no version mark: run python backend/scripts/build_site_pages.py"
            assert f[2] == hashlib.sha256((site / f[1]).read_bytes()).hexdigest()[:10], (path.name, address)
    # files that scripts load themselves
    for path in (x for x in (site / "b").glob("*.js") if not x.name.startswith("sky-worker.")):  # the worker holds sky.js but starts no worker
        for f in re.findall(r"""["'`]([^"'`\s]+\.(?:js|css))["'`]""", path.read_text(encoding="utf-8")):
            assert f.lstrip("/") == "sw.js" or re.fullmatch(r"b/[\w-]+\.[0-9a-f]{10}\.(?:js|css)", f) and (site / f).is_file(), (path.name, f)


def test_no_old_copies_are_left_behind():
    assert {f"b/{p.name}" for p in (ROOT / "frontend" / "b").iterdir()} == {n for n in build.build() if n.startswith("b/")}


def test_a_changed_script_changes_its_address():
    page = '<script src="/report.js" defer></script><link rel="stylesheet" href="../b/civic.0000000000.css"><script src="https://a.b/c.js"></script>'
    one, two = (build.stamp(page, build.bundle({"report.js": f"window.x={t}", "civic.css": "a{x:1}"})) for t in (1, 2))
    assert one != two and one == build.stamp(one, build.bundle({"report.js": "window.x=1", "civic.css": "a{x:1}"})) and '<script src="https://a.b/c.js">' in one
    assert re.search(r'href="\.\./b/civic\.[0-9a-f]{10}\.css"', one)


def test_each_page_loads_few_scripts_and_only_its_own():
    for path in (ROOT / "frontend").rglob("*.html"):
        page = path.read_text(encoding="utf-8")
        scripts = [x for x in scripts_and_styles(page) if x.endswith(".js")]
        later = re.findall(r'<script type="later" src="([^"]+)"', page)
        assert len(scripts) - len(later) <= (3 if path.name in ("power-cuts.html", "councillors.html") or path.parent.name in ("ward", "pin") else 2) and len(later) <= 1, (path.name, scripts)
    assert not [n for n in build.BUNDLES if n != "around-dehradun.js" and "nearme-data/dehradun.js" in build.BUNDLES[n]]
    # Around's search and 112 come first; the swipe cards, the moving picture and the pill wait until the page is on the screen
    home = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
    assert re.search(r'<script type="later" src="b/home-later\.', home) and "nearme.js" in build.BUNDLES["around-bhopal.js"]
    assert {"reel-cards.js", "hero.js", "pill.js", "home.js"} <= set(build.BUNDLES["home-later.js"])


def test_pages_that_ask_the_database_at_once_open_the_connection_early():
    # not /report and /admin: they ask only after someone types, and the browser drops an unused connection within seconds
    site = ROOT / "frontend"
    host = re.search(r"supabaseUrl:'([^']+)'", (site / "config.js").read_text(encoding="utf-8"))[1]
    for name in ("index", "nearme", "nearme/delhi", "fix/water", "hi/fix/water", "city", "reel", "track", "month", "corrections", "bhopal/power-cuts"):
        assert f'<link rel="preconnect" href="{host}" crossorigin>' in (site / f"{name}.html").read_text(encoding="utf-8"), name


def test_cache_rules():
    rules, rule = {}, None
    for line in (ROOT / "frontend" / "_headers").read_text(encoding="utf-8").splitlines():
        if line.startswith("/"):
            rule = rules[line] = []
        elif line.startswith("  "):
            rule.append(line.strip())
    assert "Cache-Control: no-cache" in rules["/*"]
    for path, r in rules.items():  # Cloudflare joins the values of every rule that fits, so each one drops the page rule first
        own = [i for i, x in enumerate(r) if x.startswith("Cache-Control")]
        assert path == "/*" or not own or r.index("! Cache-Control") < own[0], path
    assert all("Cache-Control: public, max-age=31536000, immutable" in rules[x] for x in ("/b/*", "/fonts/*")) and "Cache-Control: no-cache" in rules["/sw.js"]


def test_a_page_carries_only_its_own_city():
    for name, page in around_pages().items():
        city = name.split("/")[1][:-5] if name.startswith("nearme/") else "bhopal"
        assert re.findall(r'src="(?:\.\./)*b/around-(\w+)\.', page) == [city] and f"nearme-data/{city}.js" in build.BUNDLES[f"around-{city}.js"], name
        assert "styles.css" not in page and "fonts/inter-tight-latin-ext" not in page


def test_around_stylesheet_drops_only_what_no_page_mentions():
    css = ".a,.b:not(.gone){x:1}.gone{x:1}/* .a{} */@media (min-width:1px){.gone{x:1}#c.a{x:2}}@media print{.gone{x:1}}@keyframes k{to{x:1}}@keyframes dead{to{x:1}}p:is(.gone,.a){animation:k}[data-x=\"1.a\"]{y:.5}"
    out = build.around_css(css, 'class="a b" id="c"').split("*/\n", 1)[1]
    assert re.sub(r"\s", "", out) == '.a,.b:not(.gone){x:1}@media(min-width:1px){#c.a{x:2}}@keyframesk{to{x:1}}p:is(.gone,.a){animation:k}[data-x="1.a"]{y:.5}'


def test_home_page_stays_under_150_kb():
    # everything the phone fetches on a first visit, as Cloudflare sends it, before the live news and air readings
    site, home = ROOT / "frontend", (ROOT / "frontend/index.html").read_text(encoding="utf-8")
    text = ["index.html", *scripts_and_styles(home), next(n for n in build.build() if n.startswith("b/sky-worker."))]
    size = sum(len(gzip.compress((site / f).read_bytes(), 6)) for f in text)
    size += sum((site / f"fonts/inter-tight-{f}.woff2").stat().st_size for f in ("latin", "rupee"))
    assert size < 150_000, size


def test_offline_copy_lists_files_that_exist():
    # one missing file and the browser saves nothing at all
    sw = build.build()["sw.js"]
    around, reel = (re.findall(r"['\"]([^'\"]+)['\"]", re.search(rf"const {k}=\[(.*?)\];", sw, re.S)[1]) for k in ("AROUND", "REEL"))
    for f in around + reel:
        f = f.split("?")[0]
        assert f == "./" or (ROOT / "frontend" / f).is_file() or (ROOT / "frontend" / f"{f}.html").is_file(), f
    assert {"./", "fonts/inter-tight-latin.woff2"} < set(around) and any(f.startswith("b/around-bhopal.") for f in around)
    cities = json.loads(re.search(r"const CITY=(.*?);", sw)[1])
    assert set(cities) == set(build.load_data()["cities"]) and all((ROOT / "frontend" / f).is_file() for f in cities.values())
    assert re.search(r"const V='livable-[0-9a-f]{10}'", sw)


def test_timeline_is_in_the_page_itself():
    page = build.build()["memory.html"]
    assert page.count('class="mem-e"') >= 14 and "Loading" not in page and "memory.js" not in page


def test_links_use_the_address_the_site_serves():
    # Cloudflare Pages redirects /city.html to /city
    for path in [*(ROOT / "frontend").glob("*.html"), *(ROOT / "frontend").glob("*/**/*.html")]:
        assert not re.search(r'href="(?!https?:)[^"]*\.html', path.read_text(encoding="utf-8")), path.name


def test_descriptions_fit_a_search_result():
    for path in [*(ROOT / "frontend").glob("*.html"), *(ROOT / "frontend").glob("*/**/*.html")]:
        for d in re.findall(r'<meta name="description" content="([^"]*)"', path.read_text(encoding="utf-8")):
            assert len(d) <= 160, f"{path.name}: {len(d)}"


def test_home_does_not_repeat_the_bhopal_list():
    files = build.build()
    hospital = next(s["name"] for s in build.load_data()["cities"]["bhopal"]["services"] if s["cat"] == "hospital")
    assert build.esc(hospital) in files["nearme/bhopal.html"] and build.esc(hospital) not in files["index.html"]
    assert 'href="nearme/bhopal">All official numbers' in files["index.html"]


def test_bhopal_lists_are_complete_and_linked():
    files = build.build()
    people, zones = files["bhopal/councillors.html"], files["bhopal/zones.html"]
    assert [int(n) for n in re.findall(r'<tr id="ward-(\d+)"', people)] == list(range(1, 86))
    assert [int(n) for n in re.findall(r'<h2 id="zone-(\d+)"', zones)] == list(range(1, 22))
    assert sorted(int(n) for n in re.findall(r'href="ward/(\d+)"', zones)) == list(range(1, 86))
    assert not re.search(r"(?<!\d)[6-9]\d{9}(?!\d)", people), "no councillor's personal number"
    assert 'href="bhopal/councillors"' in files["index.html"] and 'href="../bhopal/zones"' in files["fix/water.html"]


def search_pages():
    """Every page search engines are sent to for a Bhopal problem or zone, by its address."""
    return {n[:-5]: t for n, t in build.build().items() if re.match(r"(hi/)?(fix/|bhopal/(zone-|ward/|pin/|power-cuts|councillors))", n)}


def test_every_answer_and_zone_has_a_page_in_both_languages_that_name_each_other():
    pages, sitemap = search_pages(), build.build()["sitemap.xml"]
    english = [p for p in pages if not p.startswith("hi/")]
    assert len(english) == 13 + 21 + 85 + 32 + 2 and {"hi/" + p for p in english} == set(pages) - set(english)
    for path, page in pages.items():
        en = path.removeprefix("hi/")
        assert f'<html lang="{"hi" if en != path else "en"}">' in page, path
        assert re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="https://livable.today/([^"]+)">', page) == [("en", en), ("hi", "hi/" + en), ("x-default", en)], path
        assert f'<link rel="canonical" href="https://livable.today/{path}">' in page and f"https://livable.today/{path}</loc>" in sitemap, path


def test_no_two_pages_share_a_title_or_description():
    files = {n: t for n, t in build.build().items() if n.endswith(".html") and n not in ("nearme.html", "404.html") and "<title>" in t}
    for tag in (r"<title>(.*?)</title>", r'<meta name="description" content="([^"]*)"'):
        found = [re.search(tag, t)[1] for t in files.values()]
        assert len(set(found)) == len(found), [x for x in found if found.count(x) > 1]


def test_structured_data_holds_only_official_numbers():
    b = build.load_data()["cities"]["bhopal"]
    official = {build.tel(p) for s in b["services"] if s["label"] == "officially_reported" for p in s["phones"]}
    for path, page in search_pages().items():
        if not re.match(r"(hi/)?(fix/|bhopal/zone-)", path):  # the ward and PIN pages have a test of their own
            continue
        [text] = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page)
        thing, trail = json.loads(text)["@graph"]
        numbers = [thing["telephone"]] if "zone-" in path else [x["telephone"] for x in thing["availableChannel"]["servicePhone"]]
        assert thing["@type"] == ("GovernmentOffice" if "zone-" in path else "GovernmentService")
        assert numbers and set(numbers) <= official and all(f'href="tel:{n}"' in page for n in numbers), path
        assert thing["subjectOf"]["url"].startswith("https://") and html.escape(thing["subjectOf"]["url"]) in page, path
        assert trail["@type"] == "BreadcrumbList" and [x["position"] for x in trail["itemListElement"]] == [1, 2, 3]
        assert trail["itemListElement"][2]["item"] == f"https://livable.today/{path}"
    # who keeps a road, a park or a public toilet is not confirmed, so the markup names the help line and not the problem
    assert '"name": "BMC Help", "provider"' in search_pages()["fix/roads"] and '"name": "BMC Help", "provider"' in search_pages()["fix/other"]


def test_zone_pages_carry_their_officers_and_say_what_is_missing():
    data, areas, pages = build.load_data(), build.load_areas(), search_pages()
    b = data["cities"]["bhopal"]
    zone_of = {x[0]: x[1] for x in b["wards"]["list"]}
    whole = 0
    for s in b["services"]:
        if not s.get("area"):
            continue
        n = int(s["area"].split()[1])
        en, hi = pages[f"bhopal/zone-{n}"], pages[f"hi/bhopal/zone-{n}"]
        for page in (en, hi):
            assert all(f'href="tel:{p["n"]}"' in page for p in s["phones"]) and build.esc(s["src"]["url"]) in page
            assert sorted(map(int, re.findall(r'href="[./a-z]*ward/(\d+)"', page))) == sorted(w for w, z in zone_of.items() if z == n)
        assert "LIVABLE hasn’t found this yet" in en and "LIVABLE को यह अभी नहीं मिला" in hi  # no address is published
        # a colony is "likely in this zone" only when every ward it touches is in it
        likely = re.search(r"Colonies</h2>\n <p>Likely in this zone: (.*?)\.", en)
        names = {r[0] for r in areas["colonies"]["list"] if {zone_of[w] for w in r[2]} == {n} and len(r) < 5}
        assert set(html.unescape(likely[1]).split(", ") if likely else []) == names, n
        whole += len(names)
    assert whole > 20


def test_hindi_pages_are_written_in_hindi():
    names = {x["name"] for x in build.load_services()["sources"].values()}
    for path, page in search_pages().items():
        if not path.startswith("hi/"):
            continue
        main = re.search(r"<main.*?</main>", page, re.S)[0]
        main = re.sub(r'<a [^>]*lang="en">.*?</a>|<ol class="chg".*?</ol>', "", main, flags=re.S)  # headlines stay as printed
        text = html.unescape(re.sub(r"<[^>]+>", " ", main))
        for name in sorted(names | {"Bhopal Municipal Corporation, Telephone Directory: Zone Officers", "Free Press Journal, 6 Sep 2022", "Free Press Journal", "District Bhopal, Electricity; 1912 numbers from the MPCZ portal"}, key=len, reverse=True):
            text = text.replace(name, "")
        english = set(re.findall(r"[A-Za-z][a-z]{2,}", re.sub(r"\S+\.gov\.in", "", text))) - {"Around", "Help", "Online", "Payment", "Open", "Street", "Map", "Data", "Meet", "Whats", "App", "Fix"}
        assert not english, (path, english)


def test_llms_txt_lists_the_pages_that_exist():
    files = build.build()
    links = re.findall(r"https://livable\.today/([\w/.-]+)", files["llms.txt"])
    assert len(links) > 2 * 34 and all((ROOT / "frontend" / x).exists() or (ROOT / "frontend" / f"{x}.html").exists() for x in links)


def test_know_your_city_is_named_the_same_everywhere():
    for name, page in build.build().items():
        assert "city memory" not in page.lower(), name
        if name.startswith("hi/"):
            assert page.count('<b lang="hi" data-en="Know your city">अपने शहर को जानिए</b>') == 3 and "Know your city<" not in page, name
    for path in (ROOT / "frontend").rglob("*"):
        if path.suffix in (".html", ".js", ".txt"):
            assert "city memory" not in path.read_text(encoding="utf-8").lower(), path
    city = (ROOT / "frontend" / "city.html").read_text(encoding="utf-8")
    assert "<title>Know your city: Bhopal air, news, representatives and numbers | LIVABLE</title>" in city and "https://livable.today/city</loc>" in build.build()["sitemap.xml"]


def graph(page):
    [text] = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page)
    return json.loads(text)["@graph"]


def test_every_ward_and_pin_code_has_its_own_page():
    data, areas, files = build.load_data(), build.load_areas(), build.build()
    b, pins = data["cities"]["bhopal"], areas["pins"]["list"]
    zone_of, names = {x[0]: x[1] for x in b["wards"]["list"]}, build.councillors()[0]
    first = {int(s["area"].split()[1]): s["phones"][0]["n"] for s in b["services"] if s.get("area")}
    want = {f"bhopal/ward/{n}" for n in range(1, 86)} | {f"bhopal/pin/{p}" for p in pins}
    assert {n[:-5] for n in files if re.match(r"bhopal/(ward|pin)/", n)} == want and len(want) == 85 + 32
    for path in want:
        page = files[path + ".html"]
        assert f'<link rel="canonical" href="https://livable.today/{path}">' in page and f"https://livable.today/{path}</loc>" in files["sitemap.xml"], path
        assert "Likely" in page and "has not confirmed it" in page and "Officially reported" in page, path  # a ward's zone is never stated as certain
        place, *offices, trail = graph(page)
        assert place["@type"] == "AdministrativeArea" and {o["telephone"] for o in offices} <= set(first.values()) and trail["itemListElement"][2]["item"].endswith(path)
        assert "FAQPage" not in page  # Google stopped showing FAQ results in May 2026
        assert re.search(r'id="areaOpen"><!--saved-->.*?(open in this|No open report from this) (ward|PIN code).*? on \d+ \w+\.', page), path  # in the page itself, not only after a script
        assert re.search(r'id="areaNews"><!--saved-->.*?(· names |No headline collected)', page) and "<h2>Colonies</h2>" in page or "/pin/" in path, path
        for link in re.findall(r'href="((?:\.\./)*[\w/-]+)"', page.split("<main")[1].split("</main>")[0]):
            assert (ROOT / "frontend" / path).parent.joinpath(link + ".html").resolve().is_file(), (path, link)
    for n in range(1, 86):
        page, z = files[f"bhopal/ward/{n}.html"], zone_of[n]
        assert build.esc(names[n - 1][0]) in page and f'href="tel:{first[z]}"' in page and f'href="../zone-{z}"' in page and f'data-ward="{n}"' in page
        assert {p for p, r in pins.items() if n in r[0]} == set(re.findall(r'href="../pin/(\d+)"', page))
    for p, r in pins.items():
        assert set(map(int, re.findall(r'href="../ward/(\d+)"', files[f"bhopal/pin/{p}.html"]))) == set(r[0]) and f'data-pin="{p}"' in files[f"bhopal/pin/{p}.html"]
        assert any(f'pin/{p}"' in t for n, t in files.items() if n.startswith("bhopal/zone-")), p  # a way in for a reader and a search engine


def test_hindi_place_pages_name_the_councillor_and_their_links_work():
    names = build.councillors()[0]
    pages = {p: t for p, t in search_pages().items() if re.match(r"hi/bhopal/(ward|pin|power|counc)", p)}
    assert len(pages) == 85 + 32 + 2
    for path, page in pages.items():
        main = page.split("<main")[1].split("</main>")[0]
        for link in re.findall(r'href="((?:\.\./)*[\w/-]+)"', main):
            assert (ROOT / "frontend" / path).parent.joinpath(link + ".html").resolve().is_file(), (path, link)
        share = re.search(r'href="https://wa\.me/\?text=([^"]+)"', main)[1]
        assert share.endswith("https%3A//livable.today/" + path), path
    assert all(build.esc(names[i - 1][1]) in pages[f"hi/bhopal/ward/{i}"] for i in range(1, 86))


def test_hospitals_are_marked_up_from_the_official_list_only():
    b, files = build.load_data()["cities"]["bhopal"], build.build()
    marked = graph(files["nearme/bhopal.html"])
    assert [(h["@type"], h["name"], h["telephone"]) for h in marked] == [("Hospital", s["name"], s["phones"][0]["n"]) for s in b["services"] if s["cat"] == "hospital"]


def test_old_and_guessed_addresses_lead_to_the_one_page():
    rules = [x.split() for x in (ROOT / "frontend" / "_redirects").read_text(encoding="utf-8").splitlines() if x and x[0] != "#"]
    assert ["/fix/:need/bhopal", "/fix/:need", "301"] in rules and ["/bhopal/power-cuts/:zone", "/bhopal/power-cuts", "302"] in rules
    assert [r[0] for r in rules].index("/fix/hospital/bhopal") < [r[0] for r in rules].index("/fix/:need/bhopal")


def test_training_crawlers_get_pages_but_not_data_files_and_search_gets_all():
    from urllib.robotparser import RobotFileParser
    text = (ROOT / "frontend" / "robots.txt").read_text(encoding="utf-8")
    r = RobotFileParser()
    r.parse(text.splitlines())
    assert all(r.can_fetch(bot, "/b/around.js") and r.can_fetch(bot, "/bhopal/ward/45") for bot in ("Googlebot", "Bingbot", "OAI-SearchBot"))
    assert not r.can_fetch("GPTBot", "/b/around.js") and r.can_fetch("GPTBot", "/bhopal/ward/45") and "Disallow: /*.json$" in text


def test_one_app_to_install():
    app = json.loads((ROOT / "frontend" / "around.webmanifest").read_text(encoding="utf-8"))
    assert app["scope"] == "/" and app["display"] == "standalone" and not (ROOT / "frontend" / "manifest.webmanifest").exists()
    for s in app["shortcuts"]:
        assert (ROOT / "frontend" / (s["url"].split("?")[0][1:] + ".html")).is_file(), s
    for path in (ROOT / "frontend").rglob("*.html"):
        assert all(m.endswith("around.webmanifest") for m in re.findall(r'rel="manifest" href="([^"]+)"', path.read_text(encoding="utf-8"))), path


def test_the_tracking_page_knows_the_office_of_every_ward_and_pin_code():
    data, areas, files = build.load_data(), build.load_areas(), build.build()
    z = json.loads(files["zones.js"].split("window.LIVABLE_ZONES=", 1)[1].rsplit(";", 1)[0])
    b = data["cities"]["bhopal"]
    assert set(z["ward"]) == {str(n) for n in range(1, 86)} and set(z["pin"]) == set(areas["pins"]["list"])
    for s in (s for s in b["services"] if s.get("area")):
        assert [n for _, n in z["zones"][s["area"].split()[1]]] == [p["n"] for p in s["phones"]]
        assert [build.officer(p)[0] for p in s["phones"]] == list(build.ROLE_HI)  # track.js names the three jobs by this order
