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
from livable.radar import CONFIG, facts, message, photo, rules, safety, telegram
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
WATER2 = "Kolar in Bhopal faces two days without water supply, says corporation"
WATER3 = "Pipeline repair: no water supply for Kolar residents in Bhopal for two days"


def doc(i, host, title, hours=2, language="en", official=False, title_en=None, path="story"):
    return Doc(i, f"https://{host}/{path}-{i}", title, title_en, language, NOW - timedelta(hours=hours), host, official, {1})


def story(*docs, topics=("water_sanitation",), **kw):
    return rules.Story(1, "Bhopal", list(docs), set(topics), OWNERS, **kw)


def three(a=WATER, b=WATER2, c=WATER3, **kw):
    return story(doc(1, PATRIKA, a), doc(2, JAGRAN, b), doc(3, UJALA, c), **kw)


def status(s):
    return rules.check(s, NOW)["status"]


def send_text(s, photo=None):
    chk = rules.check(s, NOW)
    return message.build(s, chk, rules.score(s, chk, NOW)[0], NOW, photo)


# --- 3 independent sources ------------------------------------------------------------------------------------------

def verified(s):
    return rules.check(s, NOW)["verified"]


def test_two_owners_are_needed_to_send_and_three_to_verify():
    assert status(three()) == "READY" and verified(three())
    two = story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER2))
    assert status(two) == "READY" and not verified(two)
    assert status(story(doc(1, JAGRAN, WATER), doc(2, NAIDUNIA, WATER2), doc(3, JAGRAN, WATER3))) == "HOLD"       # one owner
    assert status(story(doc(1, JAGRAN, WATER), doc(2, NAIDUNIA, WATER2), doc(3, PATRIKA, WATER3))) == "READY"
    assert not verified(story(doc(1, JAGRAN, WATER), doc(2, NAIDUNIA, WATER2), doc(3, PATRIKA, WATER3)))          # two owners


def test_two_sources_with_any_disagreement_are_not_sent():
    dead = ("12 dead in Bhopal bus accident", "Bhopal bus overturns, 12 killed")
    assert status(story(doc(1, PATRIKA, dead[0]), doc(2, UJALA, dead[1]))) == "READY"
    against = doc(3, JAGRAN, "Bus falls near Bhopal, 8 dead")
    assert status(story(doc(1, PATRIKA, dead[0]), doc(2, UJALA, dead[1]), against)) == "CONFLICT"
    assert status(story(doc(1, PATRIKA, dead[0]), doc(2, UJALA, dead[1]), rivals=[against])) == "CONFLICT"


def test_all_official_bodies_together_are_one_source():
    gov = [doc(3, "bmc.gov.in", WATER3, official=True), doc(4, "mp.gov.in", "Tankers for Kolar while water supply is shut two days", official=True)]
    assert status(story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER2), *gov)) == "READY"
    assert not verified(story(doc(1, PATRIKA, WATER), *gov))
    assert status(story(*gov)) == "HOLD"


def test_copied_headlines_and_copied_articles_count_once():
    assert not verified(three(b=WATER + " says city"))        # the same headline under another name
    assert not verified(three(copies={(1, 2)}))               # the same article text under two headlines
    s = three()
    s.docs[2].is_copy, s.docs[2].matched = True, 1                # as grouping marked it
    assert not verified(s)
    assert status(story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER2), copies={(1, 2)})) == "HOLD"
    s = story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER2), doc(3, JAGRAN, WATER3), doc(9, "unknown.example", "Kolar water news"), copies={(9, 1), (9, 2)})
    assert not verified(s)                                        # two copies of one unknown site


def test_an_outlet_whose_owner_is_unknown_does_not_count():
    assert not verified(story(doc(1, PATRIKA, WATER), doc(2, UJALA, WATER2), doc(3, "somesite.example", WATER3)))
    assert status(story(doc(1, PATRIKA, WATER), doc(3, "somesite.example", WATER3))) == "HOLD"


