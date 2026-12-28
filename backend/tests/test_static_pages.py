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


def test_every_page_header_keeps_around_one_tap_away():
    """Under 1261px the menu is hidden, so each header carries the Around pill; the home page shows its menu at every width instead."""
    pages = [p for p in FRONTEND.rglob("*.html") if not p.name.startswith("google") and p not in (FRONTEND / "index.html", FRONTEND / "pitch.html")]  # pitch.html is a stand-alone demo
    assert len(pages) > 80
    for p in pages:
        header = re.search(r"<header.*?</header>", p.read_text(encoding="utf-8"), re.S)[0]
        assert header.count('class="toaround"') == 1, p
        names = re.findall(r'src="(?:/|(?:\.\./)*)b/([\w-]+)\.\w+\.js"', p.read_text(encoding="utf-8"))
        assert any("pill.js" in BUNDLES.get(f"{n}.js", [f"{n}.js"]) for n in names), p
    assert "(max-width:1260px){.hd .nav{display:flex" in (FRONTEND / "home.css").read_text(encoding="utf-8")


def test_fix_it_stands_beside_around_and_know_your_city():
    """The menu starts Around, Know your city, Fix It on every page; under 1261px, where it is hidden, a Fix It button sits by the logo everywhere but on Fix It itself."""
    for p in FRONTEND.rglob("*.html"):
        html = p.read_text(encoding="utf-8")
        for menu in re.findall(r'<nav class="nav" aria-label="Main">(.*?)</nav>', html):
            assert [h.rsplit("/", 1)[-1] for h in re.findall(r'href="([^"]*)"', menu)][:4] == ["", "city", "report", "about"], p
        assert p.name in ("report.html", "admin.html", "pitch.html") or p.name.startswith("google") or 'class="tofix"' in html, p
        assert "←</span> Around" not in html, p
    city = (FRONTEND / "city.html").read_text(encoding="utf-8")
    assert '<a href="report">Fix It' in city and "wkBody" not in city
