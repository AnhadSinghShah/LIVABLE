import psycopg
import pytest


@pytest.fixture()
def anon(conn):
    """Simulate the hosted provider's public role."""
    conn.execute("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF; END $$")
    conn.execute("GRANT USAGE ON SCHEMA public TO anon")
    conn.execute("GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO anon")  # provider-style broad default
    conn.execute("GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon")
    # Re-run the lock-down as a deployment would after the role exists.
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    conn.execute((DEFAULT_MIGRATIONS_DIR / "0010_lock_down_public_access.sql").read_text()
                 .replace("CREATE FUNCTION latest_air_quality", "CREATE OR REPLACE FUNCTION latest_air_quality")
                 .replace("CREATE FUNCTION air_quality_series", "CREATE OR REPLACE FUNCTION air_quality_series")
                 .replace("CREATE OR REPLACE VIEW public_documents_safe", "CREATE OR REPLACE VIEW public_documents_safe"))
    conn.commit()
    yield conn
    conn.rollback()
    conn.execute("RESET ROLE")


def _as_anon(conn, sql, params=None):
    with conn.transaction():
        conn.execute("SET LOCAL ROLE anon")
        return conn.execute(sql, params).fetchall()


def test_anon_cannot_read_tables(anon):
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "SELECT * FROM documents")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "SELECT * FROM sources")


def test_anon_cannot_write(anon):
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "INSERT INTO documents (source_id, url, title, language) VALUES (1, 'x', 'x', 'en')")


def test_anon_can_search_and_read_air_quality(anon):
    sid = anon.execute("SELECT id FROM sources WHERE slug = 'fpj-news-sitemap'").fetchone()[0]
    anon.execute("INSERT INTO documents (source_id, url, title, language, published_at) VALUES (%s, 'https://x.test/p', 'SYNTHETIC public item', 'en', now())", (sid,))
    anon.commit()
    rows = _as_anon(anon, "SELECT title FROM search_documents(q => 'public')")
    assert rows == [("SYNTHETIC public item",)]
    assert _as_anon(anon, "SELECT * FROM latest_air_quality('Bhopal')") == []
    assert _as_anon(anon, "SELECT * FROM air_quality_series('Bhopal', 'pm25', 24)") == []


def test_sensitive_items_never_in_public_search(anon):
    sid = anon.execute("SELECT id FROM sources WHERE slug = 'fpj-news-sitemap'").fetchone()[0]
    doc = anon.execute("INSERT INTO documents (source_id, url, title, language, published_at) VALUES (%s, 'https://x.test/s', 'SYNTHETIC sensitive item', 'en', now()) RETURNING id", (sid,)).fetchone()[0]
    anon.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'category', 'sensitive_sexual_violence', 'rule:test')", (doc,))
    anon.commit()
    assert _as_anon(anon, "SELECT title FROM search_documents(q => 'sensitive')") == []