def test_older_than_48_hours_is_never_ready():
    s = three()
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
def test_sources_that_differ_do_not_confirm_each_other(a, b, kind):
    s = story(doc(1, PATRIKA, a), doc(2, UJALA, b), doc(3, FPJ, "Bhopal story"))
    chk = rules.check(s, NOW)
    assert chk["status"] == "CONFLICT"
    assert facts.differences([("A", a), ("B", b)], "Bhopal")[0].startswith(kind)


def test_three_that_agree_pass_and_the_fourth_is_named_as_not_confirmed():
    t = ("12 dead in bus accident on Raisen road near Bhopal", "Bus overturns near Bhopal, 12 people killed", "Twelve dead as bus falls in gorge near Bhopal")
    s = story(doc(1, PATRIKA, t[0]), doc(2, UJALA, t[1]), doc(3, JAGRAN, t[2]), doc(4, FPJ, "8 dead in Bhopal bus accident"), topics=["roads_transport"])
    text = send_text(s)
    sure, unsure = text.split("NUMBERS TO USE: ")[1].split("\nNOT CONFIRMED: ")
    assert "(3 independent sources)" in text and "12 dead" in sure and "8 dead" not in sure and "8 dead" in unsure.split("\n")[0]


def test_as_many_sources_against_as_for_is_a_conflict():
    s = three("12 dead in Bhopal bus accident", "Bhopal bus overturns, 12 killed", "Bus falls near Bhopal, 12 dead")
    s.rivals = [doc(i, h, "8 dead in bus accident near Bhopal") for i, h in ((7, FPJ), (8, "ndtv.com"), (9, PATRIKA))]
    assert status(s) == "CONFLICT"


@pytest.mark.parametrize("a, b", [
    ("Cabinet clears 72,400 crore", "कैबिनेट ने 72 हजार करोड़ मंजूर किए"),                      # the same figure, rounded
    ("4.27 lakh people bitten in 19 months", "19 महीने में 4.27 लाख मामले, रोज 1,310 लोग"),   # the same figure, counted differently
    ("Bus every 10 minutes", "हर 6 से 10 मिनट में बस"),
    ("Water cut on December 21", "21-22 दिसंबर को पानी बंद"),
    ("77 वर्षीय बुजुर्ग का सम्मान", "30 साल के रिश्ते का सम्मान"),
    ("Five-year-old plan revived", "2 dead in old case"),
    ("साढ़े तीन घंटे बिजली गुल", "Power out for 3.5 hours"),
])
def test_figures_that_agree_are_no_conflict(a, b):
    assert facts.differences([("A", a), ("B", b)], "Bhopal") == []


def test_a_longer_place_name_needs_to_be_in_the_text():
    assert facts.places("No water in Kolar", "Bhopal") == {"Kolar"}
    assert "Kolar Road" in facts.places("Jam on Kolar Road", "Bhopal")


def test_death_tolls_inside_the_articles_are_compared():
    read = lambda n: {"ok": True, "toll": {"dead": [n], "injured": []}}  # noqa: E731
    s = three(readings={1: read(12), 2: read(8), 3: read(12)})
    assert status(s) == "CONFLICT"


# --- score ----------------------------------------------------------------------------------------------------------

def test_the_score_is_1_to_10_and_every_part_has_a_reason():
    s = three()
    points, parts = rules.score(s, rules.check(s, NOW), NOW)
    assert 1 <= points <= 10 and all(p["why"] for p in parts)
    assert sum(CONFIG["weights"].values()) == 100 and {p["part"] for p in parts} == set(CONFIG["weights"])


def points(*titles, topics):
    s = three(*titles, topics=topics)
    return rules.score(s, rules.check(s, NOW), NOW)[0]


