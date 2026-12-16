"""City archive: court orders from the open MP High Court dataset. Synthetic rows only."""

import io
from datetime import datetime

import psycopg
import pytest

from livable.archive import courts
from livable.fetch import Response
from test_security import _as_anon as as_anon, anon  # noqa: F401  (fixture)

pa = pytest.importorskip("pyarrow")
pq = pytest.importorskip("pyarrow.parquet")


def row(title, description="", pdf="court/cnrorders/mphc_db_jbp/orders/MPHC0100000012014_1_2014-03-12.pdf",
        decided=datetime(2014, 3, 12), disposal="Dismissed"):
    return {"title": title, "description": description, "pdf_link": pdf, "cnr": "MPHC010000012014",
            "date_of_registration": "26-08-2013", "decision_date": decided, "disposal_nature": disposal}


def test_public_body_in_bhopal_is_kept_and_private_person_is_not_named():
    rec = courts.to_record(row("WP/1/2014 of RAMESH KUMAR Vs MUNICIPAL CORPORATION BHOPAL"), "mphc_db_jbp", 2014)
    assert rec is not None and rec.sensitive is None
    assert rec.title_public == "a private party vs MUNICIPAL CORPORATION BHOPAL"
    assert "RAMESH" not in str(rec.parties_public)
    assert rec.case_kind == "Writ petition" and rec.case_ref == "WP/1/2014"
    assert str(rec.event_date) == "2014-03-12" and str(rec.filed_on) == "2013-08-26"
    assert rec.url.endswith("/data/pdf/year=2014/court=23_23/bench=mphc_db_jbp/MPHC0100000012014_1_2014-03-12.pdf")


def test_person_named_bhopal_or_private_address_does_not_count():
    assert courts.to_record(row("SA/9/2008 of BABOOLAL Vs BHOPAL SINGH"), "mphc_db_jbp", 2014) is None
    assert courts.to_record(row("WP/4/2014 of JOLE SINGH ADIVASI BHOPAL Vs THE STATE OF MADHYA PRADESH"),
                            "mphc_db_jbp", 2014) is None
    assert courts.to_record(row("WP/5/2014 of A Vs COLLECTOR INDORE"), "mphc_db_ind", 2014) is None


def test_organisations_are_named():
    rec = courts.to_record(row("WP/2/2014 of BHOPAL CITIZENS FORUM Vs THE STATE OF MADHYA PRADESH"), "mphc_db_jbp", 2014)
    assert rec.title_public == "BHOPAL CITIZENS FORUM vs THE STATE OF MADHYA PRADESH"
    assert {p["kind"] for p in rec.parties_public} == {"organisation", "public"}


def test_sexual_offence_orders_keep_no_title_or_party():
    rec = courts.to_record(row("CRA/3/2014 of SOMEONE Vs STATION HOUSE OFFICER POLICE STATION BHOPAL",
                               "appeal under section 376 IPC"), "mphc_db_jbp", 2014)
    assert rec.sensitive and rec.title_public is None and rec.parties_public == []
    assert "SOMEONE" not in (rec.city_evidence or "")


def test_family_cases_are_not_kept():
    assert courts.to_record(row("FA/7/2014 of X Vs BHOPAL CO-OPERATIVE BANK", "maintenance under section 125"),
                            "mphc_db_jbp", 2014) is None


class ParquetFetcher:
    def __init__(self, rows):
        buf = io.BytesIO()
        pq.write_table(pa.Table.from_pylist(rows), buf)
        self.body = buf.getvalue()
        self.urls = []

    def get(self, url, headers=None):
        self.urls.append(url)
        if "bench=mphc_db_jbp" in url:
            return Response(url, 200, self.body, "application/octet-stream")
        return Response(url, 404, b"", None)


