"""A case page (ladder.js, case.js, track.js): what each step says, who may act, when each reminder falls due, and that nothing claims more than happened."""
import json
import re
import subprocess
from urllib.parse import unquote

from test_report_form import SITE

T = {"code": "LIV-BPL-7K4M9Q", "city": "bhopal", "need": "garbage", "area": "kolar", "pin": "462042", "ward": 80, "zone": 18, "status": "registered", "made_on": "2026-12-21", "days": 5, "metoo": 0,
     "sent_on": None, "official_to": None, "official_on": None, "official_no": None, "after_on": None, "mine": False, "steps": [], "events": [{"on": "2026-12-21", "kind": "registered", "note": {}}]}
SENT = {"status": "sent", "sent_on": "2026-12-22", "events": T["events"] + [{"on": "2026-12-22", "kind": "sent", "note": {"dept": "bmc", "to": "support@bmconline.gov.in", "by": "email"}}]}
CM = SENT | {"status": "escalated", "official_to": "cm", "official_no": "…678"}
LOAD = "globalThis.window=globalThis;globalThis.location={search:'',pathname:'',hostname:''};for(const f of ['config','nearme-services','nearme-needs','channels','zones','civic','ladder','case'])require('./'+f+'.js');const X=LIVABLE_CIVIC,C=LIVABLE_CASE,G=LIVABLE_LADDER;"


def js(body, arg=None):
    p = subprocess.run(["node", "-e", f"{LOAD}const A={json.dumps(arg)};console.log(JSON.stringify((()=>{{{body}}})()))"], capture_output=True, text=True, encoding="utf-8", cwd=SITE)
    assert not p.returncode, p.stderr
    return json.loads(p.stdout)


def page(hi=False, today="2026-12-26", mine=None, **change):
    """mine=True: the phone that reported it."""
    t = T | ({"mine": True} if mine else {}) | change
    return js("X.hi=A.hi;return C.html(A.t,{today:A.today,mine:A.t.mine?{what:'Three bins, nobody came',area:'near the temple'}:null})", {"t": t, "hi": hi, "today": today})


def text(html):
    return re.sub(r"\s+", " ", re.sub(r"<textarea.*?</textarea>|<[^>]+>", " ", html, flags=re.S))


def letters(html):
    return [m.replace("&amp;", "&") for m in re.findall(r"<textarea[^>]*>(.*?)</textarea>", html, re.S)]


# ---------- the ladder
def test_each_step_falls_due_on_its_day_and_moves_on_once_somebody_sent_it():
    step = lambda today, steps=(), **c: js("const s=G.next(A.t,A.today);return s&&[s.day,s.due,s.state]", {"t": T | c | {"steps": [{"step": d, "n": 1, "on": "2026-12-21"} for d in steps]}, "today": today})  # noqa: E731
    assert step("2026-12-21") == [0, "2026-12-21", "now"] and step("2026-12-23") == [0, "2026-12-21", "now"]
    assert step("2026-12-21", [0]) == [3, "2026-12-24", "todo"]
    for today, day in (("2026-12-24", 3), ("2026-12-28", 7), ("2027-01-05", 15), ("2027-01-11", 21), ("2027-01-20", 30)):
        assert step(today) == [day, today, "now"], day
        before = js("return G.add(A,-1)", today)
        assert step(before)[0] < day, day  # not a day early
    assert step("2027-01-11", official_to="cm", official_on="2027-01-02") == [30, "2027-01-20", "todo"]  # 181 already has it
    assert step("2027-01-20", [30]) is None and step("2027-01-11", status="fixed") is None


def test_the_plan_says_what_was_sent_and_what_was_missed():
    plan = js("return G.plan(A,'2027-01-05').map(s=>[s.day,s.state,s.n])", T | {"steps": [{"step": 3, "n": 2, "on": "2026-12-24"}]})
    assert plan == [[0, "open", 0], [3, "done", 2], [7, "open", 0], [15, "now", 0], [21, "todo", 0], [30, "todo", 0]]
    assert "2 people say they sent it, first on 24 Dec 2026" in text(page(steps=[{"step": 3, "n": 2, "on": "2026-12-24"}]))