def test_harm_in_the_city_scores_high_and_a_far_or_small_matter_low():
    assert points("Contaminated water in Kolar Bhopal, 40 injured", "40 injured by dirty water in Kolar", "Kolar: 40 people injured after bad water", topics=["health"]) >= 8
    assert 5 <= points(topics=["water_sanitation"]) < 8
    assert points("New bench in Bhopal park", "Bhopal park gets a bench today", "A bench for the park in Bhopal", topics=["civic_governance"]) < 5
    assert points("Water cut in Satna for two days", "Satna faces two days without tap water", "Taps dry in Satna town", topics=["water_sanitation"]) < 5


# --- the message ------------------------------------------------------------------------------------------------------

SHAPE = re.compile(r"""\A(🟢|🟡) POST-WORTHY · (\d+)/10 · (Bhopal|Dehradun)
(?P<headline>[^\n]+)

WHAT: (?P<what>[^\n]+(?:\n[^\n]+){1,2})
WHY IT MATTERS: [^\n]+
WHO'S AFFECTED: [^\n]+

VERIFIED ✅✅✅ \((?P<n>\d+) independent sources\)
(?P<sources>(?:\d+\. [^\n]+ · (?:\d+ min|\d+ h|\d+ days) ago · https?://\S+\n){3,})
NUMBERS TO USE: [^\n]+
NOT CONFIRMED: [^\n]+
FORMAT: (?P<format>Story|Reel) · TONE: (?P<tone>serious|neutral|light satire OK)
PHOTO: [^\n]+\Z""")


def test_the_message_has_exactly_the_agreed_shape():
    m = SHAPE.match(send_text(three()))
    assert m and m[1] == "🟡" and m["n"] == "3" and m["sources"].count("\n") == 3 and m["format"] == "Story"
    assert len(m["headline"].split()) <= 12
    m = SHAPE.match(send_text(three("Contaminated water in Kolar Bhopal, 40 injured", "40 injured by dirty water in Kolar", "Kolar: 40 people injured after bad water", topics=["health"])))
    assert m and m[1] == "🟢" and m["format"] == "Reel" and m["tone"] == "serious"
    assert "NOT CONFIRMED: none" in m[0]
    assert SHAPE.match(radar_run.sample(NOW)) and "SAMPLE, not real news" in radar_run.sample(NOW)


def test_a_long_headline_is_cut_at_12_words_with_a_mark():
    long = "Bhopal corporation says water supply to Kolar will stop for two days from Monday morning because of repairs"
    m = SHAPE.match(send_text(three(long, long.replace("says", "announces").replace("repairs", "a main line fault near dam"), "Water supply in Kolar Bhopal to stop for two days as old pipeline gets urgent repair work again")))
    assert len(m["headline"].split()) == 12 and m["headline"].endswith("…")


@pytest.mark.parametrize("titles", [
    (WATER, WATER2, WATER3),
    ("Cabinet clears 72,400 crore for 13 Bhopal roads", "भोपाल की 13 सड़कों को 72 हजार करोड़ मंजूर", "13 roads in Bhopal get Rs 72,400 crore nod on December 21, 2026"),
    ("शिकार के फंदे में फंसा तेंदुआ, साढ़े तीन घंटे रेस्क्यू के बाद बचा", "Leopard freed in Bhopal", "भोपाल में तेंदुए को बचाया गया"),
])
def test_no_number_that_is_not_in_a_source(titles):
    s = three(*titles)
    text = re.sub(r"https?://\S+|\d+ (?:min|h|days) ago|^\d+\. |\d+/10|\(\d+ independent sources\)", " ", send_text(s), flags=re.M).translate(facts.DIGITS)
    given = {n for t in titles for n in re.findall(r"\d[\d,.]*\d|\d", t.translate(facts.DIGITS))}
    assert set(re.findall(r"\d[\d,.]*\d|\d", text)) <= given
    assert '"तीन घंटे' not in text  # half of "साढ़े तीन घंटे" would be a wrong number