SYNTHETIC = [
    row("WP/1/2014 of RAMESH KUMAR Vs MUNICIPAL CORPORATION BHOPAL", pdf="a/1.pdf"),
    row("WP/2/2014 of BHOPAL CITIZENS FORUM Vs THE STATE OF MADHYA PRADESH", pdf="a/2.pdf", disposal="Allowed"),
    row("CRA/3/2014 of SOMEONE Vs POLICE STATION BHOPAL", "section 376", pdf="a/3.pdf"),
    row("SA/9/2008 of BABOOLAL Vs BHOPAL SINGH", pdf="a/4.pdf"),
]


def test_collect_is_idempotent_and_logs_runs(conn):
    f = ParquetFetcher(SYNTHETIC)
    t = courts.collect(conn, f, [2014], log=lambda *_: None)
    assert (t["kept"], t["new"], t["hidden"], t["missing"]) == (3, 3, 1, 2)
    t = courts.collect(conn, f, [2014], log=lambda *_: None)
    assert t["new"] == 0
    assert conn.execute("SELECT count(*) FROM archive_records").fetchone()[0] == 3
    assert conn.execute("SELECT count(*) FROM fetch_runs WHERE error IS NOT NULL").fetchone()[0] == 0


def test_sensitive_record_with_a_title_is_rejected_by_the_database(conn):
    sid = conn.execute("SELECT id FROM sources WHERE slug = %s", (courts.SOURCE_SLUG,)).fetchone()[0]
    with pytest.raises(psycopg.errors.CheckViolation):
        conn.execute("INSERT INTO archive_records (source_id, external_id, record_type, title_public, sensitive) "
                     "VALUES (%s, 'x', 'court_order', 'named', 'rule:test')", (sid,))


@pytest.fixture()
def anon_archive(anon):
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    sql = (DEFAULT_MIGRATIONS_DIR / "0018_city_archive.sql").read_text()
    anon.execute(sql[sql.index("REVOKE EXECUTE ON FUNCTION search_archive"):])  # grants, as a deploy would
    courts.collect(anon, ParquetFetcher(SYNTHETIC), [2014], log=lambda *_: None)
    anon.commit()
    return anon


def test_anon_search_archive_never_shows_sensitive_records(anon_archive):
    rows = as_anon(anon_archive, "SELECT title, outcome, total_count FROM search_archive(city => 'Bhopal', year_from => 2014, year_to => 2014)")
    titles = {r[0] for r in rows}
    assert titles == {"a private party vs MUNICIPAL CORPORATION BHOPAL",
                      "BHOPAL CITIZENS FORUM vs THE STATE OF MADHYA PRADESH"}
    assert as_anon(anon_archive, "SELECT title FROM search_archive(q => 'forum')") == [
        ("BHOPAL CITIZENS FORUM vs THE STATE OF MADHYA PRADESH",)]
    assert as_anon(anon_archive, "SELECT title FROM search_archive(year_from => 2015)") == []
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        as_anon(anon_archive, "SELECT * FROM archive_records")


def test_anon_coverage_counts_hidden_records_without_details(anon_archive):
    rows = as_anon(anon_archive, "SELECT kind, source_name, first_date, last_date, records FROM archive_coverage('Bhopal', 2014)")
    by = {(r[0], r[1] if r[0] != "archive" else "court"): r for r in rows}
    assert by[("archive", "court")][4] == 2
    assert str(by[("archive", "court")][2]) == "2014-03-12"
    assert by[("hidden", "archive")][4] == 1
    assert by[("hidden", "news")][4] == 0
    assert by[("news", None)][4] == 0


def test_people_named_after_through_are_cut_and_case_numbers_are_not_sections():
    rec = courts.to_record(row("WP/509/2017 of KRISHI VIKRETA SANGH BHOPAL THROUGH RAJESH MALAIYA Vs THE STATE OF MADHYA PRADESH"),
                           "mphc_db_jbp", 2017)
    assert rec.sensitive is None
    assert rec.title_public == "KRISHI VIKRETA SANGH BHOPAL vs THE STATE OF MADHYA PRADESH"
    assert "RAJESH" not in str(rec.parties_public)
