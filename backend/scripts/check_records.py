"""Once a day: do the official pages still say what the site copied from them? A "checked" date moves to today only when they do.

  python scripts/check_records.py REPORT.md
Reads MPs and their counts (sansad.in), the corporation's own lists of councillors, zone officers and commissioner (bmconline.gov.in), the day of the assembly's
member list (mpvidhansabha.nic.in), and every phone number in nearme-data/ and address in channels.json on the page it was copied from, and the words
that the written answers in bhopal/services.json rest on. A page that did not open,
or that no longer agrees, keeps its old date and goes into REPORT.md, which .github/workflows/check-records.yml keeps in one open issue.
Only MPs' counts are ever changed here, and never downwards. A name or a number is for a person to change. Nothing else that the pages print is stored or logged:
sansad.in also shows MPs' personal phones, addresses and family.
Not read here, so listed when they are due: the reservoir bulletin (cwc.gov.in answers 401 from abroad) and the MP fund portal (its robots.txt does not open).
"""
import datetime
import html
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from itertools import groupby
from pathlib import Path
from urllib.parse import urlencode, urlsplit

import httpx

sys.path.insert(0, str(Path(__file__).parent))
import build_site_pages as site  # noqa: E402
from check_channels import BY_HAND_DAYS, plain  # noqa: E402
from livable.fetch import USER_AGENT, HttpFetcher, RobotsDisallowed, check_robots  # noqa: E402

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
REPS = FRONTEND / "representatives-data.js"
SANSAD = "https://sansad.in/api_ls/"
BMC = "https://www.bmconline.gov.in/sap/opu/odata/sap/ZHP_ADMIN_SRV/ZHP_TELEPHONE_LISTSet?"
BMC_HOME = "https://www.bmconline.gov.in/sap/bc/ui5_ui5/sap/zbmcprdhome/Component-preload.js"
ASSEMBLY = "http://mpvidhansabha.nic.in/AllMember16vs.pdf"  # http: its https certificate chain is incomplete
COUNTS = {"questions": "question/participation?", "debates": "debate/participation?house=LS&", "specialMentions": "debate/participationInSpecialMention?house=LS&",
          "bills": "debate/participationInBills?house=LS&", "assurances": "govtAssurance/participation?", "committees": "committee/participation?"}
STATES = {"NCT of Delhi": "Delhi"}
QUIET_DAYS = 7  # a page that does not open is told only when the last good check is this old
HONORIFIC = re.compile(r"^(?:श्रीमती|श्री|सुश्री|डॉ\.?|कु\.?)\s*")


class Gone(Exception):
    """The page did not open, or was not what it should be."""


def same(a, b):
    return re.sub(r"[\s.]+", "", a).casefold() == re.sub(r"[\s.]+", "", b).casefold()


def bare(name):
    return HONORIFIC.sub("", name.strip())


def prints(page, number):
    """Does the page's text show this phone number? Short ones (100, 1912) must stand alone; long ones may be spaced or carry 0 or +91."""
    d = re.sub(r"\D", "", number)
    if len(d) <= 6:
        return re.search(rf"(?<!\d){d}(?!\d)", page) is not None
    core = re.sub(r"^(?:91(?=\d{10}$)|0+)", "", d)
    return core in re.sub(r"(?<=\d)[\s\-()./–]+(?=\d)", "", page)


def dated(text, start, day):
    """The same text with the first "checked" date after `start` moved to `day`."""
    m = re.compile(r"""(["']?checked["']?:\s*["'])\d{4}-\d\d-\d\d""").search(text, start)
    return text[:m.start()] + m[1] + day + text[m.end():]


