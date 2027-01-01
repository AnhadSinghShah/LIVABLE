"""Late data is noticed, dates move only when an official page agrees, and failed reads are tried again. No network."""
import datetime
import json
import re
import subprocess
import sys
from pathlib import Path

import httpx
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend/scripts"))
import check_freshness  # noqa: E402
import check_records as cr  # noqa: E402

from livable.fetch import MAX_429_RETRIES, HttpFetcher, Response  # noqa: E402

DAY = "2099-01-02"  # later than any date the daily check will write
REPS = cr.REPS.read_text(encoding="utf-8")


class Pages:
    """A fetcher that answers from a function."""
    def __init__(self, answer):
        self.answer = answer

    def get(self, url, headers=None):
        if url.endswith("/robots.txt"):
            return Response(url, 404, b"", None)
        got = self.answer(url)
        return Response(url, got if isinstance(got, int) else 200, got.encode() if isinstance(got, str) else b"", None)


def read(answer):
    return cr.Read(Pages(answer))


@pytest.mark.parametrize("bad", [503, "slow"])
def test_a_server_error_or_timeout_is_tried_again(bad):
    calls = []

    def handler(req):
        calls.append(req)
        if len(calls) <= MAX_429_RETRIES:
            if bad == "slow":
                raise httpx.ConnectTimeout("handshake timed out")
            return httpx.Response(bad)
        return httpx.Response(200, content=b"ok")

    assert HttpFetcher(transport=httpx.MockTransport(handler), sleep=lambda s: None).get("https://example.test/f").status == 200


def test_the_job_fails_only_when_a_source_has_been_silent_for_a_day(conn, capsys):
    from livable.ingest import report_failure

    sid = conn.execute("SELECT id FROM sources WHERE slug = 'fpj-news-sitemap'").fetchone()[0]
    conn.execute("INSERT INTO fetch_runs (source_id, started_at, finished_at) VALUES (%s, now() - interval '5 hours', now() - interval '5 hours')", (sid,))
    conn.execute("INSERT INTO fetch_runs (source_id, started_at, finished_at, error) SELECT %s, now(), now(), 'x' FROM generate_series(1, 4)", (sid,))
    assert report_failure(conn, "fpj-news-sitemap", "x", False) == 0
    conn.execute("UPDATE fetch_runs SET finished_at = finished_at - interval '20 hours' WHERE error IS NULL")
    assert report_failure(conn, "fpj-news-sitemap", "x", False) == 1
    assert "last clean read 25 h ago  ALERT" in capsys.readouterr().out


def test_late_data_is_listed(conn, capsys):
    now = datetime.datetime.now(datetime.timezone.utc)
    sid = conn.execute("SELECT id FROM sources WHERE slug = 'fpj-news-sitemap'").fetchone()[0]
    conn.execute("UPDATE sources SET active = (id = %s)", (sid,))
    conn.execute("INSERT INTO fetch_runs (source_id, started_at, finished_at) VALUES (%s, now(), now())", (sid,))
    old = check_freshness.late(check_freshness.rows(conn, now), now)
    assert [x.split(",")[0] for x in old] == ["Bhopal PM2.5", "Bhopal news", "Dehradun news"]  # nothing collected yet; the source itself is fine
    parts = check_freshness.saved()
    assert len(parts) == 7 + int("doon" in json.loads((ROOT / "backend/scripts/snapshot.json").read_text()))
    assert all(last is None or last.tzinfo for _, last, _ in parts)


@pytest.mark.parametrize("page,number,there", [
    ("Dial 1912 for complaints", "1912", True), ("Call 119123", "1912", False), ("Tel: (0755) 270 1222", "+91-755-2701222", True),
    ("+91 94244 99901", "9424499901", True), ("0755-2982608", "0755-2982607", False),
])
def test_a_number_is_found_however_it_is_spaced(page, number, there):
    assert cr.prints(page, number) is there


def bmc(url):
    names = cr.site.councillors()[0]
    if "Component-preload" in url:
        return "Malti Rai ... Kishan Suryavanshi"
    if "%2701%27" in url:
        rows = [{"NameHi": "श्री रामप्रकाश अहिरवार (आई.ए.एस.)", "Designation": "आयुक्त", "ZoneWardNo": ""}]
    else:
        rows = [{"NameHi": f"श्री {hi}", "Designation": "पार्षद", "ZoneWardNo": f"WARD {n:02}"} for n, (_, hi) in enumerate(names, 1)]
    return json.dumps({"d": {"results": rows}})