def test_every_quoted_piece_and_every_line_is_a_source_headline():
    s = three("Bhopal gets 13 new electric buses, mayor blames the last contractor", "13 electric buses for Bhopal reach the city depot", "Bhopal: 13 buses on electric power to run soon", topics=["roads_transport"])
    text, titles = send_text(s), [d.title for d in s.docs]
    m = SHAPE.match(text)
    assert m["headline"] in titles and all(line.rsplit(" (", 1)[0] in titles for line in m["what"].split("\n"))
    assert all(any(q in t for t in titles) for q in re.findall(r'"([^"]+)"', text))
    assert '"mayor blames the last contractor" (only patrika.com)' in text.split("NOT CONFIRMED: ")[1]


def test_a_number_needs_two_owners_to_be_a_number_to_use():
    s = story(doc(1, JAGRAN, "Bhopal gets 13 buses"), doc(2, NAIDUNIA, "13 buses for Bhopal depot"), doc(3, UJALA, "New buses come to Bhopal"), doc(4, PATRIKA, "Bhopal bus fleet grows"), topics=["roads_transport"])
    text = send_text(s)
    assert "NUMBERS TO USE: none" in text and "13 buses" in text.split("NOT CONFIRMED: ")[1]


@pytest.mark.parametrize("title, topic", [
    ("Two killed as truck hits scooter in Bhopal", "roads_transport"), ("भोपाल में सड़क हादसा", "roads_transport"), ("Officer arrested in Bhopal bribe case", "civic_governance"),
    ("Dengue cases rise in Bhopal", "civic_governance"), ("Flood water enters Bhopal homes", "civic_governance"), ("Temple road in Bhopal to be widened", "roads_transport"),
    ("Caste survey starts in Bhopal", "civic_governance"), ("New hospital wing opens in Bhopal", "health"), ("Bhopal theft cases double", "crime_safety"), ("भोपाल में युवक की हत्या", "civic_governance"),
])
def test_satire_is_never_suggested_for_a_grave_story(title, topic):
    assert rules.tone(three(title, "Bhopal news of the day", "Bhopal update", topics=[topic])) == "serious"


def test_light_satire_needs_a_light_topic_and_clean_articles():
    s = three("Bhopal road dug up again a week after repair", "Newly laid Bhopal road is dug up again", "Bhopal: week-old road broken up", topics=["roads_transport"])
    assert rules.tone(s) == "light satire OK"
    s.readings = {1: {"ok": True, "toll": {"dead": [2.0], "injured": []}, "rules": {}}}
    assert rules.tone(s) == "neutral"
    assert rules.tone(three(topics=[])) == "neutral"


def test_only_a_clearly_licensed_photo_of_the_place_is_offered():
    def page(i, title, licence, artist="<a href='x'>A. Person</a>", mime="image/jpeg", limits=""):
        meta = {"LicenseShortName": {"value": licence}, "Artist": {"value": artist}, "Restrictions": {"value": limits}}
        return {"index": i, "title": f"File:{title}", "imageinfo": [{"mime": mime, "descriptionurl": f"https://commons.wikimedia.org/wiki/{i}", "extmetadata": meta}]}

    def look(*pages, code=200):
        body = {"query": {"pages": {str(p["index"]): p for p in pages}}} if pages else {}
        return photo.find("Upper Lake", "Bhopal", httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(code, json=body))))

    bad = [page(1, "Upper Lake Bhopal.jpg", "CC BY-NC 4.0"), page(2, "Upper Lake Bhopal.jpg", "Fair use"), page(3, "Upper Lake Bhopal.jpg", "CC BY 4.0", artist=""),
           page(4, "Upper Lake Udaipur.jpg", "CC0"), page(5, "Upper Lake Bhopal.pdf", "CC0", mime="application/pdf"), page(6, "Upper Lake Bhopal.jpg", "CC0", limits="personality")]
    assert look(*bad) is None and look() is None and look(code=429) is None
    assert look(*bad, page(7, "Upper Lake, Bhopal.jpg", "CC BY-SA 4.0")) == "file photo of Upper Lake, not of the event. A. Person, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/7"


# --- safety blocks ---------------------------------------------------------------------------------------------------