class Read:
    """Each page once, politely (robots.txt, one request a second for one site), with retries."""

    def __init__(self, fetcher=None):
        self.fetcher = fetcher or HttpFetcher(sleep=lambda s: time.sleep(min(s, 5)))
        self.allowed = {}
        self.kept = {}

    def get(self, url):
        if url not in self.kept:
            host = urlsplit(url).netloc
            try:
                if host not in self.allowed:
                    try:
                        check_robots(self.fetcher, url)
                        self.allowed[host] = None
                    except RobotsDisallowed as e:
                        self.allowed[host] = e
                if self.allowed[host]:
                    raise self.allowed[host]
                r = self.fetcher.get(url)
                self.kept[url] = r if r.status == 200 else Gone(f"HTTP {r.status}")
            except (httpx.HTTPError, RobotsDisallowed) as e:
                self.kept[url] = Gone(type(e).__name__)
        if isinstance(self.kept[url], Exception):
            raise self.kept[url]
        return self.kept[url]

    def json(self, url):
        try:
            return json.loads(self.get(url).content)
        except ValueError:
            raise Gone("not the usual answer") from None


def members(text, read, day):
    """MPs: still sitting, same name, seat and party, profile not edited since it was copied; and their counts, which only grow."""
    out = []
    listed = {m["mpsno"]: m for m in read.json(SANSAD + "member?" + urlencode({"loksabha": 18, "page": 1, "size": 600, "locale": "en", "sitting": 1}))["membersDtoList"]}
    if len(listed) < 400:
        raise Gone(f"only {len(listed)} members listed")
    agree = True
    for i, name, seat, state, party, edited in re.findall(r"\{id:(\d+),name:'([^']+)',seat:'([^']+)',state:'([^']+)',party:'([^']+)',.*?recordUpdated:'([\d-]+)'", text):
        m, told = listed.get(int(i)), []
        if not m or m["status"] != "Sitting":
            told.append("is not on the list of sitting members")
        else:
            for ours, theirs, what in ((name, m["mpFirstLastName"], "name"), (seat, m["constName"], "seat"), (state, STATES.get(m["stateName"], m["stateName"]), "state"), (party, m["partyFname"], "party")):
                if not same(ours, theirs):
                    told.append(f"{what} is now printed as “{theirs}”")
        try:
            if (now := (read.json(f"{SANSAD}member/{i}?locale=en").get("updatedAt") or "")[:10]) != edited:
                told.append(f"profile was changed on {now or 'an unknown day'}; positions were copied as of {edited}")
            new = {k: read.json(f"{SANSAD}{path}mpsno={i}&loksabha=18")["participation"] for k, path in COUNTS.items()}
        except (Gone, KeyError) as e:
            told.append(f"profile or counts did not open ({e})")
        else:
            at = text.index("p:{", text.index(f"{{id:{i},"))
            end = text.index("}", at)
            old = {k: int(v) for k, v in re.findall(r"(\w+):(\d+)(?=[,}])", text[at:end + 1])}
            if fell := [f"{k} {old[k]} to {new[k]}" for k in COUNTS if not isinstance(new[k], int) or new[k] < old[k]]:
                told.append(f"a count fell ({', '.join(fell)}), so none was changed")
            else:
                text = text[:at] + "p:{" + ",".join(f"{k}:{new[k]}" for k in COUNTS) + f",on:'{day}'" + text[end:]
        agree = agree and not told
        out += [f"MP {name} ({seat}): {t}. https://sansad.in/ls/members/biographyM/{i}" for t in told]
    if agree:
        text = re.sub(r"(?m)^checked:'[\d-]+'", f"checked:'{day}'", text, count=1)
    return text, out


def telephone(read, kind):
    return read.json(BMC + urlencode({"$filter": f"TeleType eq '{kind}'", "$format": "json"}))["d"]["results"]


