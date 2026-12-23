"""The private story radar (livable/radar). Every headline, outlet pairing and article here is synthetic."""

import json
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import psycopg
import pytest

from livable.fetch import Response
from livable.radar import CONFIG, events, facts, kit, rules, safety, services
from livable.radar import run as radar_run
from livable.radar.article import Reader, same_text, shingles
from livable.radar.run import Radar
from livable.verify import Doc

ROOT = Path(__file__).resolve().parents[2]
NOW = datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)  # 2:30 pm in India, a Thursday
OWNERS = {"patrika.com": ("Rajasthan Patrika", False), "jagran.com": ("Jagran Prakashan", False), "naidunia.com": ("Jagran Prakashan", False),
          "amarujala.com": ("Amar Ujala", False), "freepressjournal.in": ("Free Press Journal", False), "ndtv.com": ("NDTV", False)}
PATRIKA, JAGRAN, NAIDUNIA, UJALA, FPJ = ("patrika.com", "jagran.com", "naidunia.com", "amarujala.com", "freepressjournal.in")
WATER = "Water supply to be hit in Kolar Bhopal for two days"


def doc(i, host, title, hours=2, language="en", official=False, title_en=None, path="story"):
    return Doc(i, f"https://{host}/{path}-{i}", title, title_en, language, NOW - timedelta(hours=hours), host, official, {1})


def story(*docs, topics=("water_sanitation",), **kw):
    return rules.Story(1, "Bhopal", list(docs), set(topics), OWNERS, **kw)


def three(title=WATER, **kw):
    return story(doc(1, PATRIKA, title), doc(2, JAGRAN, title + " says city"), doc(3, UJALA, title + " from today"), **kw)


def status(s):
    return rules.check(s, NOW)["status"]


# --- 1. the three-step check and every status -----------------------------------------------------------------------

def test_ready_needs_all_three_steps():
    assert status(three()) == "ALMOST"                                    # step 2 needs the owner
    assert status(three(confirmed=True)) == "READY"
    assert status(three(primary="https://x.gov.in/a", primary_matches=True)) == "READY"
    assert status(three(primary="https://x.gov.in/a")) == "ALMOST"        # a link nobody confirmed is not a primary source


def test_official_source_and_two_outlets_is_ready():
    s = story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER), doc(3, "bmc.gov.in", WATER, official=True))
    assert status(s) == "READY"
    assert status(story(doc(1, PATRIKA, WATER), doc(3, "bmc.gov.in", WATER, official=True))) == "WATCH"


def test_watch_and_hold():
    assert status(story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER))) == "WATCH"
    assert status(story(doc(1, PATRIKA, WATER))) == "HOLD"
    assert status(story(doc(1, JAGRAN, WATER), doc(2, NAIDUNIA, WATER))) == "HOLD"  # one owner


def test_copies_of_one_press_release_count_once():
    s = three()
    for d in s.docs[1:]:
        d.is_copy, d.matched = True, 1
    assert status(s) == "HOLD"


def test_an_outlet_whose_owner_is_unknown_does_not_count():
    s = story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER), doc(3, "somesite.example", WATER))
    chk = rules.check(s, NOW)
    assert chk["status"] == "WATCH" and "somesite.example" in " ".join(chk["notes"])


def test_older_than_48_hours_is_never_ready():
    s = three(confirmed=True)
    s.docs[0].when = NOW - timedelta(hours=49)
    assert status(s) == "HOLD"


@pytest.mark.parametrize("a, b, kind", [
    ("12 dead in bus accident near Bhopal", "8 dead in bus accident near Bhopal", "dead"),
    ("भोपाल में बस हादसा, 12 लोगों की मौत", "Bus accident in Bhopal kills 8", "dead"),
    ("12 dead, 8 injured in Bhopal", "8 dead, 12 injured in Bhopal", "dead"),
    ("Flyover to cost 45 crore", "फ्लाईओवर पर खर्च होंगे 54 करोड़", "rupees"),
    ("No water in Kolar", "एमपी नगर में पानी नहीं", "place"),
    ("Water cut on December 21", "22 दिसंबर को पानी बंद", "date"),
    ("Mayor Sharma opens park", "महापौर राय ने पार्क खोला", "mayor"),
])
def test_sources_that_differ_are_a_conflict(a, b, kind):
    s = story(doc(1, PATRIKA, a), doc(2, UJALA, b), doc(3, FPJ, "Bhopal story"), confirmed=True)
    chk = rules.check(s, NOW)
    assert chk["status"] == "CONFLICT"
    assert chk["conflicts"][0].startswith(kind)


