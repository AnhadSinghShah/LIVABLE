from livable.tagging import tag_city_mentions


def _doc(conn, url, title):
    sid = conn.execute("SELECT id FROM sources WHERE slug = 'gdelt-doc'").fetchone()[0]
    return conn.execute(
        "INSERT INTO documents (source_id, url, title, language) VALUES (%s, %s, %s, 'en') RETURNING id",
        (sid, url, title),
    ).fetchone()[0]


def test_tags_english_and_hindi_city_mentions_with_evidence(conn):
    a = _doc(conn, "https://x.test/1", "SYNTHETIC: police inspections in Bhopal")
    b = _doc(conn, "https://x.test/2", "सिंथेटिक: देहरादून में पेड़ कटाई")
    c = _doc(conn, "https://x.test/3", "SYNTHETIC: Chhatarpur district news")
    assert tag_city_mentions(conn) == 2
    rows = dict(conn.execute(
        """SELECT dp.document_id, (p.name, dp.precision, dp.evidence, dp.method)
             FROM document_places dp JOIN places p ON p.id = dp.place_id"""
    ).fetchall())
    assert rows[a] == ("Bhopal", "city", "Bhopal", "rule:title-mentions-city")
    assert rows[b] == ("Dehradun", "city", "देहरादून", "rule:title-mentions-city")
    assert c not in rows


def test_tagging_is_idempotent_and_feeds_city_search(conn):
    _doc(conn, "https://x.test/1", "SYNTHETIC: lake cleanup in bhopal")
    assert tag_city_mentions(conn) == 1
    assert tag_city_mentions(conn) == 0
    titles = [r[0] for r in conn.execute("SELECT title FROM search_documents(city => 'Bhopal')")]
    assert titles == ["SYNTHETIC: lake cleanup in bhopal"]