def corporation(text, read, day):
    """Bhopal's mayor, council president, commissioner and 85 councillors."""
    names, url, _ = site.councillors()
    rows = {int(re.sub(r"\D", "", r["ZoneWardNo"]) or 0): bare(r["NameHi"]) for r in telephone(read, "03")}
    out = [f"Ward {n} councillor: the corporation's list says “{rows.get(n, 'nobody')}”, the site says “{hi}”. {url}" for n, (_, hi) in enumerate(names, 1) if not same(rows.get(n, ""), hi)]
    home, first = read.get(BMC_HOME).content.decode("utf-8", "replace"), telephone(read, "01")[0]
    local = text[text.index("local:{body:'Bhopal Municipal"):]
    for role, name, hi in re.findall(r"\{role:'([^']+)',name:'([^']+)'(?:,hi:'([^']+)')?", local)[:3]:
        if hi:  # the officer list is in Hindi, the commissioner first
            if first["Designation"].strip() != "आयुक्त" or not same(bare(first["NameHi"]).split("(")[0], hi):
                out.append(f"Municipal commissioner: the officer list now starts with “{bare(first['NameHi'])}”, the site says “{name}”. {url}")
        elif name not in home:
            out.append(f"{role}: the corporation's site no longer names {name}. {url}")
    return (text if out else dated(text, text.index("local:{body:'Bhopal Municipal"), day)), out


def assembly(text, read, day):
    """The member list is a scanned PDF, so what is checked is that the file has not been replaced since it was read."""
    at = text.index("mla:{status:'officially_reported'")
    seen = datetime.date.fromisoformat(re.compile(r"checked:'([\d-]+)'").search(text, at)[1])
    try:
        check_robots(read.fetcher, ASSEMBLY)
        made = parsedate_to_datetime(httpx.head(ASSEMBLY, timeout=30, headers={"User-Agent": USER_AGENT}).raise_for_status().headers["last-modified"]).date()
    except (httpx.HTTPError, RobotsDisallowed, KeyError, ValueError) as e:
        raise Gone(type(e).__name__) from None
    if made > seen:
        return text, [f"Madhya Pradesh Vidhan Sabha: a new member list was put up on {made}; read the six Bhopal seats again. {ASSEMBLY}"]
    return dated(text, at, day), []


def zone_ok(service, rows):
    """Every name and number of a zone office, on the corporation's own directory for that zone."""
    here = [r for r in rows if r["ZoneWardNo"].split()[-1:] == service["area"].split()[-1:]]
    return [p["label"] for p in service["phones"] if not any(r["Mobile"] == p["n"] and same(bare(r["NameHi"]), bare(p["label"].rsplit(", ", 1)[-1])) for r in here)]


def services(city, text, read, day):
    out = []
    data = json.loads(text.split(f"cities.{city},\n", 1)[1].rsplit("\n);", 1)[0])
    for s in data["services"]:
        if s["checked"] >= day or not s["phones"] or s["label"] != "officially_reported":
            continue
        try:
            if s["src"]["url"].endswith("#/ZoneOfficer"):
                gone = zone_ok(s, telephone(read, "02"))
            elif "bmconline" in s["src"]["url"]:  # the page is drawn by this file
                gone = [p["n"] for p in s["phones"] if not prints(read.get(BMC_HOME).content.decode("utf-8", "replace"), p["n"])]
            else:
                page = html.unescape(re.sub(r"<[^>]+>", " ", read.get(s["src"]["url"]).content.decode("utf-8", "replace")))
                gone = [p["n"] for p in s["phones"] if not prints(page, p["n"])]
        except Gone as e:
            if late(s["checked"], day):
                out.append(f"{s['name']}: its page has not opened since {s['checked']} ({e}). {s['src']['url']}")
            continue
        if gone:
            out.append(f"{s['name']}: the page does not print {', '.join(gone)}. {s['src']['url']}")
        else:
            text = dated(text, re.search(rf'"id":\s*"{re.escape(s["id"])}"', text).end(), day)
    return text, out


def channels(city, text, read, day):
    """Complaint addresses. check_channels.py tells the owner about a change; this only moves the date."""
    for key, src in json.loads(text)["sources"].items():
        if src.get("by_hand") or src["checked"] >= day:
            continue
        try:
            page = plain(read.get(src["url"]).content.decode("utf-8", "replace"))
        except Gone:
            continue
        if all(f.lower() in page for f in src["find"]):
            text = dated(text, re.search(rf'"{re.escape(key)}":\s*\{{', text[text.index('"sources"'):]).end() + text.index('"sources"'), day)
    return text, []


