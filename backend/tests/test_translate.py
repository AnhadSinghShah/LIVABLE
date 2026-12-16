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


def test_headlines_are_translated_part_by_part():
    from livable.translate import by_parts

    seen = []

    def fake_model(parts):
        seen.extend(parts)
        return [f"EN<{p}>:" for p in parts]  # model that adds a dangling colon

    out = by_parts(fake_model)(["गांवों में टैक्स की तैयारी, पटेल बोले- सुविधाएं नहीं तो कर किस बात का", "एक हिस्सा"])
    assert seen == ["गांवों में टैक्स की तैयारी, पटेल बोले", "सुविधाएं नहीं तो कर किस बात का", "एक हिस्सा"]
    assert out == ["EN<गांवों में टैक्स की तैयारी, पटेल बोले> - EN<सुविधाएं नहीं तो कर किस बात का>", "EN<एक हिस्सा>"]


def test_cut_off_translations_are_redone(conn):
    from livable.translate import drop_truncated

    a = _doc(conn, "https://x.test/8", "सिंथेटिक: क- ख", "hi")
    b = _doc(conn, "https://x.test/9", "सिंथेटिक ग", "hi")
    conn.execute("INSERT INTO document_translations (document_id, target_lang, title, method) VALUES "
                 "(%s, 'en', 'Patel said:', %s), (%s, 'en', 'Fine headline', %s)", (a, METHOD, b, METHOD))
    assert drop_truncated(conn, METHOD) == 1
    assert [r[0] for r in pending(conn, 10)] == [a]
