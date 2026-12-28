import json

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
    conn.execute("DROP FUNCTION IF EXISTS search_documents(text, text, text, text, date, date, int, int, text)")
    conn.execute((DEFAULT_MIGRATIONS_DIR / "0010_lock_down_public_access.sql").read_text()
                 .replace("ALTER FUNCTION search_documents(text, text, text, text, date, date, int, int)\n    SECURITY DEFINER SET search_path = public, pg_temp;", "")
                 .replace("CREATE FUNCTION latest_air_quality", "CREATE OR REPLACE FUNCTION latest_air_quality")
                 .replace("CREATE FUNCTION air_quality_series", "CREATE OR REPLACE FUNCTION air_quality_series")
                 .replace("CREATE OR REPLACE VIEW public_documents_safe", "CREATE OR REPLACE VIEW public_documents_safe"))
    for later in ("0013_search_language_filter.sql", "0014_english_view_includes_translations.sql"):  # migrations that replace public functions
        conn.execute((DEFAULT_MIGRATIONS_DIR / later).read_text())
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


def test_anon_can_filter_search_by_language(anon):
    sid = anon.execute("SELECT id FROM sources WHERE slug = 'fpj-news-sitemap'").fetchone()[0]
    anon.execute("INSERT INTO documents (source_id, url, title, language, published_at) VALUES "
                 "(%s, 'https://x.test/en', 'SYNTHETIC english item', 'en', now()), "
                 "(%s, 'https://x.test/hi', 'सिंथेटिक हिंदी', 'hi', now())", (sid, sid))
    anon.commit()
    assert _as_anon(anon, "SELECT title FROM search_documents(lang => 'en')") == [("SYNTHETIC english item",)]
    assert _as_anon(anon, "SELECT title FROM search_documents(lang => 'hi')") == [("सिंथेटिक हिंदी",)]
    assert len(_as_anon(anon, "SELECT title FROM search_documents()")) == 2
    assert len(_as_anon(anon, "SELECT title FROM search_documents(lang => '')")) == 2


def test_tighten_public_role(anon):
    """0020: anon keeps the website's functions, loses internal helpers and spatial_ref_sys writes."""
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    anon.execute("GRANT INSERT, UPDATE, DELETE ON public.spatial_ref_sys TO anon")
    anon.execute("GRANT EXECUTE ON FUNCTION place_city(bigint) TO PUBLIC")
    anon.execute((DEFAULT_MIGRATIONS_DIR / "0020_tighten_public_role.sql").read_text())
    anon.commit()
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "DELETE FROM spatial_ref_sys WHERE srid = -1")
    assert _as_anon(anon, "SELECT count(*) >= 0 FROM spatial_ref_sys WHERE srid = 4326") == [(True,)]
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "SELECT place_city(1)")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "SELECT * FROM current_verification(1)")
    # the website's functions still work, including the internal helpers they call
    assert _as_anon(anon, "SELECT count(*) FROM search_documents(city => 'Bhopal')") == [(0,)]
    assert _as_anon(anon, "SELECT count(*) FROM story_details(ARRAY[1]::bigint[])") == [(0,)]
    assert _as_anon(anon, "SELECT count(*) FROM public_corrections()") == [(0,)]
    assert _as_anon(anon, "SELECT count(*) >= 0 FROM archive_coverage('Bhopal')") == [(True,)]


