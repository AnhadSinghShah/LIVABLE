"""The numbers written into the pages (scripts/snapshot.py): each with its source and time, and the same sums as the pages' scripts."""
import json
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "scripts"))
import snapshot  # noqa: E402

SAVED = json.loads(snapshot.FILE.read_text(encoding="utf-8"))
TIME = r"\d{1,2}:\d\d [ap]m, \d{1,2} \w{3,4}"


def part(name, tag, id_):
    page = (ROOT / "frontend" / name).read_text(encoding="utf-8")
    inside = re.search(rf'<{tag}\b[^>]*\bid="{id_}"[^>]*><!--saved-->(.*?)<!--/saved-->', page, re.S)[1]
    assert re.match(r'<\w+ data-made="\d{4}-\d\d-\d\dT[^"]+\+05:30"', inside), (name, id_)
    return inside


def test_every_saved_value_carries_its_source_and_time():
    for page in ("city.html",):
        text = part(page, "div", "airp")
        assert re.search(r"\d+", text) and re.search(TIME, text) and snapshot.esc(SAVED["air"]["source"]) in text and "Saved " in text, page
        assert re.search(r"\d+", part(page, "em", "ixAir")) and "Saved " in part(page, "em", "ixAir") and re.search(TIME, part(page, "span", "ixAirS"))
        assert re.search(r"\d+", part(page, "em", "ixNews")) and "Saved " in part(page, "em", "ixNews")
        first, rest = part(page, "article", "tdLead"), part(page, "ol", "swList").split("</li>")[:-1]
        if SAVED["news"]["top"]:
            assert len(rest) == len(SAVED["news"]["top"]) - 1 <= 2 and 'class="btn iv"' in first
        else:
            assert "No local headlines" in first and not rest and "href=" not in first
        for s, d in zip([first, *rest], SAVED["news"]["top"]):
            assert re.search(TIME, s) and snapshot.esc(d["publisher"]) in s and 'class="lab' in s and snapshot.esc(d["url"]) in s and snapshot.esc(d["title"]) in s
            assert ("Translated by machine" in s) == (bool(d["title_en"]) and d["language"] != "en" and not (d["title_en_method"] or "").startswith("human:"))
        assert re.search(f"Saved {TIME}", part(page, "span", "swMade"))


def test_bands_topics_and_labels_match_the_script():
    js = (ROOT / "frontend" / "app.js").read_text(encoding="utf-8")
    for limit, name, css in snapshot.BANDS:
        assert f"[{'Infinity' if limit > 1e9 else limit},'{name}','{css}']" in js
    for names in (snapshot.TOPICS, snapshot.LABELS, snapshot.LABELS_HI):
        assert all(f"{k}:'{v}'" in js for k, v in names.items())


def test_the_live_lists_leave_out_the_same_headlines_as_the_saved_copy():
    """Seen on 30 December 2026: the live script put headlines naming accused people back at the top of /city, because only the saved copy left them out."""
    file = ROOT / "frontend" / "calm.js"
    assert f"/{snapshot.PEOPLE.pattern}/i" in file.read_text(encoding="utf-8")
    cases = [("Kolar road to be rebuilt", None, ["roads_transport"], True), ("हत्या", "A road story", ["roads_transport"], False), ("Shop robbed", None, ["roads_transport", "crime_safety"], False),
             ("Man accused of hiding his name on Kolar road", None, ["roads_transport"], False), ("Lived for three years under another name", None, [], False), ("A film opens", None, None, False)]
    code = "globalThis.window={};require(process.argv[1]);console.log(JSON.stringify(JSON.parse(process.argv[2]).map(([title,title_en,topics])=>window.LIVABLE_CALM({title,title_en,topics}))))"
    out = subprocess.run(["node", "-e", code, str(file), json.dumps(cases)], capture_output=True, text=True, encoding="utf-8", check=True).stdout
    assert json.loads(out) == [c[3] for c in cases]
    for name in ("app.js", "reel.js"):  # every list a person did not search for
        text = (ROOT / "frontend" / name).read_text(encoding="utf-8")
        assert "LIVABLE_CALM(d)" in text and "filter(readable)" not in text