@pytest.mark.parametrize("a, b", [
    ("Cabinet clears 72,400 crore", "कैबिनेट ने 72 हजार करोड़ मंजूर किए"),                      # the same figure, rounded
    ("4.27 lakh people bitten in 19 months", "19 महीने में 4.27 लाख मामले, रोज 1,310 लोग"),   # the same figure, counted differently
    ("Bus every 10 minutes", "हर 6 से 10 मिनट में बस"),
    ("Water cut on December 21", "21-22 दिसंबर को पानी बंद"),
    ("77 वर्षीय बुजुर्ग का सम्मान", "30 साल के रिश्ते का सम्मान"),
    ("Five-year-old plan revived", "2 dead in old case"),
])
def test_figures_that_agree_are_no_conflict(a, b):
    assert facts.differences([("A", a), ("B", b)], "Bhopal") == []


def test_death_tolls_inside_the_articles_are_compared():
    read = lambda n: {"ok": True, "toll": {"dead": [n], "injured": []}}  # noqa: E731
    s = three(confirmed=True, readings={1: read(12), 2: read(8), 3: read(12)})
    assert status(s) == "CONFLICT"


# --- 2 and 3. score and format ---------------------------------------------------------------------------------------

def test_every_point_has_a_reason_and_the_weights_make_100():
    s = three(confirmed=True, earlier=2)
    points, parts = rules.score(s, rules.check(s, NOW), NOW)
    assert points == sum(p["points"] for p in parts) and all(p["why"] for p in parts)
    assert sum(CONFIG["weights"].values()) == 100 and {p["part"] for p in parts} == set(CONFIG["weights"])


def test_state_news_scores_less_daily_life_than_city_news():
    part = lambda t: rules.score(three(t), rules.check(three(t), NOW), NOW)[1][0]["points"]  # noqa: E731
    assert part("Water supply to be hit in Satna for two days") < part(WATER) == 25


@pytest.mark.parametrize("points, n, title, st, want", [
    (80, 5, "Contaminated water in Kolar, 40 injured", "READY", "REEL"),
    (80, 5, "New bridge in Bhopal costs 12 crore", "READY", "REEL"),
    (80, 5, "New timetable for 25,000 passengers in Bhopal", "READY", "REEL"),
    (80, 5, "New bench in Bhopal park", "READY", "CAROUSEL"),   # high score, none of the four reasons
    (74, 3, WATER, "READY", "CAROUSEL"),
    (74, 2, WATER, "READY", "POST"),
    (49, 5, WATER, "READY", "STORY"),
    (20, 5, WATER, "READY", "STORY"),                            # a practical update
    (20, 5, "New bench in Bhopal park", "READY", "DIGEST"),
    (90, 5, WATER, "WATCH", None), (90, 5, WATER, "CONFLICT", None), (90, 5, WATER, "HOLD", None),
])
def test_format(points, n, title, st, want):
    fmt, why = rules.choose_format(three(title), st, points, n)
    assert fmt == want and why


# --- 4, 5 and 9. templates and kits ------------------------------------------------------------------------------------

@pytest.mark.parametrize("fmt", ["POST", "CAROUSEL", "REEL", "STORY"])
def test_a_kit_fills_only_the_named_slots(fmt):
    s = three(confirmed=True)
    k = kit.build(s, rules.check(s, NOW), fmt)
    assert tuple(sorted(k["slots"])) == tuple(sorted(kit.TEMPLATES[fmt]))
    assert k["caption_en"] and k["caption_hi"] and len(k["sources"]) == 3 and len(k["checklist"]) >= 4
    assert len(k["hook"].rstrip("…").split()) <= 9
    if fmt == "REEL":
        assert [b["at"] for b in k["slots"]["beats"]] == ["0-3 s", "3-15 s", "15-30 s", "last 5 s"]
        assert "Follow LIVABLE for verified Bhopal news" in k["slots"]["beats"][-1]["text"] and k["voice_over_hi"]
        assert any("Never AI" in x for x in k["shots"])


def test_every_factual_line_in_a_kit_is_in_a_source():
    s = three("Bhopal gets 13 new electric buses, one every 10 minutes", topics=["roads_transport"])
    k = kit.build(s, rules.check(s, NOW), "CAROUSEL")
    titles = " ".join(d.title for d in s.docs)
    for line in k["what_happened"]:
        assert line.rsplit(" (", 1)[0] in titles
    for slide in k["slots"]["slides"]:
        assert slide["fact"].rstrip("…") in titles