def test_around_count_only_adds(anon):
    """0022: the public key can add one to a count and cannot read, empty or stuff the table."""
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    anon.execute("DROP FUNCTION around_count(text, text, text, text); DROP TABLE around_counts")
    anon.execute((DEFAULT_MIGRATIONS_DIR / "0022_around_counts.sql").read_text())
    anon.commit()
    for _ in range(2):
        _as_anon(anon, "SELECT around_count('bhopal', 'water', '155304', 'failed')")
    anon.commit()
    assert anon.execute("SELECT city, need, number, kind, n FROM around_counts").fetchall() == [("bhopal", "water", "155304", "failed", 2)]
    for sql in ("SELECT * FROM around_counts", "DELETE FROM around_counts RETURNING 1"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            _as_anon(anon, sql)
    for bad in (("bhopal", "water", "my name", "call"), ("bhopal", "water", "155304", "visited"), ("bhopal", "I typed this", "155304", "call")):
        with pytest.raises(psycopg.errors.CheckViolation):
            _as_anon(anon, "SELECT around_count(%s, %s, %s, %s)", bad)
    anon.execute("INSERT INTO around_counts (city, need, number, kind) SELECT 'bhopal', 'water', (1000 + i)::text, 'call' FROM generate_series(1, 999) i")
    anon.commit()
    _as_anon(anon, "SELECT around_count('bhopal', 'water', '999999', 'call')")
    assert anon.execute("SELECT count(*) FROM around_counts").fetchone() == (1000,)


def test_around_count_limits_each_connection(anon):
    """0025: one connection counts 3 times per number and kind and 20 times a day; its address is never stored."""
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    anon.execute("DROP FUNCTION around_count(text, text, text, text), around_allow(date, text); DROP TABLE around_counts, around_seen, around_salt")
    for name in ("0022_around_counts.sql", "0025_around_count_limit.sql"):
        anon.execute((DEFAULT_MIGRATIONS_DIR / name).read_text())
    anon.commit()

    def tap(headers, number="155304", kind="failed", times=1):
        for _ in range(times):
            anon.execute("SELECT set_config('request.headers', %s, true)", (json.dumps(headers),))
            _as_anon(anon, "SELECT around_count('bhopal', 'water', %s, %s)", (number, kind))
            anon.commit()  # also ends the borrowed role

    def total(where="true"):
        return anon.execute(f"SELECT coalesce(sum(n), 0) FROM around_counts WHERE {where}").fetchone()[0]

    tap({"cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1"}, times=10)
    tap({"cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "2.2.2.2"})  # a typed-in address changes nothing
    assert total() == 3
    tap({"cf-connecting-ip": "203.0.113.7"}, kind="worked")  # another answer still counts
    tap({"cf-connecting-ip": "203.0.113.8"})  # so does another connection
    assert total() == 5
    for i in range(5):  # one home's IPv6 addresses are one connection
        tap({"cf-connecting-ip": f"2001:db8:0:1::{i + 1}"}, number="1912")
    for i in range(5):  # without Cloudflare's header, only the proxy's own entry is believed
        tap({"x-forwarded-for": f"9.9.9.{i}, 203.0.113.9"}, number="181")
    tap({}, number="112", times=5)
    assert (total("number = '1912'"), total("number = '181'"), total("number = '112'")) == (3, 3, 3)
    for i in range(30):
        tap({"cf-connecting-ip": "203.0.113.10"}, number=str(5000 + i))
    assert total("number LIKE '50__'") == 20

    for sql in ("SELECT * FROM around_seen", "SELECT * FROM around_salt", "SELECT around_allow(current_date, 'x')"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            _as_anon(anon, sql)
    assert "203.0.113" not in str(anon.execute("SELECT * FROM around_seen").fetchall())
    anon.execute("UPDATE around_seen SET day = day - 1; UPDATE around_salt SET day = day - 1")
    anon.commit()
    tap({"cf-connecting-ip": "203.0.113.7"})  # a new day: counted again, and yesterday's traces are gone
    assert total() == 5 + 9 + 20 + 1
    assert anon.execute("SELECT count(DISTINCT day), count(*) FROM around_seen").fetchone() == (1, 2)
    assert anon.execute("SELECT count(*) FROM around_salt").fetchone() == (1,)


def test_around_use_only_adds_and_hides_small_samples(anon):
    """0024: the public key adds to four totals, reads only the answer rate, and only from 100 searches."""
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    anon.execute("DROP FUNCTION around_use_add(text, text); DROP FUNCTION around_rate(text); DROP TABLE around_use")
    anon.execute((DEFAULT_MIGRATIONS_DIR / "0024_around_use.sql").read_text())
    anon.commit()
    for kind in ("answered", "answered", "missed", "first"):
        _as_anon(anon, "SELECT around_use_add('bhopal', %s)", (kind,))
    anon.commit()
    assert _as_anon(anon, "SELECT * FROM around_rate('bhopal')") == []
    for sql in ("SELECT * FROM around_use", "DELETE FROM around_use RETURNING 1"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            _as_anon(anon, sql)
    for bad in (("bhopal", "I typed this"), ("paris", "answered")):
        with pytest.raises(psycopg.errors.CheckViolation):
            _as_anon(anon, "SELECT around_use_add(%s, %s)", bad)
    anon.execute("UPDATE around_use SET n = 97 WHERE kind = 'answered'")
    anon.execute("INSERT INTO around_use (day, city, kind, n) VALUES (current_date - 40, 'bhopal', 'missed', 500)")
    anon.commit()
    assert _as_anon(anon, "SELECT * FROM around_rate('bhopal')") == []  # 98 searches, and old ones do not count
    _as_anon(anon, "SELECT around_use_add('bhopal', 'missed')")
    _as_anon(anon, "SELECT around_use_add('bhopal', 'missed')")
    anon.commit()
    assert _as_anon(anon, "SELECT * FROM around_rate('bhopal')") == [(97, 100)]


def test_partner_count_only_adds_and_never_for_an_emergency(anon):
    """0040: totals for a paid space. No reading, no lead, no emergency or hospital, and 3 a day from one connection."""
    from livable.migrate import DEFAULT_MIGRATIONS_DIR
    anon.execute("DROP FUNCTION partner_count(text, text, text); DROP TABLE partner_counts")
    anon.execute((DEFAULT_MIGRATIONS_DIR / "0040_partner_counts.sql").read_text())
    anon.commit()

    def add(*what, ip="203.0.113.7"):
        anon.execute("SELECT set_config('request.headers', %s, true)", (json.dumps({"cf-connecting-ip": ip}),))
        _as_anon(anon, "SELECT partner_count(%s, %s, %s)", what)
        anon.commit()

    for _ in range(5):
        add("test-lab", "planned_care", "call")
    add("test-lab", "planned_care", "call", ip="203.0.113.8")
    assert anon.execute("SELECT partner, place, kind, n FROM partner_counts").fetchall() == [("test-lab", "planned_care", "call", 4)]
    for bad in (("test-lab", "emergency", "call"), ("test-lab", "hospital", "call"), ("test-lab", "water", "lead"), ("A Name", "water", "call")):
        with pytest.raises(psycopg.errors.CheckViolation):
            add(*bad)
        anon.rollback()
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        _as_anon(anon, "SELECT * FROM partner_counts")
    anon.execute("INSERT INTO partner_counts SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date, 'made-up-' || i, 'water', 'call' FROM generate_series(1, 199) i")
    anon.commit()
    add("one-more", "water", "call")
    add("test-lab", "planned_care", "call", ip="203.0.113.9")  # a partner already counted today still is
    assert anon.execute("SELECT count(*), max(n) FROM partner_counts").fetchone() == (200, 5)