def test_today_puts_city_matters_first_the_same_way_live_and_saved():
    cases = [("Bhopal clears 21,255 flats", None, ["housing_land_construction"], 6), ("Homes worth ₹50 crore", None, ["housing_land_construction"], 3), ("सड़क बनेगी", "Road to be built", ["roads_transport"], 2),
             ("Fog over the city", None, ["disaster_weather"], 0), ("Nine places for a New Year picnic", None, ["trees_forests_wildlife"], 0), ("College fee of ₹2 lakh", None, ["education"], 0),
             ("NGT asks about ₹283.05 crore", None, ["air_pollution"], 7), ("Flat number 212551 sold", None, ["housing_land_construction"], 2)]
    code = "globalThis.window={};require(process.argv[1]);require(process.argv[2]);console.log(JSON.stringify(JSON.parse(process.argv[3]).map(([title,title_en,topics])=>window.LIVABLE_RANK({title,title_en,topics},'bhopal'))))"
    out = subprocess.run(["node", "-e", code, str(ROOT / "frontend" / "calm.js"), str(ROOT / "frontend" / "reel-cards.js"), json.dumps(cases)], capture_output=True, text=True, encoding="utf-8", check=True).stdout
    assert json.loads(out) == [c[3] for c in cases] == [snapshot.rank({"title": t, "title_en": e, "topics": k}) for t, e, k, _ in cases]


def row(value, at, **more):
    return {"pollutant": "pm25", "is_measured": True, "value": value, "measured_at": at, "unit": "µg/m³", "source_name": "OpenAQ", "station_name": "T T Nagar, Bhopal - MPPCB", **more}


def test_air_is_the_average_of_stations_that_reported_together():
    air = snapshot.pick_air([row(50, "2026-12-28T10:00:00+00:00"), row(61, "2026-12-28T09:00:00+00:00"), row(400, "2026-12-27T10:00:00+00:00"), row(9, "2026-12-28T10:00:00+00:00", is_measured=False), row(5, "2026-12-28T10:00:00+00:00", pollutant="no2")])
    assert (air["value"], air["n"], air["stations"][1]["name"]) == (55.5, 2, "T T Nagar") and snapshot.whole(air["value"]) == 56  # as JavaScript rounds
    assert snapshot.pick_air([]) is None


def test_stories_are_one_per_event_readable_and_never_crime():
    def d(title, lang="en", en=None, topics=()):
        return {"url": "https://x.in/a", "title": title, "language": lang, "title_en": en, "title_en_method": None, "publisher": "X", "sort_date": "2026-12-28T10:00:00+00:00", "verification": "unconfirmed", "topics": list(topics)}
    got = snapshot.pick_stories([d("Water supply stops across Kolar today", topics=["water_sanitation"]), d("Kolar water supply stops today", topics=["water_sanitation"]), d("बिना अनुवाद", "hi", topics=["health"]), d("Man held", topics=["crime_safety"]), d("Two hurt in accident on VIP Road", topics=["roads_transport"]), d("A film opens"), d("New bridge opens", topics=["roads_transport"])], datetime.fromisoformat("2026-12-28T12:00:00+00:00"))
    assert [x["title"] for x in got["top"]] == ["Water supply stops across Kolar today", "New bridge opens"] and got["day"] == 7


def test_a_part_that_cannot_be_read_keeps_its_old_value(monkeypatch, tmp_path):
    file = tmp_path / "s.json"
    file.write_text(json.dumps(SAVED))
    monkeypatch.setattr(snapshot, "FILE", file)

    def ask(path, **_):
        raise OSError
    monkeypatch.setattr(snapshot, "ask", ask)
    snapshot.fetch()
    assert json.loads(file.read_text()) == SAVED


def test_saved_text_is_escaped():
    example = dict(title="Bhopal", title_en=None, language="en", publisher="Paper", topic="education",
                   verification="unconfirmed", sort_date="2027-01-01T09:00:00+05:30")
    assert "<script" not in snapshot.story({**example, "title": "<script>x</script>", "publisher": "<script>", "url": "javascript:x"})
    assert "javascript:" not in snapshot.story({**example, "url": "javascript:x"})


def test_a_ward_gets_only_dated_headlines_that_name_bhopal_and_a_place_in_it():
    now = datetime.fromisoformat("2026-12-28T18:00:00+00:00")

    def d(title, at="2026-12-28T10:00:00+00:00", topics=()):
        return {"url": "https://x.in/a", "title": title, "language": "en", "title_en": None, "title_en_method": None, "publisher": "X", "sort_date": at, "verification": "unconfirmed", "topics": list(topics)}
    names = [("Kolar", ["kolar", "कोलार"], [80, 82]), ("Karond", ["karond"], [78])]
    rows = [d("Bhopal: new water plant planned in Kolar"), d("Kolar road repair begins"), d("Bhopal: Karondi colder than Pachmarhi"), d("Bhopal: man arrested in Kolar"), d("Bhopal: Kolar shop robbed", topics=["crime_safety"]),
            d("Bhopal power cut today in Kolar", "2026-12-25T10:00:00+00:00")]
    got = snapshot.pick_area_stories(rows, names, now)["list"]
    assert [(x["title"], x["wards"]) for x in got] == [("Bhopal: new water plant planned in Kolar", {"80": "Kolar", "82": "Kolar"})]


