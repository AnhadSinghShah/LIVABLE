"""The pages the server writes (functions/): a case, the list, the home page, the scorecard, the guides, the search and the sitemap, run in node against a made-up database."""
import json
import re
import subprocess

import pytest
from test_report_form import SITE

ROOT = SITE.parent
ROW = {"code": "LIV-BPL-7K4M9Q", "city": "bhopal", "need": "roads", "area": "kolar", "pin": "462042", "ward": 80, "zone": 18, "status": "registered", "made_on": "2026-12-13", "sent_on": None, "closed_on": None, "fixed_on": None,
       "days": 16, "official_to": None, "official_on": None, "metoo": 3, "reopened_on": None, "fix_taps": 0, "before_pic": None, "after_pic": None, "card": None, "messages": 0}
FIXED = ROW | {"code": "LIV-BPL-FXD234", "need": "streetlight", "status": "fixed", "fixed_on": "2026-12-26", "days": 9, "before_pic": "b1", "after_pic": "a1"}
EVIL = ROW | {"code": "LIV-BPL-EVL234", "area": "<img src=x onerror=alert(1)>$& $1"}
SCORE = {"on": "2026-12-29", "cases": 2, "open": 1, "fixed": 1, "official": 0, "reopened": 0, "joined": 3, "median_days": 9, "oldest": {k: ROW[k] for k in ("code", "need", "area", "pin", "ward", "made_on", "days", "metoo")},
         "weeks": [{"from": f"2026-12-{28 - 7 * i:02d}", "new": i, "fixed": 0} for i in range(4)], "repeat": [{"pin": "462042", "need": "roads", "n": 3}]}
CARD = "https://zmpjzdvcmwggvpdovdzw.supabase.co/storage/v1/object/public/cases/c.png"


def run(tmp_path, calls, db=None):
    """calls: [(function file, address, params)]. db: how the database answers, by the start of the path; None: it does not answer."""
    code = """
import fs from 'node:fs';const [calls,db,R]=JSON.parse(process.argv[2]);const asked=[];
globalThis.fetch=async(u)=>{const p=String(u).split('/rest/v1/')[1];asked.push(p);if(!db)throw new Error('down');const k=Object.keys(db).find(k=>p.startsWith(k));const v=db[k];return new Response(JSON.stringify(v),{status:v&&v.message?400:200})};
const env={ASSETS:{fetch:async r=>{let p=new URL(r.url).pathname;p=p.endsWith('/')?p+'index':p;const f=R+'/frontend'+p+'.html';return fs.existsSync(f)?new Response(fs.readFileSync(f),{headers:{'Content-Type':'text/html'}}):new Response('none',{status:404})}}};
const out=[];for(const [f,u,params] of calls){const m=await import(R+'/functions/'+f);const r=await m.onRequestGet({request:new Request('https://livable.today'+u),env,params});out.push([r.status,r.headers.get('location')||'',await r.text()])}
console.log(JSON.stringify([out,asked]));"""
    (tmp_path / "run.mjs").write_text(code)
    p = subprocess.run(["node", tmp_path / "run.mjs", json.dumps([calls, db, str(ROOT)])], capture_output=True, text=True, encoding="utf-8")
    assert not p.returncode, p.stderr
    return json.loads(p.stdout)


def words(page):
    return re.sub(r"\s+", " ", re.sub(r"<script.*?</script>|<textarea.*?</textarea>|<[^>]+>", " ", page.split("<main")[1].split("</main>")[0], flags=re.S))


def rows(*open_, fixed=()):
    return {"public_complaints?city=eq.bhopal&status=neq.fixed": list(open_), "public_complaints?city=eq.bhopal&status=eq.fixed": list(fixed), "rpc/fixit_scorecard": SCORE, "public_receipts": []}


def test_a_case_is_whole_without_a_script_and_has_its_own_preview(tmp_path):
    case = ROW | {"events": [{"on": "2026-12-13", "kind": "registered", "note": {}}], "steps": [], "card": "c.png"}
    (en, hi), asked = run(tmp_path, [("track/[code].js", f"/track/{ROW['code']}", {"code": ROW["code"].lower()}), ("track/[code].js", f"/track/{ROW['code']}?hi", {"code": ROW["code"]})], {"rpc/complaint_track": case})
    page = en[2]
    assert en[0] == 200 and all(x in words(page) for x in ("Broken road", "Kolar · 462042 · Ward 80", "What has happened", "Who to ask, and when", "I face this too"))
    assert f'<link rel="canonical" href="https://livable.today/track/{ROW["code"]}">' in page and f'<meta property="og:image" content="{CARD}">' in page and "<title>Broken road, Kolar" in page and "noindex" not in page
    assert '<html lang="hi">' in hi[2] and "सड़क टूटी" in words(hi[2]) and "मुझे भी यही समस्या है" in words(hi[2])


