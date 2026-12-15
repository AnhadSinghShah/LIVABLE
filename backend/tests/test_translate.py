from livable.translate import NLLB_METHOD as METHOD, pending, translate_pending


def _doc(conn, url, title, lang):
    sid = conn.execute("SELECT id FROM sources WHERE slug = 'naidunia-news-sitemap'").fetchone()[0]
    return conn.execute(
        "INSERT INTO documents (source_id, url, title, language, published_at) VALUES (%s, %s, %s, %s, now()) RETURNING id",
        (sid, url, title, lang),
    ).fetchone()[0]


def fake(titles):
    return [f"EN({t})" for t in titles]


def test_translates_only_untranslated_non_sensitive_hindi(conn):
    hi = _doc(conn, "https://x.test/1", "सिंथेटिक: भोपाल में सड़क", "hi")
    _doc(conn, "https://x.test/2", "SYNTHETIC english", "en")
    s = _doc(conn, "https://x.test/3", "सिंथेटिक: संवेदनशील", "hi")
    conn.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'category', 'sensitive_sexual_violence', 'rule:test')", (s,))
    assert [r[0] for r in pending(conn, 10)] == [hi]
    assert translate_pending(conn, fake, METHOD) == 1
    assert translate_pending(conn, fake, METHOD) == 0
    row = conn.execute("SELECT title_en, title_en_method FROM public_documents WHERE id = %s", (hi,)).fetchone()
    assert row == ("EN(सिंथेटिक: भोपाल में सड़क)", "mt:nllb-200-distilled-600M")


def test_empty_output_is_not_stored(conn):
    _doc(conn, "https://x.test/4", "सिंथेटिक", "hi")
    assert translate_pending(conn, lambda ts: ["  " for _ in ts], METHOD) == 0
    assert len(pending(conn, 10)) == 1


def test_english_view_includes_translated_hindi(conn):
    hi = _doc(conn, "https://x.test/5", "सिंथेटिक: तालाब", "hi")
    untranslated = _doc(conn, "https://x.test/6", "सिंथेटिक: नदी", "hi")
    en = _doc(conn, "https://x.test/7", "SYNTHETIC lake", "en")
    translate_pending(conn, fake, METHOD, limit=1)  # newest first: translates only one
    translated = conn.execute("SELECT document_id FROM document_translations").fetchone()[0]
    english = {r[0] for r in conn.execute("SELECT id FROM search_documents(lang => 'en')")}
    hindi = {r[0] for r in conn.execute("SELECT id FROM search_documents(lang => 'hi')")}
    assert english == {en, translated}
    assert hindi == {hi, untranslated}