def test_open_complaints_without_a_ward_are_not_given_one():
    got = snapshot.pick_open([{"ward": None, "pin": "462016"}, {"ward": 48, "pin": "462016"}])
    assert got == {"ward": {"48": 1}, "pin": {"462016": 2}, "no_ward": {"462016": 1}}


def test_source_strength_before_personalisation_and_age():
    now = datetime.fromisoformat("2027-01-01T12:00:00+05:30")

    def item(label, title, topic, hour):
        return dict(title=title, title_en=None, language="en", publisher="Paper", title_en_method=None,
                    verification=label, topics=[topic], url=f"https://example.org/{label}",
                    sort_date=f"2027-01-01T{hour:02}:00:00+05:30")

    blocked = [item(v, "Bhopal storm warning", "disaster_weather", 12) for v in
               ("disputed", "citizen_submitted", "no_public_update_found", "unknown", None)]
    rows = [*blocked, item("unconfirmed", "Bhopal water supply suspended", "water_sanitation", 12),
            item("independently_reported", "Bhopal sewer repairs", "waste_cleanliness", 10),
            item("officially_reported", "Bhopal bus timetable", "roads_transport", 7),
            item("verified", "Bhopal school admissions", "education", 1)]
    expected = ["unconfirmed", "verified", "officially_reported"]  # the water cut leads, its label unchanged; the rest by evidence
    assert [d["verification"] for d in snapshot.pick_stories(rows, now, "bhopal")["top"]] == expected
    empty = snapshot.pick_stories(blocked, now, "bhopal")
    assert empty["top"] == []
    page = snapshot.pages("city.html", (ROOT / "frontend/city.html").read_text(),
                          {**SAVED, "news": dict(empty, made=now.isoformat())})
    assert "No local headlines" in page and "Bhopal storm warning" not in page
    code = """globalThis.window={};require(process.argv[1]);require(process.argv[2]);
    const rows=JSON.parse(process.argv[3]), groups=rows.map(d=>({all:[d]}));
    const select=g=>window.LIVABLE_BRIEF.select(g,'bhopal',false,new Set(['water_sanitation','disaster_weather']),Date.parse(process.argv[4]));
    const {top,rest}=select(groups), merged=select([{all:rows}]).top[0];
    console.log(JSON.stringify([top.map(o=>o.d.verification),rest.map(o=>o.d.verification),
      merged.d.verification,merged.all.map(d=>d.verification)]))"""
    result = subprocess.check_output(["node", "-e", code, str(ROOT / "frontend/calm.js"),
                                     str(ROOT / "frontend/brief.js"), json.dumps(rows), now.isoformat()], text=True)
    assert json.loads(result) == [expected, ["independently_reported"], "verified", ["verified", "officially_reported", "independently_reported", "unconfirmed"]]


def test_only_a_real_and_recent_cut_closure_or_warning_goes_before_the_evidence():
    now = datetime.fromisoformat("2027-01-01T12:00:00+05:30")
    cases = [("Bhopal water supply suspended in 40 colonies", "water_sanitation", 11, True), ("भोपाल में आज बिजली कटौती", "power_electricity", 9, True),
             ("Bhopal road closed for bridge work", "roads_transport", 9, True), ("Fog alert for Bhopal", "disaster_weather", 9, True),
             ("Bhopal engineer suspended over road tender", "roads_transport", 11, False), ("Bhopal water supply scheme worth ₹50 crore approved", "water_sanitation", 11, False),
             ("Bhopal school case closed", "education", 11, False), ("Bhopal water supply suspended in 40 colonies", "water_sanitation", -1, False)]
    rows = [dict(title=t, title_en=None, language="en", topics=[k], sort_date=(now.replace(hour=h) if h >= 0 else datetime.fromisoformat("2026-12-31T20:00:00+05:30")).isoformat()) for t, k, h, _ in cases]
    code = "globalThis.window={};require(process.argv[1]);console.log(JSON.stringify(JSON.parse(process.argv[2]).map(d=>window.LIVABLE_RANK.urgent(d,Date.parse(process.argv[3])))))"
    live = json.loads(subprocess.check_output(["node", "-e", code, str(ROOT / "frontend/calm.js"), json.dumps(rows), now.isoformat()], text=True))
    assert live == [c[3] for c in cases] == [snapshot.urgent(d, now) for d in rows]
