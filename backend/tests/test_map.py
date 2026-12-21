"""City map data (frontend/map-data.js), its headline reader (frontend/map.js) and Still open check dates."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
TEXT = (ROOT / "frontend/map-data.js").read_text(encoding="utf-8")
MAP = json.loads(TEXT.split("globalThis.LIVABLE_MAP=", 1)[1].rstrip().rstrip(";"))
PTS = json.loads((ROOT / "frontend/map-places.js").read_text(encoding="utf-8").split("globalThis.LIVABLE_MAP_PLACES=", 1)[1].rstrip().rstrip(";"))
sys.path.insert(0, str(ROOT / "backend/scripts"))


def test_every_ward_once_and_no_officer_details():
    assert [w["n"] for w in MAP["wards"]] == list(range(1, 86))
    for w in MAP["wards"]:
        assert set(w) == {"n", "name", "d"} and re.fullmatch(r"(M[\d, ]+Z)+", w["d"]), w["n"]
    assert not re.search(r"\b[6-9]\d{9}\b", TEXT), "a phone number is in the map data"
    assert "CC BY-SA" in (ROOT / "frontend/map.js").read_text(encoding="utf-8")


def test_every_place_is_named_by_its_wards_official_name():
    names = {w["n"]: w["name"] for w in MAP["wards"]}
    bare = lambda s: re.sub(r"[\s\u093c\u0901\u0902.-]", "", s)  # spacing, nukta and nasal signs vary
    ids = [p["id"] for p in MAP["places"]]
    assert len(ids) == len(set(ids))
    # the ward's official spelling differs from every headline spelling here
    odd = {36, 68, 73, 85, 59}
    for p in MAP["places"]:
        assert p["ward"] in odd or any(bare(w) in bare(names[p["ward"]]) for w in p["words"]), p["name"]


def test_openstreetmap_positions():
    from test_nearme_data import DATA
    x0, y0, x1, y1 = MAP["bounds"]
    for p in PTS["places"] + PTS["services"]:
        assert re.fullmatch(r"(node|way|relation)/\d+", p["osm"]) and x0 < p["lon"] < x1 and y0 < p["lat"] < y1, p["name"]
    ids = [p["id"] for p in MAP["places"] + PTS["places"]]
    assert len(ids) == len(set(ids))
    assert {s["name"] for s in PTS["services"]} <= {s["name"] for s in DATA["cities"]["bhopal"]["services"]}


def test_headlines_are_read_as_the_right_places():
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    cases = {
        "Bhopal Power Cut December 22: Power To Remain Disrupted In Malviya Nagar, Indrapuri, Chandbad & More": ["chandbad", "indrapuri"],
        "Bhopal Power Cut: आज 6 घंटे तक गुल रहेगी बिजली; सोनागिरी, कोलार रोड और गेहूंखेड़ा समेत कई इलाकों में कटौती": ["sonagiri", "kolar"],
        "भोपाल: कोहेफिज़ा में अवैध बेसमेंट निर्माण पर निगम का एक्शन": ["kohefiza"],
        "भोपाल में कोलार डैम का पानी": [],
        "Bhopal Metro Completes One Year": [],
        "भोपाल में रोशनपुरा चौक से पूर्व PM की प्रतिमा हटाने पर सियासी संग्राम": ["roshanpura"],
        "Bhanpura village near Bhopal": [],
    }
    js = "process.argv.slice(1,4).forEach(f=>require(f));console.log(JSON.stringify(JSON.parse(process.argv[4]).map(t=>LIVABLE_MAPPER.placesIn(t).map(p=>p.id))))"
    p = subprocess.run(["node", "-e", js, str(ROOT / "frontend/map-data.js"), str(ROOT / "frontend/map-places.js"), str(ROOT / "frontend/map.js"), json.dumps(list(cases))],
                       capture_output=True, text=True, check=True, encoding="utf-8")
    assert [set(x) for x in json.loads(p.stdout)] == [set(v) for v in cases.values()]


def test_open_items_say_whose_move_and_when_they_are_checked_again():
    cards = (ROOT / "frontend/reel-cards.js").read_text(encoding="utf-8")
    for block in re.split(r"\n\{\n", cards)[1:]:
        if "kind:'record'" in block and re.search(r"type:'(followup|promise)'", block):
            checked = re.search(r"\bchecked:'([\d-]+)'", block).group(1)
            nxt = re.search(r"next:\{who:'[^']+',what:'[^']+'.*?check:'([\d-]+)'", block)
            assert nxt and nxt.group(1) > checked, block[:60]


def test_due_open_items_are_reported():
    from check_stat_releases import followups
    assert followups("2000-01-01") == (None, None)
    due = followups("2999-01-01")[0]
    assert "ngt-ncap-192" in due and "slum-free-21255" in due