def test_every_message_has_the_facts_in_both_languages_and_claims_no_filing():
    f = {"need": "Garbage", "place": "Kolar, 462042", "ward": 80, "on": "21 Dec 2026", "days": 15, "what": "", "no": "", "office": "BMC", "url": "https://livable.today/track/LIV-BPL-7K4M9Q"}
    for day in (0, 3, 7, 15, 21, 30):
        en, hi = js("return ['en','hi'].map(l=>G.message(A.day,l,A.f))", {"day": day, "f": f})
        for m in (en, hi):
            assert all(x in m for x in ("Garbage", "Kolar, 462042", "21 Dec 2026", f["url"])), day
            assert not re.search(r"LIVABLE has (filed|registered|submitted|complained)|LIVABLE ने .*(दर्ज किया|शिकायत की)", m), day
        assert "Official complaint number: not received yet" in en and "सरकारी शिकायत नंबर: अभी नहीं मिला" in hi
        assert "Official complaint number: 123" in js("return G.message(A.day,'en',A.f)", {"day": day, "f": f | {"no": "123"}})
    assert "Ward 80" in js("return G.message(7,'en',A)", f) and "1 day" in js("return G.message(3,'en',A)", f | {"days": 1})


def test_the_reminder_file_holds_the_steps_still_to_come():
    ics = js("return G.ics(A,'2026-12-26','Garbage, 462042','https://x')", T)
    assert re.findall(r"DTSTART;VALUE=DATE:(\d+)", ics) == ["20261228", "20270105", "20270111", "20270120"] and ics.startswith("BEGIN:VCALENDAR\r\n") and "Garbage\\, 462042" in ics


# ---------- the page
def test_it_never_says_the_government_has_it_without_an_official_number():
    new, sent = text(page()), text(page(**SENT))
    assert "Registered with LIVABLE, not the government" in new and "Official no. none yet" in new and "LIVABLE has not filed this with the government" in new
    assert "Emailed to BMC Sanitation, support@bmconline.gov.in" in sent and "none yet" in sent
    assert "Escalated to CM Helpline 181" in text(page(**CM, official_on="2026-12-23")) and "Escalated to" not in new + sent and "Complaint registered" not in new + sent


def test_the_six_states():
    said = lambda **c: js("X.hi=false;return X.plain?C.status(A).replace(/&amp;/g,'&'):0", T | c)  # noqa: E731
    assert [said(), said(status="sent", sent_on="2026-12-22"), said(status="escalated", official_to="dept", official_on="2026-12-23"), said(steps=[{"step": 7, "n": 1, "on": "2026-12-28"}]), said(status="closed", closed_on="2026-12-25"),
            said(status="escalated", official_to="cm", official_on="2026-12-23"), said(status="fixed", fixed_on="2026-12-26"), said(reopened_on="2026-12-26")] == [
        "Reported", "Emailed to the department", "Complaint registered", "Reported", "Work claimed done, not verified", "Escalated to CM Helpline 181", "Verified fixed", "Reopened"]  # a resident's "I sent it" alone changes nothing


def test_the_official_clock_needs_an_official_number_and_names_its_source():
    ours, theirs, late = text(page(**SENT)), page(**CM, official_on="2026-12-23"), text(page(**CM, official_on="2026-12-16"))
    assert "LIVABLE’s suggestion, not an official rule" in ours and "The official limit is" not in ours
    assert "The official limit is 7 days, until 30 Dec 2026" in text(theirs) and "cmhelpline.mp.gov.in" in theirs
    assert "Past the official limit" in late
    assert any("ending 678" in m for m in letters(page(**CM, official_on="2026-12-16", today="2027-01-20")))  # another phone sees only the last digits