def test_the_councillors_date_moves_only_when_all_85_agree():
    text, told = cr.corporation(REPS, read(bmc), DAY)
    assert told == [] and text.count(DAY) == 1 and re.search(rf"local:\{{body:'Bhopal Municipal.*?checked:'{DAY}'", text)
    first = cr.site.councillors()[0][0][1]
    text, told = cr.corporation(REPS, read(lambda u: bmc(u).replace(json.dumps(f"श्री {first}"), json.dumps("श्री नया पार्षद"))), DAY)
    assert text == REPS and len(told) == 1 and told[0].startswith("Ward 1 councillor") and "नया पार्षद" in told[0]


def sansad(url, less=0):
    mps = re.findall(r"\{id:(\d+),name:'([^']+)',seat:'([^']+)',state:'([^']+)',party:'([^']+)',.*?recordUpdated:'([\d-]+)'", REPS)
    if "member?" in url:
        rows = [{"mpsno": int(i), "mpFirstLastName": n, "constName": s, "stateName": st, "partyFname": p, "status": "Sitting"} for i, n, s, st, p, _ in mps]
        return json.dumps({"membersDtoList": rows + [{"mpsno": -k} for k in range(400)]})
    if m := re.search(r"/member/(\d+)", url):
        return json.dumps({"updatedAt": next(e for i, *_, e in mps if i == m[1]) + " 10:00:00", "personalPhone": "9000000000"})
    return json.dumps({"participation": 5000 - less * ("mpsno=5674" in url)})


def test_mp_counts_grow_and_never_shrink():
    text, told = cr.members(REPS, read(sansad), DAY)
    assert told == [] and text.count(f"on:'{DAY}'") == REPS.count("p:{questions") and f"\nchecked:'{DAY}'" in text and "9000000000" not in text
    text, told = cr.members(REPS, read(lambda u: sansad(u, 5000)), DAY)
    assert len(told) == 1 and "a count fell" in told[0] and "p:{questions:0" not in text[text.index("{id:5674"):text.index("{id:5661")] and f"\nchecked:'{DAY}'" not in text


def test_a_phone_number_gone_from_its_page_keeps_the_old_date():
    file = (cr.FRONTEND / "nearme-data/bhopal.js").read_text(encoding="utf-8")
    page = "<td>100 101 108 1090 1098 181</td>"
    text, told = cr.services("bhopal", file, read(lambda u: page if u.endswith("/en/helpline/") else 503), DAY)
    assert text.count(DAY) == 1 and text[text.index('"bpl-helplines"'):].index(DAY) < 900
    assert told and all("has not opened since" in t for t in told)
    text, told = cr.services("bhopal", file, read(lambda u: page.replace("1090", "") if u.endswith("/en/helpline/") else 503), DAY)
    assert DAY not in text and any("does not print 1090" in t for t in told)


# ---------- the morning message and the cached reads
def test_a_written_answers_date_moves_only_while_its_page_says_the_words():
    file = (cr.FRONTEND / "bhopal/services.json").read_text(encoding="utf-8")
    src = json.loads(file)["sources"]
    assert all(isinstance(s.get("by_hand", True), bool) and not ("find" in s and "by_hand" in s) for s in src.values())
    everything = " ".join(f for s in src.values() for f in s.get("find", []))
    answer = lambda u: json.dumps({"d": {"results": [{"Designation": everything}]}}, ensure_ascii=False) if "TELEPHONE" in u else everything  # noqa: E731
    machine = lambda told: [t for t in told if "a person must read" not in t]  # noqa: E731
    text, told = cr.written(file, read(answer), DAY)
    now = json.loads(text)["sources"]
    assert not machine(told) and all((now[k]["checked"] == DAY) == ("find" in s) for k, s in src.items())
    text, told = cr.written(file, read(lambda u: answer(u).replace("garbage collection, sweeping", "")), DAY)
    assert len(machine(told)) == 1 and "no longer says “garbage collection, sweeping”" in machine(told)[0]
    assert json.loads(text)["sources"]["bmc_health"]["checked"] == src["bmc_health"]["checked"]
    text, told = cr.written(file, read(lambda u: 503), DAY)
    assert text == file and "a person must read this page again" in " ".join(told) and "has not opened since" in " ".join(told)


def node(code):
    return subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True, cwd=ROOT).stdout