def test_a_number_is_never_cut_at_its_comma():
    s = three("Cabinet clears 72,400 crore for Bhopal roads, 8 new stations to open")
    assert [c["text"] for c in kit.clauses(s, "en")][0] == "Cabinet clears 72,400 crore for Bhopal roads"
    assert not any(c["text"].startswith("300") for c in kit.clauses(s, "en"))


def test_key_number_needs_two_owners():
    one = story(doc(1, PATRIKA, "Bhopal gets 13 buses"), doc(2, UJALA, "Bhopal gets new buses"))
    assert kit.key_number(one) is None
    assert kit.key_number(story(doc(1, JAGRAN, "Bhopal gets 13 buses"), doc(2, NAIDUNIA, "13 buses for Bhopal"))) is None  # one owner
    assert kit.key_number(story(doc(1, PATRIKA, "Bhopal gets 13 buses"), doc(2, UJALA, "13 buses for Bhopal")))["text"] == "13 buses"


def test_machine_translation_is_always_marked():
    s = story(*(doc(i, h, "भोपाल में नई बस सेवा शुरू हुई आज", language="hi", title_en="New bus service started in Bhopal today") for i, h in enumerate((PATRIKA, UJALA, JAGRAN), 1)))
    k = kit.build(s, rules.check(s, NOW), "POST")
    assert k["machine_translated"] and all(kit.MT in x for x in k["what_happened"])


@pytest.mark.parametrize("key, title", [
    ("water_cut", WATER), ("water_cut", "भोपाल के कोलार में दो दिन पानी की सप्लाई बंद"), ("waterlogging", "Waterlogging in MP Nagar"), ("waterlogging", "भोपाल में जलभराव"),
    ("heat_wave", "Heatwave alert in Bhopal"), ("power_cut", "Power cut in Arera Colony"), ("power_cut", "भोपाल में बिजली कटौती"),
    ("air_quality", "Bhopal AQI turns very poor"), ("festival_traffic", "Bhopal traffic diversion for Ganesh immersion"), ("festival_traffic", "भोपाल में ट्रैफिक डायवर्ट"),
    ("exam_results", "MP Board class 12 result declared"), ("budget_day", "Bhopal municipal budget presented"),
])
def test_prepared_kits(key, title):
    s = three(title, confirmed=True)
    assert s.event["key"] == key
    k = kit.build(s, rules.check(s, NOW), "POST")
    assert k["prepared"] and "{" not in json.dumps([k["hook"], k["hook_hi"], k["what_you_can_do"], k["what_you_can_do_hi"]])


def test_numbers_come_from_around_and_no_emergency_line_is_offered_for_fact_checks():
    listed = (ROOT / "frontend/bhopal/services.json").read_text() + (ROOT / "frontend/nearme-data.js").read_text()
    for city in ("Bhopal", "Dehradun"):
        assert "155304" in events.action("Bhopal", None, ["Potholes in Bhopal"])[0]
        for topic in kit.WHY:
            for n in re.findall(r"[\d-]{3,}", events.office(city, {topic}, ["x"])):
                assert n.strip("-") in listed and n not in events._EMERGENCY


# --- 10. safety blocks ---------------------------------------------------------------------------------------------------

def rules_hit(*titles, hosts=(PATRIKA, UJALA, FPJ), official=False, **kw):
    s = story(*(doc(i, h, t) for i, (h, t) in enumerate(zip(hosts, titles), 1)), **kw)
    return {r for r, _ in rules.blocked(s, official)}


@pytest.mark.parametrize("title, rule", [
    ("Woman raped in Bhopal, two held", safety.SURVIVOR), ("भोपाल में महिला से दुष्कर्म", safety.SURVIVOR),
    ("Boy, 12, dies in Bhopal accident", safety.CHILD), ("नाबालिग ने की चोरी", safety.CHILD), ("5 साल के मासूम की मौत", safety.CHILD),
    ("Juvenile held for theft in Bhopal", safety.CHILD),
    ("Communal tension in old Bhopal", safety.COMMUNAL), ("भोपाल में दलित परिवार का बहिष्कार", safety.COMMUNAL), ("मस्जिद को लेकर विवाद", safety.COMMUNAL),
    ("Bhopal doctor claims miracle cure for diabetes", safety.MEDICAL), ("कैंसर का इलाज संभव, दावा", safety.MEDICAL),
    ("Husband kills self after row in Bhopal", safety.PRIVATE), ("भोपाल में युवक की मौत", safety.PRIVATE),
])
def test_safety_blocks(title, rule):
    assert rule in rules_hit(title, title + " today")


