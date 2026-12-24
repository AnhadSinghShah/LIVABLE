"""Static HTML must read correctly before (or without) any script running."""
import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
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