def rules_hit(*titles, hosts=(PATRIKA, UJALA, FPJ), official=False, **kw):
    s = story(*(doc(i, h, t, official=official) for i, (h, t) in enumerate(zip(hosts, titles), 1)), **kw)
    return {r for r, _ in rules.blocked(s)}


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
    web = Web({"https://p.test/a": (200, f'<script type="application/ld+json">{json.dumps({"articleBody": ARTICLE * 3})}</script>')})
    found = Reader(web).read("https://p.test/a")
    assert found["ok"]
    assert not re.search("corporation|tanker|colony", json.dumps(found))


@pytest.mark.parametrize("robots", ["User-agent: *\nDisallow: /", "User-agent: GPTBot\nDisallow: /", "User-agent: ClaudeBot\nDisallow: /"])
def test_a_site_that_refuses_is_not_read(robots):
    web = Web({"https://p.test/a": (200, f"<p>{ARTICLE}</p>")}, robots)
    assert Reader(web).read("https://p.test/a") == {"ok": False}
    assert web.asked == ["https://p.test/robots.txt"]


def test_one_press_release_under_two_headlines_is_seen():
    a, b = shingles(ARTICLE), shingles("Bhopal: " + ARTICLE)
    assert same_text(a, b) and not same_text(a, shingles("A quite different report about buses and the routes they take each day across the old city and the new one, with waiting times and fares."))


# --- the whole run, with a database -------------------------------------------------------------------------------------------

class Phone:
    """Stands in for Telegram over real HTTP code. codes: what the next requests are answered with."""

    def __init__(self):
        self.requests, self.sent, self.codes = [], [], []
        self.client = httpx.Client(transport=httpx.MockTransport(self.answer))
        self.telegram = telegram.Telegram("TOKEN", "42", self.client)

    def answer(self, req):
        self.requests.append((req.method, str(req.url)))
        code = self.codes.pop(0) if self.codes else 200
        if isinstance(code, Exception):
            raise code
        if code != 200:
            return httpx.Response(code, json={"ok": False, "description": "secret detail"})
        self.sent.append(json.loads(req.content))
        return httpx.Response(200, json={"ok": True, "result": {"message_id": 100 + len(self.sent)}})

    @property
    def texts(self):
        return [m["text"] for m in self.sent]


@pytest.fixture()
def phone(monkeypatch):
    p = Phone()
    p.slept = []
    monkeypatch.setattr(telegram.time, "sleep", p.slept.append)
    return p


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


def row(conn, sid, col="status"):
    return conn.execute(f"SELECT {col} FROM radar.stories WHERE story_id = %s", (sid,)).fetchone()[0]


def full(conn, titles=(WATER, WATER2, WATER3), at=NOW, hosts=(PATRIKA, UJALA, JAGRAN), **kw):
    sid = None
    for h, t in zip(hosts, titles):
        sid = add(conn, h, t, at, sid, **kw)
    return sid


BUS = ("12 dead as bus overturns on Hoshangabad road in Bhopal", "Bus overturns on Hoshangabad road, 12 killed in Bhopal", "Bhopal: Hoshangabad road bus overturns, 12 people dead at the spot")


def test_one_owner_is_not_sent(conn, phone):
    full(conn, ("Power cut in Arera Colony Bhopal today", "Arera Colony homes lose power supply", "No electricity for Arera Colony homes"), hosts=(JAGRAN, NAIDUNIA, JAGRAN))
    go(conn, phone)
    assert phone.sent == []
    full(conn, ("Waterlogging in MP Nagar Bhopal shuts road", "MP Nagar road shut after waterlogging", "Bhopal rain floods MP Nagar road"))
    go(conn, phone, NOW + timedelta(minutes=30))
    assert len(phone.sent) == 1 and "MP Nagar" in phone.texts[0] and SHAPE.match(phone.texts[0])