def load(tmp_path, name):
    """The function as Node can import it: it has no package.json, so it needs the .mjs ending."""
    (tmp_path / "functions").mkdir(exist_ok=True)
    (tmp_path / "frontend").mkdir(exist_ok=True)
    (tmp_path / "frontend/power-cuts.js").write_text((ROOT / "frontend/power-cuts.js").read_text(encoding="utf-8"), encoding="utf-8")
    out = tmp_path / "functions" / "f.mjs"
    out.write_text((ROOT / "functions" / name).read_text(encoding="utf-8"), encoding="utf-8")
    return json.dumps(out.as_uri())


def pulse(tmp_path, answers):
    return node(f"""const {{pulse}}=await import({load(tmp_path, "pulse.js")}),A={json.dumps(answers)};
      process.stdout.write(await pulse(async(path,q)=>{{const k=path.split('/').pop(),r=q.q?A.power:q.label?(A.news||[]).filter(x=>x.verification===q.label):A[k];if(!r)throw 0;return r}},Date.parse('2026-12-29T02:05:00Z')))""")


STORY = {"title": "New bridge opens in Bhopal", "language": "en", "publisher": "Paper", "url": "https://x.test/1", "sort_date": "2026-12-28T12:00:00Z", "verification": "independently_reported", "topics": []}


def test_pulse_says_what_was_found_and_where_from(tmp_path):
    text = pulse(tmp_path, {
        "latest_air_quality": [{"pollutant": "pm25", "value": v, "unit": "µg/m³", "station_name": s, "measured_at": t, "source_name": "OpenAQ API v3", "is_measured": True}
                               for v, s, t in ((200, "Old station", "2026-12-28T20:00:00Z"), (105, "T T Nagar", "2026-12-29T01:30:00Z"))],
        "power": [{"title": "Bhopal Power Cut December 28: old", "published_at": "2026-12-27T14:00:00Z", "publisher": "P", "url": "u"}],
        "news": [STORY, STORY | {"title": "Thief held", "topics": ["crime_safety"], "sort_date": "2026-12-29T01:00:00Z"},
                 STORY | {"title": "हिंदी खबर", "title_en": "A wrong translation", "language": "hi", "sort_date": "2026-12-29T01:00:00Z"}],
        "public_complaints": [{"code": "LIV-BPL-AAAAAA", "need": "garbage", "area": None, "ward": None, "pin": "462016", "made_on": "2026-12-27", "metoo": 0},
                              {"code": "LIV-BPL-BBBBBB", "need": "roads", "area": None, "ward": 4, "pin": "462001", "made_on": "2026-12-28", "metoo": 3}]})
    assert "PM2.5: 105 µg/m³ (Poor)\nT T Nagar, 29 Dec, 7:00 am\nSource: OpenAQ API v3" in text
    assert "No planned cuts found. That does not mean there are none." in text and "No cuts" not in text
    assert "New bridge opens in Bhopal\nIndependently reported. Paper" in text and "Thief" not in text and "wrong translation" not in text
    assert "Garbage piled up, 462016. Open for 2 days, 0 “me too” so far." in text and "https://livable.today/track/LIV-BPL-AAAAAA" in text


def test_pulse_with_nothing_or_no_database_does_not_guess(tmp_path):
    empty = pulse(tmp_path, {"latest_air_quality": [], "power": [], "news": [], "public_complaints": []})
    assert "No PM2.5 reading found in the last 24 hours." in empty and "confirmed by a second newsroom" in empty and "No open complaint right now" in empty
    assert pulse(tmp_path, {}).count("Could not be read just now.") == 3  # the news here is an empty answer, not a failed one


def test_cached_reads_allow_only_public_reads_and_keep_no_failure(tmp_path):
    out = json.loads(node(f"""const {{onRequestGet}}=await import({load(tmp_path, "rest/v1/rpc/[fn].js")});const kept=new Map(),asked=[];let ok=true;
      globalThis.caches={{default:{{match:async k=>kept.get(k.url)?.clone(),put:async(k,r)=>{{kept.set(k.url,r)}}}}}};
      globalThis.fetch=async u=>{{asked.push(u);return new Response('[1]',{{status:ok?200:500}})}};
      const go=async(fn,q='')=>{{const r=await onRequestGet({{request:new Request('https://livable.today/rest/v1/rpc/'+fn+q,{{headers:{{apikey:'k'}}}}),params:{{fn}},waitUntil:p=>p}});return [r.status,r.headers.get('cache-control')]}};
      const a=await go('search_documents','?city=Bhopal'),b=await go('search_documents','?city=Bhopal'),c=await go('complaint_add');ok=false;const d=await go('latest_air_quality');ok=true;const e=await go('latest_air_quality');
      console.log(JSON.stringify({{a,b,c,d,e,asked}}))"""))
    good = [200, "public, max-age=60, s-maxage=300, stale-while-revalidate=600"]
    assert out["a"] == out["b"] == out["e"] == good and out["c"] == [404, "no-store"] and out["d"] == [500, "no-store"]
    assert len(out["asked"]) == 3  # the second visitor's read never reached the database


