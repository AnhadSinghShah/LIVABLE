import shutil

import psycopg
import pytest

from livable.migrate import DEFAULT_MIGRATIONS_DIR, apply_migrations


def test_migrations_are_idempotent(conn):
    assert apply_migrations(conn) == []


def test_extensions_enabled(conn):
    names = {r[0] for r in conn.execute("SELECT extname FROM pg_extension")}
    assert {"postgis", "vector"} <= names


def test_core_tables_exist(conn):
    tables = {
        r[0]
        for r in conn.execute(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
        )
    }
    expected = {
        "sources", "fetch_runs", "raw_snapshots", "documents", "document_translations",
        "places", "document_places", "labels", "aq_stations", "aq_readings",
        "tenders", "record_history",
    }
    assert expected <= tables


def test_launch_cities_seeded_without_invented_geometry(conn):
    rows = conn.execute(
        "SELECT name, geom IS NULL FROM places WHERE level = 'city' ORDER BY name"
    ).fetchall()
    assert rows == [("Bengaluru", True), ("Bhopal", True), ("Dehradun", True), ("Delhi", True), ("Lucknow", True), ("Mumbai", True)]


LIVE_TESTED = {
    "fpj-news-sitemap", "gdelt-doc", "openaq",
    "patrika-news-sitemap", "naidunia-news-sitemap", "amarujala-news-sitemap",
    "jagran-news-sitemap", "garhwalpost-rss", "hindustantimes-news-sitemap", "openaq-metros",
    # live-tested 2026-12-24 with scripts/adapter_smoke.py
    "navbharattimes-news-sitemap", "timesofindia-news-sitemap", "livehindustan-news-sitemap",
    "aajtak-news-sitemap", "lalluram-news-sitemap", "ibc24-news-sitemap",
    "navbharatlive-news-sitemap", "rajexpress-news-sitemap", "pioneeredge-rss",
    "mphc-orders-open-data",  # live-tested 2026-12-16: 650,724 orders read, 1,224 kept
}


def test_every_source_has_a_licence_and_only_live_tested_ones_are_active(conn):
    rows = conn.execute("SELECT slug, licence, active FROM sources").fetchall()
    assert len(rows) >= 9
    for slug, licence, active in rows:
        assert licence.strip(), slug
        assert active is (slug in LIVE_TESTED), f"{slug}: only live-tested sources may be active"


def _insert_document(conn, url="https://example.org/a"):
    source_id = conn.execute("SELECT id FROM sources WHERE slug = 'gdelt-doc'").fetchone()[0]
    return conn.execute(
        "INSERT INTO documents (source_id, url, title, language) VALUES (%s, %s, 'Test', 'en') RETURNING id",
        (source_id, url),
    ).fetchone()[0]


def test_document_urls_are_unique(conn):
    _insert_document(conn)
    with pytest.raises(psycopg.errors.UniqueViolation):
        _insert_document(conn)


def test_unknown_verification_label_is_rejected(conn):
    doc_id = _insert_document(conn)
    conn.execute(
        "INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'verification', 'officially_reported', 'rule:test')",
        (doc_id,),
    )
    with pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(
            "INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'verification', 'probably_true', 'rule:test')",
            (doc_id,),
        )


def test_place_link_requires_evidence(conn):
    doc_id = _insert_document(conn)
    place_id = conn.execute("SELECT id FROM places WHERE name = 'Bhopal'").fetchone()[0]
    with pytest.raises(psycopg.errors.NotNullViolation):
        conn.execute(
            "INSERT INTO document_places (document_id, place_id, precision, method) VALUES (%s, %s, 'city', 'rule')",
            (doc_id, place_id),
        )


def test_edited_applied_migration_is_detected(conn, tmp_path):
    for f in DEFAULT_MIGRATIONS_DIR.glob("*.sql"):
        shutil.copy(f, tmp_path / f.name)
    first = sorted(tmp_path.glob("*.sql"))[0]
    first.write_text(first.read_text() + "\n-- edited\n")
    with pytest.raises(RuntimeError, match="changed after it was applied"):
        apply_migrations(conn, tmp_path)
