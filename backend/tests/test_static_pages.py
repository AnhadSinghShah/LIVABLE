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
    for page in list(FRONTEND.glob("*.html")) + list(FRONTEND.glob("nearme/*.html")) + list(FRONTEND.glob("guide/*.html")) + list(FRONTEND.glob("bhopal/*.html")):
        text = visible_text(page.read_text(encoding="utf-8"))
        bad = re.findall(r".{0,40}\b(?:on|checked|published|updated)\s+[.·,]", text)
        assert not bad, f"{page.name}: empty date in {bad}"


def test_loading_text_has_no_script_fallback():
    for page in FRONTEND.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        for m in re.finditer(r">(Loading[^<]*)<", html):
            assert 'class="jsl"' in html[max(0, m.start() - 20):m.start() + 1], f"{page.name}: bare '{m.group(1)}' with no fallback"


USES = {"Report a problem": ("fx", "समस्या बताएं", "One photo, under a minute", "एक फ़ोटो, एक मिनट से कम"), "Track a problem": ("tr", "समस्या पर नज़र रखें", "Open and fixed cases", "खुली और ठीक हुई शिकायतें"),
        "Know Bhopal": ("kc", "भोपाल को जानिए", "Air, public money, news", "हवा, सरकारी पैसा, खबरें"),
        "Around": ("ar", "Around", "The right number to call", "सही नंबर, अभी कॉल करें")}
HAND_MADE = ("pitch.html", "reel.html", "admin.html")  # a stand-alone demo, the full-screen swipe view, and the owner's desk


def test_every_page_offers_the_same_four_things_and_says_who_it_is_not():
    """Header, ⋮ menu and footer of every page: Report, Track, Know Bhopal, Around, in that order, and nothing else beside them."""
    seen = 0
    for p in FRONTEND.rglob("*.html"):
        page = p.read_text(encoding="utf-8")
        if p.name.startswith("google") or p.name in HAND_MADE:
            continue
        hi = '<html lang="hi">' in page
        entries = re.findall(r'<a\b[^>]*><i class="ic ic-(fx|tr|kc|ar)"[^>]*></i><span>(<b.*?</b>)(?:<em.*?</em>)?<small(.*?)>(.*?)</small></span>', page)
        assert len(entries) == (8 if p.name == "404.html" else 12), (p, len(entries))  # 404 has no footer
        for n, (icon, b, attrs, use) in enumerate(entries):
            name = list(USES)[n % 4]
            want, name_hi, en, h = USES[name]
            assert icon == want and name in b and name_hi in b and use == (h if hi else en) and (en if hi else h) in attrs, (p, name)
        assert all(x in page for x in ((">About</a>", ">Methodology</a>", ">Corrections</a>", ">Terms</a>", ">Privacy</a>") if not hi else (">निजता</a>", ">सुधार</a>"))), p
        assert p.name == "404.html" or ("LIVABLE सरकार नहीं है।" if hi else "Livable is not the government.") in page and "complaints@livable.today" in page and 'href="tel:112"' in page, p
        names = re.findall(r'src="(?:/|(?:\.\./)*)b/([\w-]+)\.\w+\.js"', page)
        assert any("pill.js" in BUNDLES.get(f"{n}.js", [f"{n}.js"]) for n in names), p
        seen += 1
    assert seen > 80


def test_the_form_never_claims_more_than_livable_does():
    """/report, with and without its script: one photo, no login, 112 first, and never that a department has been told."""
    page, js = ((FRONTEND / f).read_text(encoding="utf-8") for f in ("report.html", "report.js"))
    assert 'href="tel:112"' in page and "tel:112" in js and "LIVABLE" in page
    for t in ("has been sent to the department", "we have informed", "filed with the government", "2 photos"):
        assert t not in page and t not in js, t