def test_two_sources_are_sent_marked_and_a_third_verifies_them_in_a_reply(conn, phone):
    sid = full(conn, hosts=(PATRIKA, UJALA))
    go(conn, phone)
    assert len(phone.sent) == 1 and "VERIFIED" not in phone.texts[0] and "✅" not in phone.texts[0]
    assert phone.texts[0].split("\n")[0].endswith("· 2 sources, not verified") and "\n⚠️ 2 sources, not verified\n1. " in phone.texts[0]
    add(conn, JAGRAN, WATER3, NOW + timedelta(hours=1), sid)
    for hours in (2, 3):
        go(conn, phone, NOW + timedelta(hours=hours))
    assert len(phone.sent) == 2 and phone.sent[1]["reply_parameters"]["message_id"] == 101
    assert "\nNOW VERIFIED ✅✅✅ (3 independent sources)\nNEW SOURCE: " in phone.texts[1]


def test_a_low_score_is_not_sent(conn, phone):
    sid = full(conn, ("New bench in Bhopal park", "Bhopal park gets a bench today", "A bench for the park in Bhopal"), topic="civic_governance")
    go(conn, phone)
    assert row(conn, sid) == "READY" and row(conn, sid, "score") < 5 and phone.sent == []


def test_a_story_is_sent_once_and_an_update_is_a_reply_with_only_what_changed(conn, phone):
    sid = full(conn)
    for hours in range(3):
        go(conn, phone, NOW + timedelta(hours=hours))
    assert len(phone.sent) == 1 and row(conn, sid, "message_id") == 101
    add(conn, FPJ, "Kolar water supply cut in Bhopal, 40 tankers on the way", NOW + timedelta(hours=2), sid)
    for hours in range(3, 6):
        go(conn, phone, NOW + timedelta(hours=hours))
    assert len(phone.sent) == 2
    assert phone.sent[1]["reply_parameters"]["message_id"] == 101
    assert phone.texts[1].startswith("🔁 UPDATE · Bhopal\n") and "NEW SOURCE: freepressjournal.in · 1 h ago · https://" in phone.texts[1]
    assert "patrika" not in phone.texts[1] and "WHAT:" not in phone.texts[1]


def test_a_new_toll_that_grouping_keeps_apart_is_a_reply_and_not_a_new_story(conn, phone):
    full(conn, BUS, topic="roads_transport")
    go(conn, phone)
    assert len(phone.sent) == 1
    later = NOW + timedelta(hours=1)
    other = add(conn, FPJ, BUS[0].replace("12", "14"), later, topic="roads_transport")
    go(conn, phone, later)
    assert len(phone.sent) == 2 and phone.sent[1]["reply_parameters"]["message_id"] == 101
    assert 'NEW NUMBER: "14 dead' in phone.texts[1] and "freepressjournal.in only, NOT CONFIRMED" in phone.texts[1]
    for host, title in ((PATRIKA, BUS[1]), (UJALA, BUS[2])):
        add(conn, host, title.replace("12", "14"), later, other, topic="roads_transport")
    go(conn, phone, later + timedelta(hours=1))
    assert not any(t.startswith(("🟢", "🟡")) for t in phone.texts[1:])  # now 3 sources of its own, still the same story


def test_a_sent_story_that_breaks_a_safety_rule_is_called_back_once(conn, phone):
    sid = full(conn)
    go(conn, phone)
    add(conn, FPJ, "Girl raped near Kolar water tank in Bhopal", NOW, sid)
    for hours in (1, 2):
        go(conn, phone, NOW + timedelta(hours=hours))
    assert len(phone.sent) == 2 and "Do not post this" in phone.texts[1] and "Girl" not in phone.texts[1]


def test_breaking_goes_first_and_quiet_hours_hold_all_below_9(conn, phone, monkeypatch):
    night = datetime(2026, 12, 10, 18, 30, tzinfo=timezone.utc)  # midnight in India
    full(conn, at=night - timedelta(hours=1))
    full(conn, BUS, at=night - timedelta(hours=1), topic="health")
    r = go(conn, phone, night)
    assert len(phone.sent) == 1 and "overturns" in phone.texts[0] and int(phone.texts[0].split("· ")[1].split("/")[0]) >= 9
    assert r.count["held for quiet hours"] == 1
    go(conn, phone, datetime(2026, 12, 11, 0, 20, tzinfo=timezone.utc))  # 5:50 am
    assert len(phone.sent) == 1
    go(conn, phone, datetime(2026, 12, 11, 0, 31, tzinfo=timezone.utc))  # 6:01 am
    assert len(phone.sent) == 2 and "Kolar" in phone.texts[1]