def test_an_accusation_from_one_outlet_is_blocked_and_from_two_is_not():
    assert safety.ONE_OUTLET in rules_hit("Officer Verma arrested in bribe case", "Bhopal office closed today")
    assert safety.ONE_OUTLET not in rules_hit("Officer Verma arrested in bribe case", "Officer Verma held, arrested by Lokayukta")
    assert safety.ONE_OUTLET in rules_hit("Verma arrested", "Verma arrested in Bhopal", hosts=(JAGRAN, NAIDUNIA))  # one owner


def test_disputed_and_already_sensitive_labels_block():
    assert rules_hit(WATER, WATER, flags={1: {"disputed"}}) == {safety.DISPUTED}
    assert rules_hit(WATER, WATER, flags={2: {"sensitive"}}) == {safety.SURVIVOR}


def test_medical_claim_with_an_official_source_passes_and_so_does_civic_news():
    assert safety.MEDICAL not in rules_hit("New treatment approved by court", "New treatment approved", official=True)
    assert rules_hit(WATER, "Bhopal gets 13 new electric buses", "भोपाल में पानी की सप्लाई बंद रहेगी") == set()


# --- 6. the owner's library ------------------------------------------------------------------------------------------------

def track(name, licence, mood="serious", formats=""):
    return {"name": name, "mood": mood, "tempo": "", "length": "", "licence": licence, "formats": formats}


def test_a_track_without_a_cleared_licence_is_never_suggested():
    tracks = [track("empty", ""), track("spaces", "  "), track("not", "Not cleared"), track("un", "uncleared"), track("pending", "pending"), track("q", "CC BY?"),
              track("good", "Bought, invoice 12"), track("free", "No copyright, YouTube Audio Library"), track("happy", "Own work", mood="light"), track("post only", "Own work", formats="Story")]
    s = three("Contaminated water alert in Bhopal")
    assert kit.suggest_tracks(s, "REEL", False, tracks)["tracks"] == ["good", "free"]
    assert kit.suggest_tracks(s, "REEL", True, tracks)["tracks"] == ["happy"]
    assert kit.suggest_tracks(s, "REEL", False, tracks[:6])["tracks"] == []


def test_a_visual_without_rights_is_never_suggested_and_the_place_must_match():
    v = lambda name, place, rights: {"name": name, "place": place, "type": "clip", "source": "own", "rights": rights}  # noqa: E731
    got = kit.suggest_visuals(three(), [v("kolar", "Kolar", "Own footage"), v("none", "Kolar", ""), v("no", "Kolar", "not cleared"), v("lake", "Upper Lake", "Own footage"), v("city", "Bhopal", "CC BY 4.0")])
    assert [x.split(" (")[0] for x in got] == ["kolar", "city"]


# --- reading articles --------------------------------------------------------------------------------------------------------

class Web:
    """A fake web. Pages: url -> (status, html). Records every address asked for."""

    def __init__(self, pages, robots="User-agent: *\nAllow: /"):
        self.pages, self.robots, self.asked = pages, robots, []

    def get(self, url, headers=None):
        self.asked.append(url)
        code, text = (200, self.robots) if url.endswith("/robots.txt") else self.pages.get(url, (404, ""))
        return Response(url, code, text.encode(), "text/html")


ARTICLE = "The corporation said water supply will stop in Kolar for repairs to the main line, and tankers will be sent to every colony on both days until the work is over."


def test_article_text_is_never_kept():
    web = Web({"https://p.test/a": (200, f'<script type="application/ld+json">{json.dumps({"articleBody": ARTICLE * 3})}</script><a href="https://bmc.gov.in/orders/12.html">order</a><a href="https://bmc.gov.in/">home</a>')})
    found = Reader(web).read("https://p.test/a")
    assert found["ok"] and found["links"] == ["https://bmc.gov.in/orders/12.html"]  # not the office's home page
    assert not re.search("corporation|tanker|colony", json.dumps(found))


@pytest.mark.parametrize("robots", ["User-agent: *\nDisallow: /", "User-agent: GPTBot\nDisallow: /", "User-agent: ClaudeBot\nDisallow: /"])
def test_a_site_that_refuses_is_not_read(robots):
    web = Web({"https://p.test/a": (200, f"<p>{ARTICLE}</p>")}, robots)
    assert Reader(web).read("https://p.test/a") == {"ok": False}
    assert web.asked == ["https://p.test/robots.txt"]


