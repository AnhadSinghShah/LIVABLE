"""The tracking page (track.js): what each step says, who may act, and that nothing claims more than happened."""
import json
import re
import subprocess

from test_report_form import SITE

T = {"code": "LIV-BPL-7K4M9Q", "city": "bhopal", "need": "garbage", "area": "kolar", "pin": "462042", "ward": 80, "zone": 18, "status": "registered", "made_on": "2026-12-21", "days": 5, "metoo": 0,
     "sent_on": None, "official_to": None, "official_on": None, "official_no": None, "after_on": None, "mine": False, "events": [{"on": "2026-12-21", "kind": "registered", "note": {}}]}
SENT = {"status": "sent", "sent_on": "2026-12-22", "events": T["events"] + [{"on": "2026-12-22", "kind": "sent", "note": {"dept": "bmc", "to": "support@bmconline.gov.in", "by": "email"}}]}
CM = SENT | {"status": "escalated", "official_to": "cm", "official_no": "…678"}
PAGE = """const E={};globalThis.document={querySelectorAll:()=>[],documentElement:{classList:{add(){}}},getElementById:i=>E[i]||(E[i]={innerHTML:'',textContent:'',addEventListener(){},classList:{toggle(){}},scrollIntoView(){}})};
globalThis.fetch=async()=>({ok:true,text:async()=>JSON.stringify(T)});globalThis.scrollTo=()=>{};for(const f of ['config','nearme-services','nearme-needs','channels','zones','photo','civic'])require('./'+f+'.js');"""


def page(hi=False, mailed=False, **change):
    """mailed: as if BMC Sanitation had a confirmed address."""
    give = "LIVABLE_CHANNELS.bhopal.departments.bmc_sanitation.email={status:'official',to:'x@example.gov.in',source:'bmc_home'};" if mailed else ""
    code = (PAGE + give + "require('./track.js');setTimeout(()=>console.log(JSON.stringify([E.tkT.textContent,E.tk.innerHTML])),30)")
    head = (f"globalThis.window=globalThis;const store={{{'\"livable-lang\":\"hi\"' if hi else ''}}},T={json.dumps(T | change)};globalThis.localStorage={{getItem:k=>store[k]||null,setItem(){{}},removeItem(){{}}}};"
            "globalThis.location={search:'',pathname:'/track/LIV-BPL-7K4M9Q',hostname:'x'};const D=Date;D.now=()=>D.parse('2026-12-26T06:00:00Z');Object.defineProperty(globalThis,'navigator',{value:{userAgent:''}});")
    p = subprocess.run(["node", "-e", head + code], capture_output=True, text=True, encoding="utf-8", cwd=SITE)
    assert not p.returncode, p.stderr
    title, html = json.loads(p.stdout)
    return title + " " + html


def text(html):
    return re.sub(r"\s+", " ", re.sub(r"<textarea.*?</textarea>|<[^>]+>", " ", html, flags=re.S))


def test_it_never_says_the_government_has_it_without_an_official_number():
    new, sent = text(page(mailed=True)), text(page(**SENT))
    assert "Registered with LIVABLE" in new and "Sent to BMC" not in new and "6:30 pm list" in new
    assert "Sent to BMC Sanitation , done 22 Dec 2026, by email to support@bmconline.gov.in" in sent and "Official number" not in sent
    assert "Official number from CM Helpline" in text(page(**CM, official_on="2026-12-23"))


def test_no_official_channel_means_nothing_sent_and_the_helpline_shown():
    ddn = page(city="dehradun", need="water", pin="248001", ward=None, zone=None)
    assert "no confirmed email for Jal Sansthan" in ddn and 'href="tel:1905"' in ddn and "Text to read out or paste" in ddn and "Sent to" not in ddn
    assert "seurban" not in ddn  # the "likely" address is not offered either


def test_the_official_clock_needs_an_official_number_and_names_its_source():
    ours, theirs, late = text(page(**SENT)), text(page(**CM, official_on="2026-12-23")), page(**CM, official_on="2026-12-16")
    assert "LIVABLE’s suggestion, not an official rule" in ours and "The official limit is" not in ours
    assert "The official limit is 7 days, until 30 Dec 2026" in theirs and "cmhelpline.mp.gov.in" in page(**CM, official_on="2026-12-23")
    assert "Past the official limit" in late and "RTI draft" in late and "RTI draft" not in page(**CM, official_on="2026-12-23")
    assert "RTI draft" not in page(**SENT) and "RTI draft" in page(**SENT | {"days": 16})
    assert "Complaint number: [NUMBER YOU WERE GIVEN]" in late  # another phone sees only the last digits, so they are not put in a letter


def test_silence_is_said_from_the_record_only():
    assert "tkSilent" not in page(days=3, made_on="2026-12-23") and "tkSilent" not in page(status="fixed", fixed_on="2026-12-26")
    unsent = text(page())
    assert "We are sorry it is not fixed" in unsent and "no confirmed email for BMC Sanitation" in unsent
    assert "LIVABLE sent this" not in unsent and "No reply" not in unsent  # nobody was asked, so nobody is said to be silent
    ours, theirs = text(page(**SENT)), text(page(**CM, official_on="2026-12-16"))
    assert "LIVABLE sent this to BMC Sanitation on 22 Dec 2026. No reply has been recorded here." in ours and "in BMC Sanitation’s hands" in ours
    assert "CM Helpline has had this since 16 Dec 2026" in theirs
    assert "tkSilent" not in page(**SENT | {"closed_on": "2026-12-25"})  # the department did answer


