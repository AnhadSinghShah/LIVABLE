from livable.topics import TOPICS, label_topics


def _doc(conn, url, title, lang="hi"):
    sid = conn.execute("SELECT id FROM sources WHERE slug = 'naidunia-news-sitemap'").fetchone()[0]
    return conn.execute(
        "INSERT INTO documents (source_id, url, title, language, published_at) VALUES (%s, %s, %s, %s, now()) RETURNING id",
        (sid, url, title, lang),
    ).fetchone()[0]


def _topics(conn, doc):
    return dict(conn.execute(
        "SELECT value, reason FROM labels WHERE document_id = %s AND kind = 'category'", (doc,)).fetchall())


def test_hindi_and_english_topics_with_reasons(conn):
    lake = _doc(conn, "https://x.test/1", "सिंथेटिक: बड़ा तालाब में सीवेज का पानी, नगर निगम चुप")
    eng = _doc(conn, "https://x.test/2", "SYNTHETIC: Landslide blocks road near Dehradun", "en")
    none = _doc(conn, "https://x.test/3", "SYNTHETIC: The Land of Lemurs", "en")
    added = label_topics(conn)
    t = _topics(conn, lake)
    assert set(t) == {"lakes_rivers", "water_sanitation", "civic_governance"}
    assert "तालाब" in t["lakes_rivers"] or "बड़ा तालाब" in t["lakes_rivers"]
    assert set(_topics(conn, eng)) == {"disaster_weather", "roads_transport"}
    assert _topics(conn, none) == {}
    assert added == 5 and label_topics(conn) == 0


def test_english_words_are_whole_words(conn):
    d = _doc(conn, "https://x.test/4", "SYNTHETIC: Brainstorm on ukraine train schedules", "en")
    label_topics(conn)
    assert "disaster_weather" not in _topics(conn, d)  # 'rain' inside other words


def test_topics_reach_public_search(conn):
    _doc(conn, "https://x.test/5", "सिंथेटिक: भोपाल में कचरा नहीं उठा")
    label_topics(conn)
    rows = conn.execute("SELECT title FROM search_documents(topic => 'waste_cleanliness')").fetchall()
    assert len(rows) == 1


def test_topic_names_are_stable_identifiers():
    assert all(name.replace("_", "").isalpha() and name.islower() for name in TOPICS)
