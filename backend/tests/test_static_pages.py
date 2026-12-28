"""Static HTML must read correctly before (or without) any script running."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
sys.path.insert(0, str(ROOT / "backend" / "scripts"))
from build_site_pages import BUNDLES  # noqa: E402

MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def visible_text(html: str) -> str:
    html = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html))


def test_no_empty_dates_in_static_html():
    for page in list(FRONTEND.glob("*.html")) + list(FRONTEND.glob("nearme/*.html")) + list(FRONTEND.glob("fix/*.html")) + list(FRONTEND.glob("bhopal/*.html")):
        text = visible_text(page.read_text(encoding="utf-8"))
        bad = re.findall(r".{0,40}\b(?:on|checked|published|updated)\s+[.·,]", text)
        assert not bad, f"{page.name}: empty date in {bad}"


def test_numbers_checked_date_matches_data():
    html = (FRONTEND / "city.html").read_text(encoding="utf-8")
    shown = re.search(r'<span id="nCheck">([^<]*)</span>', html).group(1)
    y, m, d = re.search(r"checked:'(\d{4})-(\d\d)-(\d\d)'", (FRONTEND / "city-numbers.js").read_text(encoding="utf-8")).groups()
    assert shown == f"{int(d)} {MON[int(m) - 1]} {y}", "update the static nCheck date in city.html with city-numbers.js"


def test_loading_text_has_no_script_fallback():
    for page in FRONTEND.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        for m in re.finditer(r">(Loading[^<]*)<", html):
            assert 'class="jsl"' in html[max(0, m.start() - 20):m.start() + 1], f"{page.name}: bare '{m.group(1)}' with no fallback"


USES = {"Around": ("Call the right office now", "सही दफ्तर को अभी कॉल करें"), "Fix It": ("Report a problem that’s been there for days", "कई दिन से बनी समस्या की शिकायत करें"),
        "Know your city": ("News, air, money, who’s in charge", "खबरें, हवा, पैसा, कौन ज़िम्मेदार")}
HAND_MADE = ("pitch.html", "reel.html", "admin.html")  # a stand-alone demo, the full-screen swipe view, and the owner's desk


def test_every_entry_to_a_feature_has_its_icon_name_and_purpose():
    """Header, ⋮ menu and footer of every page, and the home page's two cards: Around, Fix It, Know your city, in that order."""
    icons = {"Around": "ar", "Fix It": "fx", "Know your city": "kc"}
    seen = 0
    for p in FRONTEND.rglob("*.html"):
        page = p.read_text(encoding="utf-8")
        if p.name.startswith("google") or p.name in HAND_MADE:
            continue
        hi = '<html lang="hi">' in page
        entries = re.findall(r'<a\b[^>]*><i class="ic ic-(ar|fx|kc)"[^>]*></i><span>(<b.*?</b>)<small(.*?)>(.*?)</small></span>', page)
        want = {"index.html": 11, "404.html": 6}.get(p.relative_to(FRONTEND).as_posix(), 9)  # 404 has no footer
        assert len(entries) == want, (p, len(entries))
        for icon, b, attrs, use in entries:
            name = next(n for n in icons if n in b)
            en, h = USES[name]
            assert icon == icons[name] and use == (h if hi else en) and (en if hi else h) in attrs, (p, name)
        nav = re.search(r'<nav class="nav" aria-label="Main">(.*?)</nav>', page)[1]
        assert re.findall(r"ic-(\w+)", nav) == ["ar", "fx", "kc"], p
        assert all(x in page.split("</header>")[0] for x in ("About</a>", "Methodology</a>", "Corrections</a>")), p
        assert "←</span> Around" not in page, p
        names = re.findall(r'src="(?:/|(?:\.\./)*)b/([\w-]+)\.\w+\.js"', page)
        assert any("pill.js" in BUNDLES.get(f"{n}.js", [f"{n}.js"]) for n in names), p
        seen += 1
    assert seen > 80


def test_how_fix_it_works_is_said_the_same_way_in_all_three_places():
    """Fix It's page (with and without its script) and its card on the home page. Never that a department has been told: no address is confirmed yet."""
    read = {f: (FRONTEND / f).read_text(encoding="utf-8") for f in ("report.html", "civic.js", "index.html")}
    for t in ("You report it with 2 photos", "We help you get a CM Helpline number, and email the department once its address is confirmed", "Everyone sees how many days it’s open, until it’s fixed",
              "LIVABLE isn’t the government. We point you to the right office, and we keep count in public.", "आप 2 फ़ोटो के साथ शिकायत करते हैं", "ठीक होने तक सबको दिखता है कि कितने दिन हुए"):
        for f, text in read.items():
            assert text.count(t) == 1, (f, t)
    page = read["report.html"]
    assert page.index('id="how"') < page.index("<h1>") and "Needs JavaScript; for now call" in page
    assert "${X.steps()}<h1" in (FRONTEND / "report.js").read_text(encoding="utf-8")
    assert "/report#how" in (FRONTEND / "track.js").read_text(encoding="utf-8")


def test_no_page_says_loading():
    for p in FRONTEND.rglob("*.html"):
        if p.name not in HAND_MADE:
            assert not re.search(r">[^<]*Loading", p.read_text(encoding="utf-8")), p