def test_an_official_page_must_speak_of_the_story():
    web = Web({"https://bmc.gov.in/a": (200, f"<p>{ARTICLE}</p>"), "https://bmc.gov.in/b": (200, "<p>Tender for office chairs and tables in the head office building</p>")})
    assert Reader(web).confirms("https://bmc.gov.in/a", ["Water supply to stop in Kolar for main line repairs"])
    assert not Reader(web).confirms("https://bmc.gov.in/b", ["Water supply to stop in Kolar for main line repairs"])


def test_one_press_release_under_two_headlines_is_seen():
    a, b = shingles(ARTICLE), shingles("Bhopal: " + ARTICLE)
    assert same_text(a, b) and not same_text(a, shingles("A quite different report about buses and the routes they take each day across the old city and the new one, with waiting times and fares."))


# --- the whole run, with a database -------------------------------------------------------------------------------------------

class Phone:
    """Stands in for Telegram, Notion and Buffer over real HTTP code. Records each request."""

    def __init__(self):
        self.requests, self.sent, self.updates, self.fail, self.rows = [], [], [], False, {}
        self.client = httpx.Client(transport=httpx.MockTransport(self.answer))
        self.telegram = services.Telegram("TOKEN", "42", self.client)

    def answer(self, req):
        self.requests.append((req.method, str(req.url)))
        body = json.loads(req.content or b"{}")
        if self.fail:
            return httpx.Response(500, json={"ok": False})
        if req.url.path.endswith("/getUpdates"):
            got = [u for u in self.updates if u["update_id"] >= body["offset"]]
            return httpx.Response(200, json={"ok": True, "result": got})
        if req.url.path.endswith("/sendMessage"):
            self.sent.append(body)
        if req.url.path.endswith("/query"):
            return httpx.Response(200, json={"results": self.rows.get(req.url.path.split("/")[3], []), "has_more": False})
        return httpx.Response(200, json={"ok": True, "result": True})

    def tap(self, sid, action, chat=42):
        self.updates.append({"update_id": len(self.updates) + 1, "callback_query": {"id": "q", "data": f"{action}:{sid}", "message": {"message_id": 7, "chat": {"id": chat}}}})

    @property
    def texts(self):
        return [m["text"] for m in self.sent]


@pytest.fixture()
def phone():
    return Phone()


_n = iter(range(1, 10_000))


def add(conn, host, title, at=NOW, sid=None, city="Bhopal", topic="water_sanitation", language="en"):
    """Insert a grouped, tagged document, as collection leaves it. Returns the story id."""
    src = conn.execute("SELECT id FROM sources WHERE slug = 'gdelt-doc'").fetchone()[0]
    did = conn.execute("INSERT INTO documents (source_id, url, title, language, published_at, publisher) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
                       (src, f"https://{host}/n{next(_n)}", title, language, at, host)).fetchone()[0]
    conn.execute("INSERT INTO document_places SELECT %s, id, 'city', 'rule', 0.6, 'x' FROM places WHERE name = %s AND level = 'city'", (did, city))
    conn.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'category', %s, 'rule:t')", (did, topic))
    sid = sid or conn.execute("INSERT INTO stories DEFAULT VALUES RETURNING id").fetchone()[0]
    conn.execute("INSERT INTO story_documents (document_id, story_id, method) VALUES (%s, %s, 'rule:t')", (did, sid))
    conn.commit()
    return sid


def go(conn, phone, now=NOW, **kw):
    r = Radar(conn, now, phone.telegram, **kw)
    r.run()
    return r


def alerts(phone):
    return [t for t in phone.texts if t.startswith(("PRIORITY", "READY", "ALMOST"))]


def row(conn, sid, col="status"):
    return conn.execute(f"SELECT {col} FROM radar.stories WHERE story_id = %s", (sid,)).fetchone()[0]


def full(conn, at=NOW, title=WATER, **kw):
    kw = {"language": "hi", **kw}  # only Hindi outlets: the gap points take it past the alert score
    sid = add(conn, PATRIKA, title, at, **kw)
    add(conn, UJALA, title + " says city", at, sid, **kw)
    add(conn, JAGRAN, title + " from today", at, sid, **kw)
    return sid