def test_the_power_cut_page_is_sent_with_its_lists_or_as_it_was(tmp_path):
    for f in ("frontend/power-cuts.js", "functions/pulse.js", "functions/rest/v1/rpc/[fn].js", "functions/bhopal/power-cuts.js", "frontend/bhopal/power-cuts.html"):
        (tmp_path / f).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / f).write_text((ROOT / f).read_text(encoding="utf-8"), encoding="utf-8")
    (tmp_path / "package.json").write_text('{"type":"module"}')
    row = {"title": "Bhopal Power Cut December 29: <b>Kolar</b>", "published_at": "2026-12-28T14:00:00Z", "publisher": "Paper", "url": "https://x.test/1", "language": "en"}
    out = json.loads(node(f"""import fs from 'fs';Date.now=()=>Date.parse('2026-12-29T05:00:00Z');const {{onRequestGet}}=await import({json.dumps((tmp_path / "functions/bhopal/power-cuts.js").as_uri())});
      const html=fs.readFileSync({json.dumps(str(tmp_path / "frontend/bhopal/power-cuts.html"))},'utf8');globalThis.caches={{default:{{match:async()=>undefined,put:async()=>0}}}};
      const go=async(status,rows)=>{{globalThis.fetch=async()=>new Response(JSON.stringify(rows),{{status}});const r=await onRequestGet({{request:new Request('https://livable.today/bhopal/power-cuts',{{headers:{{'if-none-match':'x'}}}}),waitUntil:p=>p,
        next:async q=>new Response(html,{{headers:{{etag:'x','content-security-policy':'c',seen:String(q.headers.get('if-none-match'))}}}})}});return [await r.text(),r.headers.get('etag'),r.headers.get('content-security-policy'),r.headers.get('seen')]}};
      console.log(JSON.stringify({{html,found:await go(200,[{json.dumps(row)}]),none:await go(200,[]),failed:await go(500,[])}}));process.exit()"""))
    text, etag, csp, seen = out["found"]
    assert "Today, Tuesday" in text and "&lt;b&gt;Kolar" in text and "<b>Kolar" not in text and "The lists load here" not in text and "Call <a href=\"tel:1912\"" in text
    assert "<title>Bhopal power cut today, 29 December: areas and timings" in text and (etag, csp, seen) == (None, "c", "null")
    assert "has not found a list for today" in out["none"][0] and "<title>Bhopal power cut today and tomorrow" in out["none"][0]
    assert out["failed"][0] == out["html"]


def test_the_power_cut_lists_come_in_hindi_too():
    row = {"title": "Bhopal Power Cut December 29: Kolar", "published_at": "2026-12-28T14:00:00Z", "publisher": "Paper", "url": "https://x.test/1", "language": "en"}
    text = node(f"await import({json.dumps((ROOT / 'frontend/power-cuts.js').as_uri())});console.log(cuts.show([{json.dumps(row)}],Date.parse('2026-12-29T05:00:00Z'),true).html)")
    assert "आज, मंगलवार, 29 दिसंबर" in text and "छपी" in text and "अभी सूची नहीं आई" in text and "Today" not in text


def test_the_functions_use_the_websites_own_database():
    cfg = (ROOT / "frontend/config.js").read_text(encoding="utf-8")
    url, key = (re.search(rf"{k}:'([^']+)'", cfg)[1] for k in ("supabaseUrl", "supabaseAnonKey"))
    text = (ROOT / "functions/pulse.js").read_text(encoding="utf-8")
    assert f"'{url}'" in text and f"'{key}'" in text and f"'{url}/rest/v1/rpc/'" in (ROOT / "functions/rest/v1/rpc/[fn].js").read_text(encoding="utf-8")


def test_a_narrow_escape_is_not_translated_as_a_death():
    from livable.translate import by_parts

    seen = []
    by_parts(lambda parts: seen.extend(parts) or parts)(["सड़क हादसे में विधायक बाल-बाल बचे", "बाल विवाह रोका"])
    assert seen == ["सड़क हादसे में विधायक सुरक्षित बचे", "बाल विवाह रोका"]