def written(text, read, day):
    """The pages behind the written answers (/guide/ and /bhopal/services): do they still print the words the answers rest on?"""
    out = []
    for key, src in json.loads(text)["sources"].items():
        if src.get("by_hand") and late(src["checked"], day, BY_HAND_DAYS):
            out.append(f"{src['name']}: a person must read this page again, last read {src['checked']}. {src['url']}")
        if not src.get("find") or src["checked"] >= day:
            continue
        kind = {"ZoneOfficer": "02", "BMCOfficer": "01"}.get(src["url"].rpartition("#/")[2])
        try:
            if kind:
                page = " ".join(r["Designation"] for r in telephone(read, kind))
            else:
                page = read.get(BMC_HOME if "zbmcprdhome" in src["url"] else src["url"]).content.decode("utf-8", "replace")
        except Gone as e:
            if late(src["checked"], day):
                out.append(f"{src['name']}: its page has not opened since {src['checked']} ({e}). {src['url']}")
            continue
        page = plain(page)
        if gone := [f for f in src["find"] if not (prints(page, f) if f.isdigit() else plain(f) in page)]:
            out.append(f"{src['name']}: the page no longer says “{'”, “'.join(gone)}”, which a written answer rests on. {src['url']}")
        else:
            text = dated(text, text.index(f'"{key}":{{"name"'), day)
    return text, out


def late(checked, day, days=QUIET_DAYS):
    return (datetime.date.fromisoformat(day) - datetime.date.fromisoformat(checked)).days >= days


def by_hand(day):
    """What no program here can read, when a newer one should be out."""
    out = []
    published = re.search(r"cwcKolar:\{.*?published:'([\d-]+)'", (FRONTEND / "city-numbers.js").read_text(encoding="utf-8"))[1]
    if late(published, day, 8):  # a bulletin comes out every Thursday
        out.append(f"Kolar dam: a newer weekly bulletin than {published} should be out. Copy page 14 into frontend/city-numbers.js. https://rsms.cwc.gov.in/")
    fund = min(re.findall(r"asOf:'([\d-]+)'", REPS.read_text(encoding="utf-8")))
    if late(fund, day):
        out.append(f"MP fund: works and payments were last read on {fund}. https://mplads.mospi.gov.in/digigov/dashboard.html")
    return out


def main(out):
    day = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date().isoformat()
    # one line of work for each official site, so that a slow one does not hold up the others
    jobs = [(REPS, "sansad.in", members), (REPS, "bmconline.gov.in", corporation), (REPS, "mpvidhansabha.nic.in", assembly), (FRONTEND / "bhopal/services.json", "written answers", written)]
    jobs += [(FRONTEND / f"nearme-data/{c}.js", c, lambda t, r, d, c=c: services(c, t, r, d)) for c in site.CITIES]
    jobs += [(FRONTEND / c / "channels.json", c, lambda t, r, d, c=c: channels(c, t, r, d)) for c in ("bhopal", "dehradun")]

    def work(group):
        path, told = group[0][0], []
        text = path.read_text(encoding="utf-8")
        for _, name, job in group:
            try:
                text, lines = job(text, Read(), day)
                told += lines
            except (Gone, KeyError, IndexError, TypeError, ValueError) as e:
                told.append(f"{path.name}: {name} could not be checked ({e or type(e).__name__}); the old dates stay.")
        return path, text, told

    told = []
    with ThreadPoolExecutor(9) as pool:
        for path, text, lines in pool.map(work, [list(g) for _, g in groupby(jobs, key=lambda j: j[0])]):
            before = path.read_text(encoding="utf-8")
            told += lines
            print(f"{path.relative_to(FRONTEND)}: {text.count(day) - before.count(day)} date(s) moved to {day}, {len(lines)} to look at")
            if text != before:
                path.write_text(text, encoding="utf-8")
    told += by_hand(day)
    Path(out).write_text("" if not told else "\n".join([f"Checked on {site.day(day)}. The site keeps the old value and its old date until a person changes it.", "", *(f"- [ ] {t}" for t in told), ""]), encoding="utf-8")
    print("\n".join(told) or "Everything agrees.")


if __name__ == "__main__":
    main(sys.argv[1])
