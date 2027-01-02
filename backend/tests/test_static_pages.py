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


USES = [("ar", "Around", "आस-पास", "Who to call, now", "किसे कॉल करें, अभी"), ("fx", "Fix It", "ठीक कराएं", "Report it with one photo", "एक फ़ोटो से बताएं"),
        ("kc", "Know Your City", "अपना शहर जानिए", "Air, public money, news", "हवा, सरकारी पैसा, खबरें")]
HAND_MADE = ("pitch.html", "reel.html", "admin.html")  # a stand-alone demo, the full-screen swipe view, and the owner's desk


def test_every_page_offers_the_same_three_things_and_says_who_it_is_not():
    """Header of every page: Around, Fix It, Know Your City, in that order; tracking a complaint is in the menu, and 112 in the header."""
    seen = 0
    for p in FRONTEND.rglob("*.html"):
        page = p.read_text(encoding="utf-8")
        if p.name.startswith("google") or p.name in HAND_MADE:
            continue
        hi = '<html lang="hi">' in page
        block = r'<nav class="nav" aria-label="Main">(.*?)</nav>'
        entries = re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*><i class="ic ic-(\w+)" aria-hidden="true"></i><span><b ([^>]*)>([^<]*)</b><small ([^>]*)>([^<]*)</small></span></a>', re.search(block, page, re.S)[1])
        assert [(i, b, u) for _, i, _, b, _, u in entries] == [(i, h if hi else en, uh if hi else ue) for i, en, h, ue, uh in USES], p
        assert all(f'"{en if hi else h}"' in x and f'"{ue if hi else uh}"' in y for (_, _, x, _, y, _), (_, en, h, ue, uh) in zip(entries, USES)), p  # the other language travels with it
        assert [re.sub(r"^[./]*|\?.*$", "", x[0]) for x in entries] == ["nearme/dehradun" if p.parent.name == "dehradun" and p.name in ("contacts.html", "city.html") else "hi/" if hi else "", "report", "city"], p
        head = page[page.index("<header"):page.index("</header>")]
        menu = re.search(r'<nav class="mn"[^>]*>(.*?)</nav>', head, re.S)[1]
        assert 'popovertarget="mn"' in head and 'class="hb menu-link"' in head, p
        assert menu.count('<h2') == 3 and 'everything"' in menu and 'ic ic-' not in menu, p
        assert 'href="tel:112"' in head and re.search(r'<nav class="mn".*?track[?"]', head, re.S), p
        assert p.name == "404.html" or all(x in page for x in ((">About</a>", ">Methodology</a>", ">Corrections</a>", ">Terms</a>", ">Privacy</a>") if not hi else (">निजता</a>", ">सुधार</a>"))), p
        assert p.name == "404.html" or ("LIVABLE एक स्वतंत्र नागरिक मंच है, सरकार नहीं।" if hi else "LIVABLE is an independent civic platform, not the government.") in page and ('href="mailto:complaints@livable.today">संपर्क करें</a>' if hi else 'href="mailto:complaints@livable.today" data-hi="संपर्क करें">Contact us</a>') in page and 'href="tel:112"' in page, p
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