def test_a_wrong_code_a_removed_case_and_a_silent_database_are_told_apart(tmp_path):
    code = ("track/[code].js", f"/track/{ROW['code']}", {"code": ROW["code"]})
    (bad, wrong), asked = run(tmp_path, [("track/[code].js", "/track/x'--", {"code": "x'--"}), code], {"rpc/complaint_track": {"message": "not_found"}})
    assert bad[0] == wrong[0] == 404 and len(asked) == 1 and "No case has this code" in bad[2] and 'content="noindex"' in bad[2]  # a code that cannot be one is never asked about
    [[down], _] = run(tmp_path, [code])
    assert down[0] == 503 and "could not be read just now" in down[2]
    [[gone], _] = run(tmp_path, [code], {"rpc/complaint_track": {"code": ROW["code"], "status": "removed", "events": [{"on": "2026-12-14", "kind": "removed", "note": {"reason": "private"}}]}})
    assert gone[0] == 410 and "protect someone’s privacy" in gone[2]


def test_a_place_name_cannot_carry_markup(tmp_path):
    out, _ = run(tmp_path, [("track/index.js", "/track", {}), ("track/[code].js", "/track/x", {"code": EVIL["code"]}), ("find.js", "/find?q=%3Cscript%3Ealert(1)%3C/script%3E%22%20onfocus=x", {})],
                 rows(EVIL) | {"rpc/complaint_track": EVIL | {"events": [], "steps": []}})
    for _, _, page in out:
        assert "<img src=x" not in page.lower() and "<script>alert" not in page and '" onfocus=x' not in page
    assert "$&amp; $1" in out[0][2]  # nor stand for a piece of the page


def test_the_list_filters_by_place_only(tmp_path):
    out, asked = run(tmp_path, [("track/index.js", "/track?at=45&sort=new", {}), ("track/index.js", "/track?at=45%26status=eq.removed", {}), ("track/index.js", "/track?code=liv-bpl-7k4m9q", {})], rows(ROW))
    assert "ward=eq.45" in asked[0] and "made_on.desc" in asked[0] and "removed" not in asked[2] and "ward=" not in asked[2]
    assert out[2][:2] == [302, "https://livable.today/track/LIV-BPL-7K4M9Q"] and "Broken road" in words(out[0][2])


def test_the_scorecard_without_a_database_has_no_number(tmp_path):
    [[down], asked] = run(tmp_path, [("scorecard.js", "/scorecard", {})])
    assert down[0] == 200 and "could not be read just now" in down[2] and "undefined" not in down[2] and "cv-counts" not in down[2]
    assert len(asked) == 4  # both reads are asked twice before the page says so


READS = """
const kept=new Map();globalThis.caches={default:{match:async k=>{const r=kept.get(typeof k==='string'?k:k.url);return r&&r.clone()},put:async(k,r)=>{kept.set(typeof k==='string'?k:k.url,r)}}};
let db;globalThis.fetch=async()=>{if(db==='down')throw new Error('down');return new Response(db[0],{status:db[1]})};
const m=await import(process.argv[2]+'/functions/rest/v1/rpc/[fn].js'),u='https://livable.today/rest/v1/rpc/search_documents?city=Bhopal',out=[];
for(const [answer,forget] of [['down'],[['[1]',200]],['down',1],[['{"message":"x"}',500],1],[['{"message":"bad"}',400],1]]){db=answer;if(forget)kept.delete(u);const jobs=[];
 const r=await m.onRequestGet({request:new Request(u),params:{fn:'search_documents'},waitUntil:p=>jobs.push(p)});await Promise.all(jobs);out.push([r.status,await r.text(),r.headers.get('cache-control')])}
console.log(JSON.stringify(out));"""


def test_a_failed_read_gives_the_last_good_answer_and_never_keeps_it(tmp_path):
    (tmp_path / "reads.mjs").write_text(READS)
    p = subprocess.run(["node", tmp_path / "reads.mjs", str(ROOT)], capture_output=True, text=True)
    assert not p.returncode, p.stderr
    none, good, down, error, wrong = json.loads(p.stdout)
    assert none[0] == 504 and good[:2] == [200, "[1]"] and good[2] == "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    assert down == error == [200, "[1]", "no-store"] and wrong[0] == 400  # a question that is wrong is not answered with an old answer