def test_watch_becomes_almost_then_ready_after_the_owner_checks(conn, phone):
    sid = add(conn, PATRIKA, WATER, NOW - timedelta(hours=3))
    add(conn, UJALA, WATER + " says city", NOW - timedelta(hours=2), sid)
    go(conn, phone)
    assert row(conn, sid) == "WATCH" and not alerts(phone)
    add(conn, JAGRAN, WATER + " from today", NOW, sid)
    go(conn, phone, NOW + timedelta(hours=1))
    assert row(conn, sid) == "ALMOST" and len(alerts(phone)) == 1
    assert "It was on WATCH" in phone.texts[-1] and "155304" in phone.texts[-1]
    buttons = [m["reply_markup"] for m in phone.sent if "reply_markup" in m][-1]["inline_keyboard"]
    assert [b["text"] for r in buttons for b in r] == ["Primary checked", "Posted", "Made reel", "Skip", "Wrong"]
    go(conn, phone, NOW + timedelta(hours=2))
    assert len(alerts(phone)) == 1  # never twice
    phone.tap(sid, "primary")
    go(conn, phone, NOW + timedelta(hours=3))
    assert row(conn, sid) == "READY" and len(alerts(phone)) == 2 and "now READY" in alerts(phone)[-1]


def test_taps_are_stored_once_and_a_strangers_tap_is_ignored(conn, phone):
    sid = full(conn)
    go(conn, phone)
    phone.tap(sid, "wrong", chat=666)
    phone.tap(sid, "posted")
    phone.tap("1; DROP TABLE documents", "posted")
    go(conn, phone, NOW + timedelta(hours=1))
    assert row(conn, sid, "tap") == "posted"
    before = row(conn, sid, "tapped_at")
    go(conn, phone, NOW + timedelta(hours=2))
    assert row(conn, sid, "tapped_at") == before


def test_quiet_hours_hold_all_but_urgent_safety_stories(conn, phone):
    night = datetime(2026, 12, 10, 18, 30, tzinfo=timezone.utc)  # midnight in India
    calm = full(conn, night - timedelta(hours=1))
    go(conn, phone, night)
    assert row(conn, calm) == "ALMOST" and not phone.sent
    urgent = full(conn, night - timedelta(hours=1), "Contaminated water in MP Nagar Bhopal leaves 40 injured", topic="health")
    phone.tap(urgent, "primary")
    go(conn, phone, night + timedelta(minutes=30))   # not stored yet when tapped, so tap again
    phone.tap(urgent, "primary")
    go(conn, phone, night + timedelta(hours=1))
    assert alerts(phone) and all(t.startswith("PRIORITY") and "MP Nagar" in t for t in alerts(phone))
    go(conn, phone, datetime(2026, 12, 11, 0, 20, tzinfo=timezone.utc))  # 5:50 am
    assert not any("Kolar" in t for t in alerts(phone))
    go(conn, phone, datetime(2026, 12, 11, 0, 31, tzinfo=timezone.utc))  # 6:01 am
    assert sum("Kolar" in t for t in alerts(phone)) == 1


def test_conflict_kept_apart_by_grouping_is_still_seen_and_stops_a_sent_story(conn, phone):
    title = "Bridge collapse on Hoshangabad road leaves 12 dead near Bhopal"
    sid = full(conn, title=title, topic="roads_transport")
    go(conn, phone)
    assert row(conn, sid) == "ALMOST" and len(alerts(phone)) == 1
    add(conn, FPJ, title.replace("12", "8"), NOW, topic="roads_transport", language="hi")  # grouping puts it in a story of its own
    go(conn, phone, NOW + timedelta(hours=1))
    assert row(conn, sid) == "CONFLICT"
    assert phone.texts[-1].startswith("STOP") or any(t.startswith("STOP") and "12 dead" in t and "8 dead" in t for t in phone.texts)


def test_blocked_story_is_logged_and_never_shown(conn, phone):
    sid = full(conn, title="Girl raped in Kolar Bhopal police say")
    go(conn, phone, datetime(2026, 12, 10, 3, 0, tzinfo=timezone.utc) + timedelta(hours=6))
    assert row(conn, sid) == "BLOCKED"
    assert conn.execute("SELECT count(*) FROM radar.blocks WHERE story_id = %s", (sid,)).fetchone()[0] >= 1
    assert not any("Kolar" in t for t in phone.texts)
    go(conn, phone, datetime(2026, 12, 14, 9, 0, tzinfo=timezone.utc))  # Monday: the weekly report
    weekly = next(t for t in phone.texts if t.startswith("WEEKLY"))
    assert f"story {sid}" in weekly and "https://" not in weekly


