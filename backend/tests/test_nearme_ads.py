"""Rules for Around's paid spaces (frontend/nearme-ads.js). No database needed."""
import json
import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
ADS = json.loads((FRONTEND / "nearme-ads.js").read_text(encoding="utf-8").split("\nwindow.LIVABLE_ADS=", 1)[1].rsplit(";", 1)[0])
JS = (FRONTEND / "nearme.js").read_text(encoding="utf-8")
PLACES = {"home", "area", "water", "power", "sewage", "planned_care"}
CLAIMS = re.compile(r"\bbest\b|no\.? ?1\b|number one|official|verified|government|sarkari|सरकारी", re.I)


def problems(a, cities):
    return [m for m, bad in {
        "payer, title and text": not (a.get("by") and a.get("title") and a.get("text")),
        "city": a.get("city") not in cities,
        "place": a.get("place") not in PLACES,
        "phone or https url": not (re.search(r"\d{6}", a.get("phone", "")) or a.get("url", "").startswith("https://")),
        "dates": not all(re.fullmatch(r"\d{4}-\d\d-\d\d", a.get(k, "")) for k in ("from", "to")) or a["from"] > a["to"],
        "id": not re.fullmatch(r"[a-z0-9-]{3,40}", a.get("id", "")),
        "check behind Verified": "verified" in a and not (re.fullmatch(r"\d{4}-\d\d-\d\d", a["verified"].get("on", "")) and a["verified"].get("what")),
        "insurance source": "insurance" in a and not (a["insurance"].get("list") and a["insurance"].get("checked") and a["insurance"].get("src", {}).get("url", "").startswith("https://")),
        "claim": bool(CLAIMS.search(f'{a.get("by")} {a.get("title")} {a.get("text")}')),
    }.items() if bad]


def test_ads_follow_the_rules():
    from test_nearme_data import DATA
    assert [(a.get("by"), p) for a in ADS if (p := problems(a, DATA["cities"]))] == []
    good = {"id": "x-shop", "by": "X", "title": "t", "text": "t", "city": "bhopal", "place": "water", "url": "https://x.test", "from": "2026-01-01", "to": "2026-02-01"}
    assert problems(good, DATA["cities"]) == []
    assert problems({**good, "place": "hospital", "title": "Best tanker"}, DATA["cities"]) == ["place", "claim"]
    assert problems({**good, "verified": {"on": "2026-01-01", "what": []}, "insurance": {"list": ["X"]}}, DATA["cities"]) == ["check behind Verified", "insurance source"]


def test_the_page_never_sells_urgent_or_office_answers_and_always_says_ad():
    listed = set(re.search(r"const AD_PLACES=\[(.*?)\]", JS).group(1).replace("'", "").split(","))
    assert listed == PLACES
    assert """<span class="ar-adt">Sponsored${v?' · Verified':''}</span> Paid for by ${esc(a.by)}""" in JS
    assert "ad(" not in JS[JS.index("function urgent("):JS.index("// ---------- offices looked up")]