def test_only_the_phone_that_sent_it_can_act():
    assert "data-act" not in page() and "tkAfter" not in page() and "Still open (me too)" in page() and "tkNum" not in page()
    mine = page(mine=True)
    assert 'data-act="still_open"' in mine and 'data-act="dept_closed"' in mine and 'type="file"' in mine and "me too)" not in mine
    waiting = text(page(mine=True, after_on="2026-12-25"))
    assert "LIVABLE is checking it" in waiting and "Fixed" not in waiting.replace("“Fixed”", "")


def test_fixed_says_who_confirmed_it_and_offers_no_more_steps():
    done = page(status="fixed", fixed_on="2026-12-26", events=T["events"] + [{"on": "2026-12-26", "kind": "fixed", "note": {}}])
    assert "sent a photo, and LIVABLE checked it" in done and "tkMe" not in done and "RTI" not in done


def test_every_word_is_hindi_in_hindi():
    for change in ({}, SENT, CM | {"official_on": "2026-12-16", "mine": True}, {"city": "dehradun", "need": "power", "ward": None, "zone": None}):
        html = re.sub(r'<a [^>]*href="https?://(?!wa\.me)[^>]*>.*?</a>', " ", page(hi=True, **change), flags=re.S)  # official pages keep their printed names
        words = set(re.findall(r"[A-Za-z]{2,}", re.sub(r"\S+@\S+|LIV-\S+", " ", text(html)))) - set("LIVABLE BMC MPCZ UPCL RTI English WhatsApp Kolar Fix It".split())
        assert not words, words


def test_messages_carry_nothing_and_are_off_without_a_key():
    assert "tkPush" not in page() and "pushKey:''" in (SITE / "config.js").read_text()
    push = re.search(r"addEventListener\('push'.*", (SITE / "sw.js").read_text())[0]
    assert "e.data" not in push


def test_one_page_answers_for_every_code():
    assert "/track/* /track 200" in (SITE / "_redirects").read_text()
    html = (SITE / "track.html").read_text(encoding="utf-8")
    assert not re.search(r'(?:href|src)="(?!/|https?:|#|tel:|data:)', html)  # /track/<code> would turn a relative address into /track/styles.css


def test_my_complaints_is_offered_everywhere():
    assert "livable-mine" in (SITE / "pill.js").read_text(encoding="utf-8") and "b/home-later." in (SITE / "index.html").read_text(encoding="utf-8")


def test_neighbours_are_asked_in_one_tap_and_the_goal_is_said_to_be_ours():
    out = page(metoo=2)
    assert "Get 5 neighbours to say “me too”" in out and 'max="5" value="2"' in out and "2 of 5 so far" in out and "not an official rule" in out
    from urllib.parse import unquote
    text = unquote(re.search(r'id="tkFive".*?wa\.me/\?text=([^"]+)"', out, re.S)[1])
    assert "2 people have said “me too”." in text and text.endswith("https://livable.today/track/LIV-BPL-7K4M9Q") and "neighbours have signed" not in text
    assert "7 people said “me too”" in page(metoo=7) and "cv-prog" not in page(metoo=7)
    assert "tkFive" not in page(status="fixed", fixed_on="2026-12-25", events=T["events"] + [{"on": "2026-12-25", "kind": "fixed", "note": {"by": "two"}}])


def test_the_story_picture_breaks_lines_inside_its_width():
    code = "require('./share-card.js');const w=t=>[...t].length;console.log(JSON.stringify([wrapWords(w,'Garbage not collected, Kolar',12),wrapWords(w,'कचरा नहीं उठा',8),wrapWords(w,'abcdefghij kl',4),wrapWords(w,'',9)]))"
    p = subprocess.run(["node", "-e", code], capture_output=True, text=True, encoding="utf-8", cwd=SITE)
    assert not p.returncode, p.stderr
    assert json.loads(p.stdout) == [["Garbage not", "collected,", "Kolar"], ["कचरा", "नहीं उठा"], ["abcd", "efgh", "ij", "kl"], []]
    js = (SITE / "share-card.js").read_text(encoding="utf-8")
    track = (SITE / "track.js").read_text(encoding="utf-8")
    card = track[track.index("const card=()"):track.index("const metooKey")]
    assert "m.what" not in card and "mineOf" not in card and "photo" not in card and "fetch(" not in js  # public words only, made on the phone


def test_a_complaint_livable_cannot_email_names_who_to_call():
    one = page()
    assert one.count('href="tel:9424499918"') == 1 and "Likely Zone 18, so ask first" in one and 'href="tel:9424499818"' in one and re.search(r"checked \d{1,2} [A-Z][a-z]{2} \d{4}", text(one))  # the date moves daily (check_records.py); the zonal officer, and for garbage the sanitation in-charge
    pin = page(ward=None, zone=None, pin="462016")
    assert "crosses 3 zones" in pin and all(f"/bhopal/zone-{z}" in pin for z in (6, 8, 10)) and "Likely Zone" not in pin
    many = page(ward=None, zone=None, pin="462001", need="roads")
    assert "Show the 12 zone offices" in many and "Sanitation" not in text(many)
    assert 'href="tel:155304"' in page(ward=None, zone=None, pin="462999") and 'href="tel:1912"' in page(need="power")
    assert "9424499918" not in page(**SENT) and "9424499918" not in page(status="fixed", fixed_on="2026-12-26")