def test_both_ways_of_typing_a_hindi_letter_are_read(conn, phone):
    """Real headlines hold both: one letter (U+095C) and two (U+0921 U+093C)."""
    sid = add(conn, PATRIKA, "भोपाल में लड\u093cकी से छेड\u093cछाड\u093c", language="hi")
    add(conn, UJALA, "भोपाल में लड\u093cकी से छे\u095cछा\u095c", sid=sid, language="hi")
    calm = add(conn, PATRIKA, "भोपाल में पुल पर 12 करो\u095c खर्च", language="hi")
    add(conn, UJALA, "भोपाल में पुल पर 15 करो\u095c खर्च", sid=calm, language="hi")
    go(conn, phone)
    assert row(conn, sid) == "BLOCKED" and row(conn, calm) == "CONFLICT"


def test_followup_when_a_later_story_matches_a_posted_one(conn, phone):
    sid = full(conn)
    go(conn, phone)
    phone.tap(sid, "posted")
    go(conn, phone, NOW + timedelta(hours=1))
    assert not any(t.startswith("FOLLOW-UP") for t in phone.texts)
    later = NOW + timedelta(days=9)
    again = add(conn, PATRIKA, "Kolar water cut enters third day", later, topic="water_sanitation")
    add(conn, UJALA, "No water in Kolar again", later, again)
    other = add(conn, PATRIKA, "Waterlogging in MP Nagar", later)
    add(conn, UJALA, "Waterlogging in MP Nagar again", later, other)
    go(conn, phone, later + timedelta(hours=1))
    go(conn, phone, later + timedelta(hours=2))
    got = [t for t in phone.texts if t.startswith("FOLLOW-UP")]
    assert len(got) == 1 and "you posted this on 10 December 2026" in got[0] and "WATCH" in got[0] and "1 Independent sources" in got[0]


def test_daily_digest_once_per_city_to_telegram_and_notion(conn, phone):
    full(conn, datetime(2026, 12, 10, 1, 0, tzinfo=timezone.utc))
    notion, ids = services.Notion("SECRET", phone.client), {"page": "PAGE"}
    go(conn, phone, datetime(2026, 12, 10, 2, 20, tzinfo=timezone.utc), notion=notion, ids=ids)  # 7:50 am
    assert not any(t.startswith("BHOPAL ·") for t in phone.texts)
    for minutes in (0, 30):
        go(conn, phone, datetime(2026, 12, 10, 2, 40 , tzinfo=timezone.utc) + timedelta(minutes=minutes), notion=notion, ids=ids)
    assert sum(t.startswith("BHOPAL ·") for t in phone.texts) == sum(t.startswith("DEHRADUN ·") for t in phone.texts) == 1
    assert [r for r in phone.requests if r[0] == "PATCH"] == [("PATCH", "https://api.notion.com/v1/blocks/PAGE/children")] * 2


def test_library_is_read_from_notion(conn, phone):
    t = lambda s: {"type": "rich_text", "rich_text": [{"plain_text": s}]}  # noqa: E731
    page = lambda name, lic: {"properties": {"Name": {"type": "title", "title": [{"plain_text": name}]}, "Mood": {"type": "multi_select", "multi_select": [{"name": "Neutral"}]},  # noqa: E731
                                             "Licence": {"type": "select", "select": {"name": lic} if lic else None}, "Formats": t("Reel, Story")}}
    phone.rows["TRACKS"] = [page("Cleared track", "Own work"), page("Unlicensed track", None)]
    r = Radar(conn, NOW, phone.telegram, notion=services.Notion("SECRET", phone.client), ids={"tracks": "TRACKS"})
    assert kit.suggest_tracks(three(), "STORY", True, r.library()["tracks"])["tracks"] == ["Cleared track"]


def test_a_failed_send_is_tried_again(conn, phone):
    sid = full(conn)
    phone.fail = True
    r = go(conn, phone)
    assert r.failed and row(conn, sid, "alerted_status") is None
    phone.fail = False
    go(conn, phone, NOW + timedelta(hours=1))
    assert len(alerts(phone)) == 1


def test_learning_suggests_and_changes_nothing(conn, phone):
    before = (ROOT / "backend/livable/radar/config.json").read_bytes()
    for i in range(12):
        sid = 9000 + i
        parts = [{"part": p, "points": 10 if p != "rising" or i < 6 else 0} for p in CONFIG["weights"]]
        conn.execute("""INSERT INTO radar.stories (story_id, city, status, result, tap, tapped_at) VALUES (%s, 'Bhopal', 'READY', %s, %s, %s)""",
                     (sid, json.dumps({"title": "x", "parts": parts}), "posted" if i < 6 else "skip", NOW))
    rep = Radar(conn, NOW).learning()
    assert len(rep["suggestions"]) == 1 and rep["suggestions"][0].startswith("- Rising: try 15 instead of 10")
    assert (ROOT / "backend/livable/radar/config.json").read_bytes() == before