def test_blocked_story_is_logged_and_never_shown(conn, phone):
    sid = full(conn, ("Girl raped in Kolar Bhopal", "Kolar rape case: police search on", "Bhopal police probe Kolar rape"))
    go(conn, phone)
    assert row(conn, sid) == "BLOCKED" and row(conn, sid, "result")["blocks"] and phone.sent == []


def test_both_ways_of_typing_a_hindi_letter_are_read(conn, phone):
    """Real headlines hold both: one letter (U+095C) and two (U+0921 U+093C)."""
    sid = full(conn, ("भोपाल में लड\u093cकी से छेड\u093cछाड\u093c", "भोपाल में लड\u093cकी से छे\u095cछा\u095c का मामला आया", "छे\u095cछा\u095c की शिकायत भोपाल थाने पहुंची"), language="hi")
    go(conn, phone)
    assert row(conn, sid) == "BLOCKED"


# --- Telegram ----------------------------------------------------------------------------------------------------------------

def test_a_failed_send_is_retried_3_times_then_at_the_next_run(conn, phone):
    sid = full(conn)
    phone.codes = [500, 502, httpx.ConnectError("x"), 500]
    r = go(conn, phone)
    assert len(phone.requests) == 4 and phone.slept == [1, 3, 9] and row(conn, sid, "sent_as") is None
    assert r.failed == ["Telegram: HTTP 500, tried 4 times"]
    go(conn, phone, NOW + timedelta(hours=1))
    assert len(phone.sent) == 1


def test_a_failed_update_is_tried_again(conn, phone):
    sid = full(conn)
    go(conn, phone)
    add(conn, FPJ, "Kolar water supply cut in Bhopal, 40 tankers on the way", NOW, sid)
    phone.codes = [500] * 4
    go(conn, phone, NOW + timedelta(hours=1))
    assert len(phone.sent) == 1
    go(conn, phone, NOW + timedelta(hours=2))
    assert len(phone.sent) == 2 and "NEW SOURCE" in phone.texts[1]


def test_no_answer_after_sending_is_not_sent_again(conn, phone):
    """Telegram may have delivered it. Never twice comes first."""
    full(conn)
    phone.codes = [httpx.ReadTimeout("x")]
    assert go(conn, phone).failed == ["Telegram: no answer, so it was not sent again"]
    go(conn, phone, NOW + timedelta(hours=1))
    assert len(phone.requests) == 1


def test_a_run_that_dies_while_sending_does_not_send_twice(conn, phone):
    full(conn)
    phone.codes = [KeyboardInterrupt()]
    phone.answer = lambda req: (_ for _ in ()).throw(KeyboardInterrupt())
    phone.telegram = telegram.Telegram("TOKEN", "42", httpx.Client(transport=httpx.MockTransport(phone.answer)))
    with pytest.raises(KeyboardInterrupt):
        go(conn, phone)
    conn.rollback()
    fresh = Phone()
    go(conn, fresh, NOW + timedelta(hours=1))
    assert fresh.sent == []


# --- nothing public ------------------------------------------------------------------------------------------------------------