def test_an_rti_draft_comes_on_day_30_only():
    assert "RTI draft" not in page(today="2027-01-19") and page(today="2027-01-20").count("RTI draft") >= 2


def test_only_the_phone_that_sent_it_can_act():
    other, mine = page(), page(mine=True)
    assert "data-act" not in other and "tkAfter" not in other and "tkNum" not in other and "I face this too" in other and "Verify fixed" in other
    assert all(f'data-act="{a}"' in mine for a in ("still_open", "dept_closed", "show")) and mine.count('type="file"') == 2 and "tkMe" not in mine and "tkNum" in mine
    # what the reporter typed is in the reporter's own message only
    assert "Three bins" in letters(mine)[0] and "Three bins" not in other
    waiting = text(page(mine=True, after_on="2026-12-25"))
    assert "LIVABLE is checking" in waiting and "Verified fixed 2" not in waiting


def test_fixed_offers_no_more_steps_and_can_be_reopened():
    done = page(status="fixed", fixed_on="2026-12-26", events=T["events"] + [{"on": "2026-12-26", "kind": "fixed", "note": {}}])
    assert "Verified fixed" in done and "Fixed in 5 days" in done and "tkMe" not in done and "RTI" not in done and "tkNext" not in done and "tkReopen" in done
    assert "tkReopen" not in page(status="fixed", fixed_on="2026-12-26", today="2027-03-01")


def test_every_line_of_the_timeline_says_who_says_so():
    ev = [{"on": "2026-12-21", "kind": "registered", "note": {}}, {"on": "2026-12-23", "kind": "dept_closed", "note": {}}, {"on": "2026-12-24", "kind": "dept_closed", "note": {"by": "resident"}}, {"on": "2026-12-25", "kind": "fixed", "note": {"by": "two"}}, {"on": "2026-12-26", "kind": "reopened", "note": {}}]
    log = text(page(events=ev, status="registered", reopened_on="2026-12-26").split('id="tkLog"')[1].split("</section>")[0])
    for line in ("Resident Reported on LIVABLE", "Department Says the work is done. Not verified", "Resident Says BMC Sanitation marked it done", "Two residents Verified fixed", "Resident Reopened", "Only “Verified fixed” has been checked"):
        assert line in log, line
    assert log.index("Reopened") < log.index("Reported on LIVABLE")  # newest first


def test_a_photo_shows_only_when_the_database_names_a_public_copy():
    assert "/public/cases/" not in page() and "/public/cases/a1.jpg" in page(before_pic="a1", status="fixed", fixed_on="2026-12-26")
    source = (SITE / "case.js").read_text(encoding="utf-8")
    assert "/complaints/" not in source and "authenticated" not in source  # never the private bucket


def test_every_word_is_hindi_in_hindi():
    for change in ({}, SENT, CM | {"official_on": "2026-12-16", "mine": True}, {"status": "fixed", "fixed_on": "2026-12-26"}, {"need": "power", "ward": None, "zone": None}, {"today": "2027-01-05"}):
        html = re.sub(r'<a [^>]*href="https?://(?!wa\.me)[^>]*>.*?</a>|<summary[^>]*lang="en">.*?</summary>', " ", page(hi=True, **change), flags=re.S)  # official pages keep their printed names
        words = set(re.findall(r"[A-Za-z]{2,}", re.sub(r"\S+@\S+|LIV-\S+", " ", text(html)))) - set("LIVABLE BMC MPCZ RTI English WhatsApp Kolar Google Calendar MLA MP".split())
        assert not words, words


def test_messages_carry_nothing_and_are_off_without_a_key():
    assert "tkPush" not in page() and "pushKey:''" in (SITE / "config.js").read_text()
    push = re.search(r"addEventListener\('push'.*", (SITE / "sw.js").read_text())[0]
    assert "e.data" not in push