def test_long_messages_are_split_for_telegram(phone):
    phone.telegram.send("\n".join(["ख" * 300] * 40), 5)
    assert len(phone.sent) > 1 and all(len(m["text"]) <= 4096 for m in phone.sent)
    assert ["reply_markup" in m for m in phone.sent] == [True] + [False] * (len(phone.sent) - 1)
    assert all(m["protect_content"] for m in phone.sent)


# --- 11. nothing public -----------------------------------------------------------------------------------------------------------

def test_the_public_log_never_shows_a_story(conn, phone, monkeypatch, capsys, tmp_path):
    """The repository's Actions logs are public. Success, a service failure and a crash must all print counts only."""
    now = datetime.now(timezone.utc)
    sid = full(conn, now - timedelta(hours=1))
    monkeypatch.setenv("DATABASE_URL", conn.info.dsn + " password=" + conn.info.password)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "SECRETTOKEN")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "42")
    monkeypatch.setattr(radar_run.httpx, "Client", lambda **kw: phone.client)
    monkeypatch.setattr(radar_run, "HttpFetcher", lambda: Web({}))
    tree = lambda: subprocess.run(["git", "status", "--porcelain", "--ignored"], cwd=ROOT, capture_output=True, text=True).stdout  # noqa: E731
    files = tree()
    assert radar_run.main() == 0
    phone.client = httpx.Client(transport=httpx.MockTransport(phone.answer))
    phone.fail = True
    assert radar_run.main() == 1
    monkeypatch.setattr(Radar, "run", lambda self: (_ for _ in ()).throw(ValueError(WATER)))
    assert radar_run.main() == 1
    out = "".join(capsys.readouterr())
    assert "radar:" in out
    for secret in ("Kolar", "Water", "patrika", "SECRETTOKEN", "https://", f"story {sid}"):
        assert secret not in out
    assert tree() == files  # no file written anywhere in the repository


def test_it_writes_only_to_telegram_and_notion(conn, phone):
    full(conn)
    go(conn, phone, notion=services.Notion("SECRET", phone.client), ids={"page": "P", "tracks": "T", "visuals": "V"}, buffer=services.Buffer("KEY", phone.client))
    writes = {httpx.URL(u).host for m, u in phone.requests if m != "GET"}
    assert writes == {"api.telegram.org", "api.notion.com"}
    source = (ROOT / "backend/livable/radar/services.py").read_text()
    assert "mutation" not in source  # Buffer is only ever read


def test_the_public_key_cannot_reach_the_radar(conn):
    conn.execute("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF; END $$")
    conn.commit()
    for table in ("stories", "readings", "blocks", "followups", "state"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege), conn.transaction():
            conn.execute("SET LOCAL ROLE anon")
            conn.execute(f"SELECT * FROM radar.{table}")
        assert conn.execute("SELECT relrowsecurity FROM pg_class WHERE oid = %s::regclass", (f"radar.{table}",)).fetchone()[0]


def test_the_workflow_step_can_only_reach_private_places():
    text = (ROOT / ".github/workflows/collect.yml").read_text()
    step = text.split("- name: Private story radar")[1].split("      - name:")[0]
    assert "uv run livable-radar" in step
    assert not re.search(r"GH_TOKEN|github\.token|GITHUB_STEP_SUMMARY|GITHUB_OUTPUT|upload-artifact|gh |tee|>", step)
    assert "set -x" not in text and "ACTIONS_STEP_DEBUG" not in text


def test_no_public_page_or_function_mentions_the_radar():
    for f in (ROOT / "frontend").rglob("*"):
        if f.suffix in (".js", ".html", ".xml", ".json", ".txt"):
            assert "radar." not in f.read_text(encoding="utf-8", errors="ignore").lower() or "livable.radar" not in f.read_text(encoding="utf-8", errors="ignore")
    for f in (ROOT / "db/migrations").glob("*.sql"):
        if f.name != "0026_radar.sql":
            assert "radar." not in f.read_text()
    assert "GRANT" not in (ROOT / "db/migrations/0026_radar.sql").read_text()
