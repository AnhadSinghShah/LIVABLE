"""Rules for the hand-collected public services in frontend/nearme-data.js. No database needed."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("build_site_pages", ROOT / "backend/scripts/build_site_pages.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)
DATA = build.load_data()  # with Bhopal's answers written out from bhopal/services.json
SERVICES = build.load_services()
LABELS = {"verified", "officially_reported", "independently_reported", "citizen_submitted",
          "unconfirmed", "disputed", "no_public_update_found"}
# directory and listing sites are never a source for a government contact
NOT_SOURCES = ("indiacustomercare", "complainthub", "justdial", "sulekha", "consumercomplaints", "callveo")


def services():
    yield from DATA["national"]
    for c in DATA["cities"].values():
        yield from c["services"]


def test_every_service_is_sourced_dated_and_labelled():
    cats = {c["id"] for c in DATA["cats"]}
    ids = [s["id"] for s in services()]
    assert len(ids) == len(set(ids))
    for s in services():
        assert s["cat"] in cats, s["id"]
        assert s["label"] in LABELS and s["label"] != "citizen_submitted", s["id"]
        assert s["src"]["url"].startswith("https://"), s["id"]
        assert not any(x in s["src"]["url"] for x in NOT_SOURCES), s["id"]
        assert re.fullmatch(r"\d{4}-\d\d-\d\d", s["checked"]), s["id"]
        for p in s["phones"]:
            assert re.search(r"\d{3}", p["n"]) and p["label"], s["id"]


def test_no_paid_or_private_fields():
    for s in services():
        assert not {"sponsored", "featured", "paid", "rank", "promoted"} & set(s), s["id"]


def test_submissions_kept_apart():
    for c in DATA["cities"].values():
        assert all(s["label"] == "citizen_submitted" for s in c["submitted"])


def test_guides_are_sourced_and_say_what_is_missing():
    for city, c in [*DATA["cities"].items(), ("everywhere", DATA)]:
        for g in c.get("guides", []):
            assert g["title"] and g["authority"] and g["steps"] and g["gap"], g["id"]
            assert g["src"] and all(x["url"].startswith("https://") for x in g["src"]), g["id"]
            assert re.fullmatch(r"\d{4}-\d\d-\d\d", g["checked"]), g["id"]
            for p in g["phones"]:
                assert re.search(r"\d{3}", p["n"]) and p["label"], g["id"]
            assert not set(g) & {"sponsored", "featured", "paid", "rank", "promoted"}, g["id"]


def test_the_service_list_covers_every_need_and_guesses_nothing():
    s, codes = SERVICES, [x["code"] for x in SERVICES["services"]]
    js = (ROOT / "frontend/nearme-needs.js").read_text(encoding="utf-8")
    reader = re.findall(r"^ \{id:'(\w+)'", js, re.M)
    needs = {n["id"]: n for n in s["needs"]}
    assert len(codes) == len(set(codes)) >= 30
    assert set(reader) == set(needs) == {x["need"] for x in s["services"]} and len(reader) == len(needs)
    # names live only in the list
    assert not re.search(r"^ \{id:[^\n]*,(?:name|say|group):'", js, re.M)
    for x in s["services"]:
        assert x["name"] and re.search("[\u0900-\u097f]", x["name_hi"]) and x["authority"] in s["authorities"], x["code"]
        assert x["status"] in {"official", "likely", "unknown"} and x["why"] and x["sources"], x["code"]
        assert set(x["sources"]) <= set(s["sources"]), x["code"]
        hosts = [s["sources"][k]["url"].split("/")[2] for k in x["sources"]]
        if x["status"] == "official":
            assert any(re.search(r"(gov|nic)\.in$|(^|\.)mpcz\.in$", h) for h in hosts), x["code"]
        if x["status"] == "unknown":
            assert x["why"].startswith("Checked "), x["code"]
    for n in s["needs"]:
        assert re.search("[\u0900-\u097f]", n["name_hi"]), n["id"]
    for v in s["sources"].values():
        assert v["name"] and v["url"].startswith("https://") and re.fullmatch(r"\d{4}-\d\d-\d\d", v["checked"])


def test_a_number_a_service_prints_is_in_the_sourced_contacts():
    known = {re.sub(r"\D", "", p["n"]) for x in services() for p in x["phones"]}
    for x in SERVICES["services"]:
        assert x.get("call", "112") in known, x["code"]
    for a in SERVICES["authorities"].values():
        assert {p["n"] for p in a.get("phones", [])} <= known, a["name"]


def test_authority_names_and_numbers_are_stored_once():
    for name in ("nearme-data.js", "nearme-data/bhopal.js"):
        assert '"guides"' not in (ROOT / "frontend" / name).read_text(encoding="utf-8")
    raw = (ROOT / "frontend/bhopal/services.json").read_text(encoding="utf-8")
    assert raw.count('"n": "155304"') == raw.count('"n": "1912"') == 1


def test_every_category_is_in_exactly_one_group():
    grouped = [c for g in DATA["groups"] for c in g["cats"]]
    assert sorted(grouped) == sorted(c["id"] for c in DATA["cats"])


def test_wards_and_next_step_are_sourced_and_never_called_official_guesswork():
    c = DATA["cities"]["bhopal"]
    w, zones = c["wards"], {s["area"] for s in c["services"] if s.get("area")}
    assert sorted(x[0] for x in w["list"]) == list(range(1, 86)) and {f"Zone {x[1]}" for x in w["list"]} == zones
    assert w["label"] == "independently_reported" and w["src"]["url"].startswith("https://")
    for c in DATA["cities"].values():
        if n := c.get("next"):
            assert n["src"]["url"].startswith("https://") and re.fullmatch(r"\d{4}-\d\d-\d\d", n["checked"]) and n["label"] in LABELS
        for g in c.get("guides", []):
            assert g["short"]
            if t := g.get("takes"):
                assert t["label"] in LABELS and t["src"]["url"].startswith("https://"), g["id"]


def test_the_page_script_holds_no_phone_number_of_its_own():
    """Every number shown must come from the sourced data. 112 (in the data too) and the zone hint are the only ones in the script."""
    js = (Path(__file__).resolve().parents[2] / "frontend" / "nearme.js").read_text(encoding="utf-8")
    dialled = set(re.findall(r'tel:(\d+)', js))
    assert dialled <= {"112"} and any(p["n"] == "112" for s in DATA["national"] for p in s["phones"])


def test_every_ward_has_a_councillor_to_show():
    """The own-area page reads the councillor by ward number from representatives-data.js."""
    reps = (Path(__file__).resolve().parents[2] / "frontend" / "representatives-data.js").read_text(encoding="utf-8")
    block = reps[reps.index("list:[[", reps.index(" bhopal:{")):]
    names = re.findall(r"\['([^']+)','([^']+)'\]", block[:block.index("]]")+2])
    assert len(names) == len(DATA["cities"]["bhopal"]["wards"]["list"]) == 85


def test_no_zone_needed_rests_on_a_number_the_corporation_prints_without_a_zone():
    """Around says "Same number across Bhopal" on zone answers, so their first number must be one on the corporation's own home page."""
    c = DATA["cities"]["bhopal"]
    helpline = next(s for s in c["services"] if s["id"] == "bpl-bmc-helpline")
    assert "home page" in helpline["src"]["name"] and not helpline.get("area")
    zoned = {g["id"]: g["phones"][0]["n"] for g in c["guides"] if re.search("zone", " ".join(g["steps"]), re.I)}
    assert set(zoned) == {"water", "water_dirty", "sewage", "drainage", "garbage", "roads", "streetlight", "other"}
    assert set(zoned.values()) <= {p["n"] for p in helpline["phones"]}
    js = (Path(__file__).resolve().parents[2] / "frontend" / "nearme.js").read_text(encoding="utf-8")
    assert "P.zoned?['Same number across Bhopal',`BMC prints ${esc(P.call.n)} on its home page" in js