def test_the_public_log_never_shows_a_story(conn, phone, monkeypatch, capsys):
    """The repository's Actions logs are public. Success, a service failure and a crash must all print counts only."""
    now = datetime.now(timezone.utc)
    real = httpx.Client
    sid = full(conn, BUS, at=now - timedelta(hours=1), topic="health")
    monkeypatch.setenv("DATABASE_URL", conn.info.dsn + " password=" + conn.info.password)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "SECRETTOKEN")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "42")
    monkeypatch.setattr(radar_run.httpx, "Client", lambda **kw: phone.client)
    monkeypatch.setattr(radar_run, "HttpFetcher", lambda: Web({}))
    monkeypatch.setattr("sys.argv", ["livable-radar"])
    monkeypatch.setattr(photo, "find", lambda *a: None)
    tree = lambda: subprocess.run(["git", "status", "--porcelain", "--ignored"], cwd=ROOT, capture_output=True, text=True).stdout  # noqa: E731
    files, client = tree(), lambda: real(transport=httpx.MockTransport(phone.answer))
    phone.codes = [500] * 4
    assert radar_run.main() == 1
    phone.client = client()
    assert radar_run.main() == 0 and len(phone.sent) == 1
    monkeypatch.setattr(Radar, "run", lambda self: (_ for _ in ()).throw(ValueError(WATER)))
    phone.client = client()
    assert radar_run.main() == 1
    out = "".join(capsys.readouterr())
    assert "1 stories sent" in out and "Telegram: HTTP 500" in out
    for secret in ("Hoshangabad", "Water", "patrika", "SECRETTOKEN", "https://", "secret detail", f"story {sid}"):
        assert secret not in out
    assert tree() == files  # no file written anywhere in the repository


def test_the_sample_needs_no_database(phone, monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "T")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "42")
    monkeypatch.setattr(radar_run.httpx, "Client", lambda **kw: phone.client)
    monkeypatch.setattr("sys.argv", ["livable-radar", "--sample"])
    assert radar_run.main() == 0 and len(phone.sent) == 1 and SHAPE.match(phone.texts[0])
    assert capsys.readouterr().out == "radar: sample sent\n"


def test_it_writes_only_to_telegram(conn, phone):
    full(conn)
    go(conn, phone, web=phone.client)
    assert {httpx.URL(u).host for m, u in phone.requests if m != "GET"} == {"api.telegram.org"}
    code = "".join(f.read_text(encoding="utf-8").lower() for f in (ROOT / "backend/livable/radar").glob("*.*")) + (ROOT / ".github/workflows/collect.yml").read_text().lower()
    for gone in ("notion", "bufferapp", "api.buffer.com", "buffer_api_key", "instagram", "reply_markup", "getupdates", "webhook"):
        assert gone not in code


def test_the_public_key_cannot_reach_the_radar(conn):
    conn.execute("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF; END $$")
    conn.commit()
    for table in ("stories", "readings"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege), conn.transaction():
            conn.execute("SET LOCAL ROLE anon")
            conn.execute(f"SELECT * FROM radar.{table}")
        assert conn.execute("SELECT relrowsecurity FROM pg_class WHERE oid = %s::regclass", (f"radar.{table}",)).fetchone()[0]


def test_the_workflow_steps_can_only_reach_private_places():
    text = (ROOT / ".github/workflows/collect.yml").read_text()
    step = text.split("- name: Private story radar")[1].split("      - name:")[0]
    sample = (ROOT / ".github/workflows/radar-sample.yml").read_text()
    assert "uv run livable-radar" in step and "uv run livable-radar --sample" in sample
    for part in (step, sample):
        assert not re.search(r"GH_TOKEN|github\.token|GITHUB_STEP_SUMMARY|GITHUB_OUTPUT|upload-artifact|gh |tee|DATABASE_URL", part)
    assert set(re.findall(r"secrets\.(\w+)", step + sample)) == {"TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"}
    assert "schedule" not in sample and "set -x" not in text + sample and "ACTIONS_STEP_DEBUG" not in text


def test_no_public_page_or_function_mentions_the_radar():
    for f in (ROOT / "frontend").rglob("*"):
        if f.suffix in (".js", ".html", ".xml", ".json", ".txt"):
            assert "livable.radar" not in f.read_text(encoding="utf-8", errors="ignore").lower()
    for f in (ROOT / "db/migrations").glob("*.sql"):
        if "radar" in f.name:
            assert "GRANT" not in f.read_text()
        else:
            assert "radar." not in f.read_text()