def test_the_plain_file_still_answers_if_functions_are_off():
    assert "/track/* /track 200" in (SITE / "_redirects").read_text()
    html = (SITE / "track.html").read_text(encoding="utf-8")
    assert not re.search(r'(?:href|src)="(?!/|\?|https?:|#|tel:|data:|mailto:)', html)  # /track/<code> would turn a relative address into /track/styles.css


def test_my_reports_is_offered_everywhere():
    assert "livable-mine" in (SITE / "pill.js").read_text(encoding="utf-8")  # that every page carries it: test_static_pages.py


def test_neighbours_join_in_one_tap_and_the_goal_is_said_to_be_ours():
    out = page(metoo=2)
    assert 'id="tkMe"' in out and 'max="5" value="2"' in out and "2 of 5 neighbours. 5 is LIVABLE’s goal, not an official rule." in text(out)
    shared = unquote(re.search(r'id="tkWa" href="https://wa\.me/\?text=([^"]+)"', out)[1])
    assert "2 neighbours have joined." in shared and "https://livable.today/track/LIV-BPL-7K4M9Q" in shared and "I face this too" in shared
    assert "cv-prog" not in page(metoo=7) and "tkMe" not in page(status="fixed", fixed_on="2026-12-25")


def test_the_preview_of_a_link_says_what_the_page_says():
    head = lambda **c: js("return C.head(A)", T | c)  # noqa: E731
    assert head()["title"] == "Garbage piled up, Kolar · 462042 · Ward 80: open for 5 days · LIVABLE" and "LIVABLE is not the government." in head()["desc"] and "0 neighbours joined" in head()["desc"]
    assert "verified fixed in 5 days" in head(status="fixed", fixed_on="2026-12-26")["title"]


def test_the_story_picture_breaks_lines_inside_its_width():
    code = "require('./share-card.js');const w=t=>[...t].length;console.log(JSON.stringify([wrapWords(w,'Garbage not collected, Kolar',12),wrapWords(w,'कचरा नहीं उठा',8),wrapWords(w,'abcdefghij kl',4),wrapWords(w,'',9)]))"
    p = subprocess.run(["node", "-e", code], capture_output=True, text=True, encoding="utf-8", cwd=SITE)
    assert not p.returncode, p.stderr
    assert json.loads(p.stdout) == [["Garbage not", "collected,", "Kolar"], ["कचरा", "नहीं उठा"], ["abcd", "efgh", "ij", "kl"], []]
    track = (SITE / "track.js").read_text(encoding="utf-8")
    card = track[track.index("const card=()"):track.index("function one()")]
    assert "what" not in card and "mineOf" not in card and "pic" not in card.lower().replace("picture", "") and "fetch(" not in (SITE / "share-card.js").read_text(encoding="utf-8")  # public words only, made on the phone


def test_the_first_step_names_who_to_call():
    one = page()
    assert 'href="tel:9424499918"' in one and "Likely Zone 18" in text(one) and 'href="tel:9424499818"' in one and re.search(r"checked \d{1,2} [A-Z][a-z]{2} \d{4}", text(one))  # the zonal officer, and for garbage the sanitation in-charge
    pin = page(ward=None, zone=None, pin="462016")
    assert "crosses 3 zones" in pin and "Likely Zone" not in pin
    many = page(ward=None, zone=None, pin="462001", need="roads")
    assert "Show the 12 zone offices" in many and "Sanitation" not in text(many)
    assert 'href="tel:155304"' in page(ward=None, zone=None, pin="462999") and 'href="tel:1912"' in page(need="power")
    assert "9424499918" not in page(status="fixed", fixed_on="2026-12-26")


def test_power_is_never_sent_to_the_corporation():
    for today in ("2026-12-21", "2026-12-24", "2026-12-28", "2027-01-05"):
        out = page(need="power", today=today)
        assert "bmconline" not in out and "155304" not in out and "MPCZ" in out, today
