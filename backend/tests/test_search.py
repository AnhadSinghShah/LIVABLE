from datetime import datetime, timezone


def _doc(conn, url, title, published, language="en", source="fpj-news-sitemap", **kw):
    sid = conn.execute("SELECT id FROM sources WHERE slug = %s", (source,)).fetchone()[0]
    return conn.execute(
        """INSERT INTO documents (source_id, url, title, language, published_at, source_seen_at, publisher)
           VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id""",
        (sid, url, title, language, published, kw.get("seen"), kw.get("publisher")),
    ).fetchone()[0]


def _city(conn, name):
    return conn.execute("SELECT id FROM places WHERE name = %s AND level = 'city'", (name,)).fetchone()[0]


def _search(conn, **kw):
    cols = [c for c in ("q", "city", "topic", "label", "date_from", "date_to", "lim", "off") if c in kw]
    args = ", ".join(f"{c} => %({c})s" for c in cols)
    cur = conn.execute(f"SELECT * FROM search_documents({args})", kw)
    names = [d.name for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def setup_docs(conn):
    t = lambda d: datetime(2026, 12, d, 10, tzinfo=timezone.utc)
    a = _doc(conn, "https://x.test/a", "SYNTHETIC drain overflow near market", t(10), publisher="Free Press Journal")
    b = _doc(conn, "https://x.test/b", "SYNTHETIC lake cleanup announced", t(12))
    c = _doc(conn, "https://x.test/c", "सिंथेटिक नाला सफाई", None, language="hi",
             source="gdelt-doc", seen=t(13), publisher="example-hindi.test")
    ward = conn.execute(
        "INSERT INTO places (name, level, parent_id) VALUES ('SYNTHETIC Ward 1', 'ward', %s) RETURNING id",
        (_city(conn, "Bhopal"),),
    ).fetchone()[0]
    conn.execute("INSERT INTO document_places VALUES (%s, %s, 'ward', 'rule', 0.9, 'Ward 1')", (a, ward))
    conn.execute("INSERT INTO document_places VALUES (%s, %s, 'city', 'rule', 0.9, 'Dehradun')", (b, _city(conn, "Dehradun")))
    conn.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'category', 'water_sanitation', 'rule:test')", (a,))
    conn.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'verification', 'independently_reported', 'rule:test')", (a,))
    conn.execute("INSERT INTO document_translations (document_id, target_lang, title, method) VALUES (%s, 'en', 'SYNTHETIC drain cleaning', 'llm:test')", (c,))
    return a, b, c


def test_newest_first_with_total(conn):
    a, b, c = setup_docs(conn)
    rows = _search(conn)
    assert [r["id"] for r in rows] == [c, b, a]
    assert rows[0]["total_count"] == 3
    # Hindi item: ordered by GDELT's seen time, but never labelled as published
    assert rows[0]["published_at"] is None and rows[0]["sort_date"] is not None


def test_word_search_and_translation_search(conn):
    a, b, c = setup_docs(conn)
    assert [r["id"] for r in _search(conn, q="drain")] == [c, a]  # c matches via its English translation
    assert [r["id"] for r in _search(conn, q="नाला")] == [c]


def test_city_filter_follows_ward_to_city(conn):
    a, b, c = setup_docs(conn)
    assert [r["id"] for r in _search(conn, city="Bhopal")] == [a]
    assert [r["id"] for r in _search(conn, city="Dehradun")] == [b]


def test_topic_label_and_date_filters(conn):
    a, b, c = setup_docs(conn)
    assert [r["id"] for r in _search(conn, topic="water_sanitation")] == [a]
    assert [r["id"] for r in _search(conn, label="independently_reported")] == [a]
    assert [r["id"] for r in _search(conn, date_from="2026-12-11", date_to="2026-12-12")] == [b]


def test_paging_is_capped(conn):
    setup_docs(conn)
    assert len(_search(conn, lim=1)) == 1
    assert len(_search(conn, lim=1, off=1)) == 1
    assert len(_search(conn, lim=10000)) == 3  # capped at 100, only 3 exist


def test_result_carries_credit_and_evidence(conn):
    a, b, c = setup_docs(conn)
    row = _search(conn, city="Bhopal")[0]
    assert row["publisher"] == "Free Press Journal"
    assert row["collected_via"] == "Free Press Journal news sitemap"
    assert row["places"] == [{"name": "SYNTHETIC Ward 1", "level": "ward", "precision": "ward", "evidence": "Ward 1"}]
    hindi = _search(conn, q="नाला")[0]
    assert hindi["publisher"] == "example-hindi.test"
    assert hindi["title_en_method"] == "llm:test"


def _similar(conn, q, **kw):
    cols = ["q"] + [c for c in ("city", "topic", "lang", "lim") if c in kw]
    args = ", ".join(f"{c} => %({c})s" for c in cols)
    cur = conn.execute(f"SELECT * FROM search_similar({args})", {"q": q, **kw})
    names = [d.name for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def test_similar_spelling_finds_typos_not_gibberish(conn):
    a, b, c = setup_docs(conn)
    assert [r["id"] for r in _similar(conn, "drian overflow")] == [a]  # typo in "drain"
    assert _similar(conn, "cleanup")[0]["id"] == b  # best match first
    assert c in {r["id"] for r in _similar(conn, "drain cleanin")}  # via the English translation
    assert _similar(conn, "oihibibn") == []
    assert _similar(conn, "ab") == []  # too short to compare
    assert [r["id"] for r in _similar(conn, "drian overflow", city="Dehradun")] == []
    assert 0.5 <= _similar(conn, "drian overflow")[0]["similarity"] <= 1
