"""Court orders for the city archive, from the open Indian High Court Judgments dataset.

Source: https://registry.opendata.aws/indian-high-court-judgments/ (CC-BY-4.0), a daily
copy of judgments.ecourts.gov.in maintained by Dattam Labs. The maintainers ask for the
yearly parquet metadata files to be used instead of per-file scraping, so that is all
this reads: one file per year per bench, a few MB each.

What is kept, and how it is made safe to publish:

* Only orders whose case title names a public body or organisation in Bhopal
  ("MUNICIPAL CORPORATION BHOPAL", "BHOPAL DEVELOPMENT AUTHORITY", "C.B.I. BHOPAL").
  A person called Bhopal Singh does not count, and neither does a private person's
  address, because LIVABLE follows public bodies and public money, not private people.
* Private individuals are never named. They become "a private party". Organisations
  (companies, societies, colleges) and public bodies are named, as the court wrote them.
* Orders whose title or first line mentions a sexual offence are stored without any
  title or party, and are never listed. Only their number is public, so the site can
  say they exist without anything that could identify a survivor (BNS section 72).
  The rule leans towards over-hiding, like the news rule in tagging.py.

No topic labels yet: keyword topics on party names were tried and mislabelled
("BHOPAL ROAD" as roads), so archive records carry none until there is a better rule.

Limits (stated on the site too): the dataset's titles and first lines are all there is
to go on, so most Bhopal criminal cases ("X vs State of MP") cannot be tied to Bhopal
and are not in the archive. Trial courts (Bhopal district court) are not in the dataset.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from datetime import date, datetime

import psycopg

from livable.fetch import Fetcher

SOURCE_SLUG = "mphc-orders-open-data"
BUCKET = "https://indian-high-court-judgments.s3.amazonaws.com"
COURT = "23_23"  # High Court of Madhya Pradesh
BENCHES = {"mphc_db_jbp": "Jabalpur", "mphc_db_ind": "Indore", "mphc_db_gwl": "Gwalior"}
FIRST_YEAR = 1950

CASE_KINDS = {
    "WP": "Writ petition", "WA": "Writ appeal", "WPS": "Writ petition (service)",
    "FA": "First appeal", "SA": "Second appeal", "MA": "Miscellaneous appeal",
    "MCC": "Miscellaneous civil case", "MCRC": "Miscellaneous criminal case",
    "MP": "Miscellaneous petition", "RP": "Review petition", "CR": "Civil revision",
    "CRA": "Criminal appeal", "CRR": "Criminal revision", "CONC": "Contempt case",
    "CONT": "Contempt case", "COMP": "Company petition", "ITA": "Income tax appeal",
    "MAIT": "Income tax appeal", "VATA": "Tax appeal", "AC": "Arbitration case",
    "AA": "Arbitration appeal", "ELP": "Election petition", "LPA": "Letters patent appeal",
    "CRLA": "Criminal appeal", "TR": "Tax reference", "CEA": "Central excise appeal",
    "ARBA": "Arbitration appeal", "EP": "Election petition", "CRP": "Civil revision",
}

# A party is a public body when its name contains one of these.
PUBLIC_WORDS = (
    r"STATE OF", r"UNION OF INDIA", r"GOVERNMENT", r"GOVT", r"MUNICIPAL", r"NAGAR NIGAM",
    r"NAGAR PALIKA", r"NAGAR PARISHAD", r"COLLECTOR", r"COMMISSIONER", r"AUTHORITY",
    r"BOARD", r"DEPARTMENT", r"DEPTT", r"SECRETARY", r"DIRECTOR", r"OFFICER", r"POLICE",
    r"C\.?\s?B\.?\s?I\b", r"LOKAYUKT", r"E\.?O\.?W", r"TRIBUNAL", r"COMMISSION", r"REGISTRAR",
    r"SUPERINTENDENT", r"TEHSILDAR", r"PANCHAYAT", r"RAILWAY", r"MANDAL", r"MANDI",
    r"CORPORATION", r"COUNCIL", r"ESTATE OFFICER", r"S\.?D\.?M\b", r"S\.?D\.?O\b", r"VIDHAN SABHA",
    r"PRADHAN", r"MUKHYA", r"KARYALAYA", r"ADHIKARI", r"SANRAKSHAK", r"NIGAM", r"N\.?G\.?T",
    r"AIIMS", r"HOSPITAL", r"UNIVERSITY", r"VISHWAVIDYALAYA", r"INCOME TAX", r"CUSTOMS",
    r"EXCISE", r"COMMERCIAL TAX", r"ELECTRICITY", r"VIDYUT", r"POLLUTION",
)
# An organisation (not a person) when its name contains one of these.
ORG_WORDS = (
    r"LIMITED", r"\bLTD\b", r"PVT", r"PRIVATE", r"COMPANY", r"\bCO\.", r"SOCIETY", r"SAMITI",
    r"FORUM", r"ASSOCIATION", r"SANGH", r"SANGATHAN", r"TRUST", r"FEDERATION", r"UNION\b",
    r"COLLEGE", r"INSTITUTE", r"SCHOOL", r"ACADEMY", r"BANK", r"FOUNDATION", r"CLUB",
    r"COOP", r"CO-OP", r"SAHAKARI", r"HOUSING", r"BUILDERS", r"DEVELOPERS", r"COLONIZERS",
    r"INDUSTRIES", r"ENTERPRISES", r"HOTELS?", r"RESEARCH CENT", r"CHAMBER", r"COUNCIL",
)
_PUBLIC_RE = re.compile("|".join(PUBLIC_WORDS), re.IGNORECASE)
_ORG_RE = re.compile("|".join(ORG_WORDS), re.IGNORECASE)

# "BHOPAL" as a place: a whole word, not followed by a word that makes it a person's name.
_NAME_AFTER = (
    "SINGH", "PRASAD", "LAL", "DAS", "RAM", "CHAND", "KUMAR", "SAHU", "YADAV", "PATEL",
    "SHARMA", "RAO", "GIRI", "NATH", "DEV", "BAI", "DAN", "SHANKAR", "PURI", "MEENA",
)
_BHOPAL_RE = re.compile(rf"\bBHOPAL\b(?!\s+(?:{'|'.join(_NAME_AFTER)})\b)", re.IGNORECASE)
CITY_NAME = "Bhopal"

# Sexual offences: IPC/BNS sections and words. Leans towards over-hiding.
_SENSITIVE_RE = re.compile(
    r"\b(?:(?:sections?|secs?\.?|u/s\.?|s\.)\s*(?:\d+[A-Z]?\s*[,/&]\s*)*(?:376[A-E]?|354[A-D]?|509|366|6[34]|65)\b"
    r"|(?:376[A-E]?|354[A-D]?|509)\s*(?:of\s*(?:the\s*)?)?(?:IPC|I\.P\.C|BNS)"
    r"|POCSO|PROTECTION OF CHILDREN FROM SEXUAL|rape[ds]?|raping|rapist|gang-?rape|molest\w*|"
    r"sexual\w*|outraging|modesty|prosecutrix|victim girl|minor girl)\b|दुष्कर्म|बलात्कार|पॉक्सो",
    re.IGNORECASE,
)
# Titles whose parties are private persons on both sides (family disputes) are never
# kept, even if an organisation word slips in; these words mark family cases.
_FAMILY_RE = re.compile(r"\b(divorce|maintenance|custody|matrimonial|guardian)\b", re.IGNORECASE)

_TITLE_RE = re.compile(r"^\s*(?P<ref>[A-Z][A-Z.()\-]*/\d+/\d{4})\s+of\s+(?P<a>.*?)\s+Vs\.?\s+(?P<b>.*?)\s*$",
                       re.IGNORECASE | re.DOTALL)


@dataclass
class CourtRecord:
    external_id: str
    case_ref: str | None
    case_kind: str | None
    bench: str
    title_public: str | None
    parties_public: list[dict] = field(default_factory=list)
    city_evidence: str | None = None
    outcome: str | None = None
    event_date: date | None = None
    filed_on: date | None = None
    url: str | None = None
    cnr: str | None = None
    sensitive: str | None = None


def party_kind(name: str) -> str:
    """'public', 'organisation' or 'person'."""
    if _PUBLIC_RE.search(name):
        return "public"
    if _ORG_RE.search(name):
        return "organisation"
    return "person"


# "X SOCIETY THROUGH ITS SECRETARY RAJESH ..." names a person after "through": cut it.
_THROUGH_RE = re.compile(r"[\s,(]+(?:THROUGH|THROUGHT|TROUGH|THRU|THR\.?|BY ITS|REP\.? BY)\b.*$", re.IGNORECASE)


def _clean_party(name: str) -> str:
    name = _THROUGH_RE.sub("", re.sub(r"\s+", " ", name)).strip(" ,.&(")
    return re.sub(r"\s*&\s*ORS\.?$|\s+AND OTHERS$", "", name, flags=re.IGNORECASE)


def _parse_date(value) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    for fmt in ("%d-%m-%Y", "%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(str(value).strip(), fmt).date()
        except ValueError:
            continue
    return None


def to_record(row: dict, bench: str, year: int) -> CourtRecord | None:
    """Turn one dataset row into a publishable record, or None if it is not for the archive."""
    title = (row.get("title") or "").strip()
    first_line = (row.get("description") or "").strip()
    m = _TITLE_RE.match(title)
    if not m:
        return None
    ref, raw_a, raw_b = m.group("ref").upper(), m.group("a"), m.group("b")
    a, b = _clean_party(raw_a), _clean_party(raw_b)

    # Tied to the city only through a public body or organisation, never a private person.
    # Checked on the full party text ("STATE OF MP THROUGH POLICE STATION ..., BHOPAL").
    evidence = None
    for raw, party in ((raw_a, a), (raw_b, b)):
        if party_kind(raw) != "person" and _BHOPAL_RE.search(raw):
            evidence = party
            break
    if evidence is None:
        return None
    if _FAMILY_RE.search(title + " " + first_line):
        return None

    pdf = (row.get("pdf_link") or "").strip()
    cnr = (row.get("cnr") or "").strip() or None
    decided = _parse_date(row.get("decision_date"))
    external_id = pdf or f"{cnr}:{decided}"
    file_name = pdf.rsplit("/", 1)[-1] if pdf else None
    url = f"{BUCKET}/data/pdf/year={year}/court={COURT}/bench={bench}/{file_name}" if file_name else None
    kind = CASE_KINDS.get(ref.split("/", 1)[0])
    rec = CourtRecord(
        external_id=external_id, case_ref=ref, case_kind=kind, bench=BENCHES.get(bench, bench),
        title_public=None, city_evidence=evidence,
        outcome=(row.get("disposal_nature") or "").strip() or None,
        event_date=decided, filed_on=_parse_date(row.get("date_of_registration")),
        url=url, cnr=cnr,
    )
    # The case number is left out: "WP/509/2017" is not section 509.
    hit = _SENSITIVE_RE.search(m.group("a") + " " + m.group("b") + " " + first_line)
    if hit:
        rec.sensitive = f"rule:sexual-offence-words matched '{hit.group(0)}'"
        rec.city_evidence = CITY_NAME  # do not keep party names for hidden records
        return rec
    rec.parties_public = [
        {"role": role, "name": clean, "kind": party_kind(raw)}
        for role, raw, clean in (("petitioner", raw_a, a), ("respondent", raw_b, b)) if party_kind(raw) != "person"
    ]
    name = lambda raw, clean: clean if party_kind(raw) != "person" else "a private party"  # noqa: E731
    rec.title_public = f"{name(raw_a, a)} vs {name(raw_b, b)}"
    return rec


def parquet_url(year: int, bench: str) -> str:
    return f"{BUCKET}/metadata/parquet/year={year}/court={COURT}/bench={bench}/metadata.parquet"


COLUMNS = ["title", "description", "pdf_link", "cnr", "date_of_registration",
           "decision_date", "disposal_nature"]


def read_rows(content: bytes) -> list[dict]:
    import pyarrow.parquet as pq  # imported here: only the archive job needs it

    table = pq.read_table(io.BytesIO(content), columns=COLUMNS)
    return table.to_pylist()


def _upsert(conn: psycopg.Connection, source_id: int, city_id: int, rec: CourtRecord) -> bool:
    cur = conn.execute(
        """
        INSERT INTO archive_records (source_id, external_id, record_type, city_id, city_evidence,
            case_ref, case_kind, court, bench, title_public, parties_public, outcome,
            event_date, filed_on, url, cnr, sensitive)
        VALUES (%s, %s, 'court_order', %s, %s, %s, %s, 'High Court of Madhya Pradesh', %s, %s,
                %s::jsonb, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (source_id, external_id) DO UPDATE SET
            title_public = EXCLUDED.title_public, parties_public = EXCLUDED.parties_public,
            outcome = EXCLUDED.outcome, sensitive = EXCLUDED.sensitive,
            city_evidence = EXCLUDED.city_evidence, url = EXCLUDED.url
        RETURNING (xmax = 0)
        """,
        (source_id, rec.external_id, city_id, rec.city_evidence, rec.case_ref, rec.case_kind,
         rec.bench, rec.title_public, psycopg.types.json.Json(rec.parties_public), rec.outcome,
         rec.event_date, rec.filed_on, rec.url, rec.cnr, rec.sensitive),
    )
    return bool(cur.fetchone()[0])


def collect(conn: psycopg.Connection, fetcher: Fetcher, years: list[int],
            benches: list[str] | None = None, log=print) -> dict:
    """Download one parquet file per year and bench, keep Bhopal records. Idempotent."""
    source_id = conn.execute("SELECT id FROM sources WHERE slug = %s", (SOURCE_SLUG,)).fetchone()[0]
    city_id = conn.execute("SELECT id FROM places WHERE level = 'city' AND name = %s",
                           (CITY_NAME,)).fetchone()[0]
    totals = {"files": 0, "rows": 0, "kept": 0, "new": 0, "hidden": 0, "missing": 0}
    for year in years:
        for bench in benches or list(BENCHES):
            url = parquet_url(year, bench)
            run_id = conn.execute("INSERT INTO fetch_runs (source_id) VALUES (%s) RETURNING id",
                                  (source_id,)).fetchone()[0]
            seen = new = 0
            error = None
            status = None
            try:
                resp = fetcher.get(url)
                status = resp.status
                if resp.status in (403, 404):  # no file for that year and bench
                    totals["missing"] += 1
                elif resp.status != 200:
                    error = f"HTTP {resp.status}"
                else:
                    rows = read_rows(resp.content)
                    seen = len(rows)
                    for row in rows:
                        rec = to_record(row, bench, year)
                        if rec is None:
                            continue
                        totals["kept"] += 1
                        totals["hidden"] += rec.sensitive is not None
                        new += _upsert(conn, source_id, city_id, rec)
                    totals["files"] += 1
            except Exception as exc:  # one bad file must not stop the backfill
                conn.rollback()
                error = f"{type(exc).__name__}: {exc}"[:500]
            conn.execute(
                """UPDATE fetch_runs SET finished_at = now(), http_status = %s, items_seen = %s,
                          items_new = %s, error = %s WHERE id = %s""",
                (status, seen, new, error, run_id),
            )
            conn.commit()
            totals["rows"] += seen
            totals["new"] += new
            log(f"{year} {bench}: {seen} orders read, {new} new Bhopal records" + (f", ERROR {error}" if error else ""))
    return totals