def test_the_scorecard_names_no_office_below_twenty_cases(tmp_path):
    [[page], _] = run(tmp_path, [("scorecard.js", "/scorecard", {})], rows())
    assert words(page[2]).count("Not enough cases yet") == 2 and "462042" in page[2] and "3 cases in 90 days" in page[2]
    (tmp_path / "rank.mjs").write_text(f"""import {{rank}} from '{ROOT}/functions/scorecard.js';const r=(scope,id,n,fixed,median)=>({{scope,scope_id:id,counts:n?{{new:n,fixed,median}}:null}});
const k=x=>[x.slow,x.dept,x.ward].map(y=>y&&y.scope_id);console.log(JSON.stringify([k(rank([r('dept','bmc',40,10,9),r('dept','mpcz',20,15,3),r('ward','1',30,3,5),r('ward','2',25,20,5),r('ward','3')])),k(rank([r('dept','bmc',40,10,9),r('dept','mpcz')]))]))""")
    p = subprocess.run(["node", tmp_path / "rank.mjs"], capture_output=True, text=True)
    assert json.loads(p.stdout) == [["bmc", "mpcz", "2"], [None, None, None]], p.stderr  # one alone is not compared


def test_a_guide_shows_the_open_cases_of_its_kind(tmp_path):
    [[en, hi, health], asked] = run(tmp_path, [("guide/[slug].js", "/guide/water-sewage", {"slug": "water-sewage"}), ("hi/guide/[slug].js", "/hi/guide/roads", {"slug": "roads"}), ("guide/[slug].js", "/guide/health", {"slug": "health"})], {"public_complaints": [ROW]})
    assert "need=in.(water,water_dirty,sewage)" in asked[0] and len(asked) == 2 and f"/track/{ROW['code']}" in en[2] and "सबसे पुरानी पहले" in hi[2] and health[0] == 200


SEARCH = [("garbage not collected", "/guide/garbage"), ("kachra nahi utha", "/guide/garbage"), ("कचरा नहीं उठा", "/guide/garbage"), ("gaddha", "/guide/roads"), ("bijli bill zyada", "/guide/electricity"), ("street light band hai", "/guide/streetlights"),
          ("स्ट्रीट लाइट", "/guide/streetlights"), ("naali jam", "/guide/"), ("paani nahi aaya", "/guide/water-sewage"), ("aawara kutta", "/guide/stray-animals"), ("property tax", "/guide/tax-licences"), ("aag lag gayi", "tel:112")]


def test_the_search_finds_the_right_office_in_three_ways_of_writing(tmp_path):
    from urllib.parse import quote
    out, asked = run(tmp_path, [("find.js", "/find?q=" + quote(q), {}) for q, _ in SEARCH] + [("find.js", "/find?q=asdfgh", {})])
    for (q, want), (status, _, page) in zip(SEARCH, out):
        assert status == 200 and want in page.split('id="fd"')[1].split("</main>")[0], q
    assert "could not tell" in out[-1][2] and not asked  # and nothing typed leaves the page


@pytest.mark.parametrize("q,to", [("LIV-BPL-7K4M9Q", "/track/LIV-BPL-7K4M9Q"), ("liv bpl 7k4m9q", ""), ("462016", "/bhopal/pin/462016"), ("462999", "/track?at=462999"), ("ward 45", "/bhopal/ward/45"), ("वार्ड ४५", "/bhopal/ward/45"), ("ward 99", ""), ("zone 13", "/bhopal/zone-13")])
def test_a_code_or_a_place_goes_straight_to_its_page(tmp_path, q, to):
    from urllib.parse import quote
    [[r], _] = run(tmp_path, [("find.js", "/find?q=" + quote(q), {})])
    assert (r[0], r[1].replace("https://livable.today", "").replace("&hi=1", "")) == ((302, to) if to else (200, "")), q


def test_the_sitemap_of_cases(tmp_path):
    [[ok], _] = run(tmp_path, [("sitemap-cases.xml.js", "/sitemap-cases.xml", {})], {"public_complaints": [ROW, FIXED]})
    assert ok[2].count("<loc>https://livable.today/track/LIV-") == 2 and "<lastmod>2026-12-26</lastmod>" in ok[2]
    [[down], _] = run(tmp_path, [("sitemap-cases.xml.js", "/sitemap-cases.xml", {})])
    assert down[0] == 503 and "sitemap-cases.xml" in (SITE / "robots.txt").read_text()


def test_the_server_has_the_same_settings_and_lines_as_the_site():
    shim, config = (ROOT / "functions/_browser.js").read_text(encoding="utf-8"), (SITE / "config.js").read_text(encoding="utf-8")
    for k in ("supabaseUrl", "supabaseAnonKey", "correctionsEmail"):
        assert re.search(rf"{k}: ?'([^']*)'", shim)[1] == re.search(rf"{k}: ?'([^']*)'", config)[1], k
    assert "secret" not in shim and "reportCities:['bhopal']" in config and "reportCities: ['bhopal']" in shim
    lines = re.search(r"LINES = \{(.*?)\}", (ROOT / "functions/find.js").read_text(encoding="utf-8"))[1]
    data = (SITE / "nearme-data/bhopal.js").read_text(encoding="utf-8")
    assert all(re.search(rf'"n": ?"{n}"', data) for n in re.findall(r"'(\d+)'", lines))
