"""The per-city Near Me pages and sitemap.xml are generated; they must match their sources."""
import gzip
import hashlib
import importlib.util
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
        assert f'data-city="{city}"' in page and 'href="../around.css' in page and 'src="../nearme.js' in page
        for s in c["services"]:
            assert build.esc(s["name"]) in page, s["id"]
        assert f"https://livable.today/nearme/{city}</loc>" in files["sitemap.xml"]


def test_home_is_around_for_bhopal_and_each_answer_has_its_own_card():
    data, files = build.load_data(), build.build()
    home = files["index.html"]
    assert "data-home" in home and "What’s wrong?" in home and "<title>LIVABLE Bhopal: know your city, fix it with Around</title>" in home
    assert 'href="city#news"' in home and '"@type": "WebSite"' in home and "What’s wrong?" not in (ROOT / "frontend" / "city.html").read_text(encoding="utf-8")
    for g in data["cities"]["bhopal"]["guides"]:
        page = files[f"fix/{g['id']}.html"]
        assert f'data-need="{g["id"]}"' in page and 'src="../nearme.js' in page and f"https://livable.today/fix/{g['id']}</loc>" in files["sitemap.xml"]
        assert f'<title>{build.TITLES[g["id"]][0]}: {g["phones"][0]["n"]}' in page and build.esc(g["aka"]) in page
        assert f'<h1 id="nmTitle">{build.esc(g["title"])} in Bhopal</h1>' in page
        assert f'href="fix/{g["id"]}"' in home and f'href="../fix/{g["id"]}"' in files["nearme/bhopal.html"]


def test_home_opens_on_bhopal_then_around_then_three_sections():
    home = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
    order = [home.index(x) for x in ('id="h-hero">Bhopal', 'id="nmTitle"', "Today in Bhopal", "How Bhopal is doing", 'id="h-mem"')]
    assert order == sorted(order) and home.count("<section") == 5
    assert '<link rel="canonical" href="https://livable.today/">' in home and '<a class="on" href="./" aria-current="page">Around</a>' in home
    # the same versions of Around's scripts as every other Around page
    scripts = r'<script src="(?:\.\./)?(\S+\?v=\w+)" defer'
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
    assert head.count(' defer blocking="render"></script>') == 8 and "nearme.js" not in body


def around_pages():
    return {n: t for n, t in build.build().items() if n.startswith(("index.html", "nearme.html", "nearme/", "fix/"))}


def test_every_around_page_names_its_files_by_their_contents():
    for name, page in around_pages().items():
        files = re.findall(r'(?:src|href)="(?:\.\./)*([\w/-]+\.(?:js|css))(\?v=(\w+))?"', page)
        assert len(files) >= 9, name
        for f, _, mark in files:
            assert mark == hashlib.sha256((ROOT / "frontend" / f).read_bytes()).hexdigest()[:10], (name, f)


def test_a_page_carries_only_its_own_city():
    for name, page in around_pages().items():
        city = name.split("/")[1][:-5] if name.startswith("nearme/") else "bhopal"
        assert re.findall(r'src="(?:\.\./)*nearme-data/(\w+)\.js', page) == [city], name
        assert "styles.css" not in page and "fonts/inter-tight-latin-ext" not in page


def test_around_stylesheet_drops_only_what_no_page_mentions():
    css = ".a,.b:not(.gone){x:1}.gone{x:1}/* .a{} */@media (min-width:1px){.gone{x:1}#c.a{x:2}}@media print{.gone{x:1}}@keyframes k{to{x:1}}@keyframes dead{to{x:1}}p:is(.gone,.a){animation:k}[data-x=\"1.a\"]{y:.5}"
    out = build.around_css(css, 'class="a b" id="c"').split("*/\n", 1)[1]
    assert re.sub(r"\s", "", out) == '.a,.b:not(.gone){x:1}@media(min-width:1px){#c.a{x:2}}@keyframesk{to{x:1}}p:is(.gone,.a){animation:k}[data-x="1.a"]{y:.5}'


def test_home_page_stays_under_150_kb():
    # everything the phone fetches on a first visit, as Cloudflare sends it, before the live news and air readings
    site, home = ROOT / "frontend", (ROOT / "frontend/index.html").read_text(encoding="utf-8")
    text = ["index.html", *re.findall(r'(?:src|href)="([\w/-]+\.(?:js|css))\?', home), "sky.js", "sky-worker.js"]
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
    assert {"./", "fonts/inter-tight-latin.woff2"} < set(around) and any(f.startswith("nearme-data/bhopal.js?v=") for f in around)
    assert re.search(r"const V='livable-[0-9a-f]{10}'", sw)


def test_timeline_is_in_the_page_itself():
    page = build.build()["memory.html"]
    assert page.count('class="mem-e"') >= 14 and "Loading" not in page and "memory.js" not in page


def test_links_use_the_address_the_site_serves():
    # Cloudflare Pages redirects /city.html to /city
    for path in [*(ROOT / "frontend").glob("*.html"), *(ROOT / "frontend").glob("*/*.html")]:
        assert not re.search(r'href="(?!https?:)[^"]*\.html', path.read_text(encoding="utf-8")), path.name


def test_descriptions_fit_a_search_result():
    for path in [*(ROOT / "frontend").glob("*.html"), *(ROOT / "frontend").glob("*/*.html")]:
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
    assert sorted(int(n) for n in re.findall(r"councillors#ward-(\d+)", zones)) == list(range(1, 86))
    assert not re.search(r"(?<!\d)[6-9]\d{9}(?!\d)", people), "no councillor's personal number"
    assert 'href="bhopal/councillors"' in files["index.html"] and 'href="../bhopal/zones"' in files["fix/water.html"]
