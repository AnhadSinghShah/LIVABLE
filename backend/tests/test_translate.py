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
    assert row == ("EN(सिंथेटिक: भोपाल में सड़क)", "mt:nllb-200-3.3B")


def test_empty_output_is_not_counted(conn):
    _doc(conn, "https://x.test/4", "सिंथेटिक", "hi")
    assert translate_pending(conn, lambda ts: ["  " for _ in ts], METHOD) == 0
    assert pending(conn, 10) == []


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


def test_recent_headlines_from_the_old_model_are_translated_again(conn):
    recent = _doc(conn, "https://x.test/10", "सिंथेटिक: नया", "hi")
    old = _doc(conn, "https://x.test/11", "सिंथेटिक: पुराना", "hi")
    person = _doc(conn, "https://x.test/12", "सिंथेटिक: व्यक्ति", "hi")
    fresh = _doc(conn, "https://x.test/13", "सिंथेटिक: बिना अनुवाद", "hi")
    conn.execute("UPDATE documents SET published_at = now() - interval '30 days' WHERE id = %s", (old,))
    for doc, method in ((recent, "mt:older"), (old, "mt:older"), (person, "human:anhad")):
        conn.execute("INSERT INTO document_translations (document_id, target_lang, title, method, translated_at) "
                     "VALUES (%s, 'en', 'Older', %s, now() - interval '1 day')", (doc, method))
    assert [r[0] for r in pending(conn, 10)] == [fresh, recent]
    assert translate_pending(conn, fake, METHOD) == 2
    shown = dict(conn.execute("SELECT id, title_en FROM public_documents").fetchall())
    assert shown[recent] == "EN(सिंथेटिक: नया)" and shown[old] == shown[person] == "Older"
    assert pending(conn, 10) == []


def test_tidy_joins_what_the_model_split():
    from livable.translate import tidy

    assert tidy("11.33 लाख, ई-बस", "11. 33 lakh cases, Indore 's e - bus") == "11.33 lakh cases, Indore's e-bus"
    assert tidy("2027 में 30", "expected in 2027. 30 cubs") == "expected in 2027. 30 cubs"


def test_idioms_that_became_accusations_reach_the_model_in_plain_words():
    from livable.translate import plain

    for hindi, words in (("एमपी में रिश्वत", "मध्य प्रदेश में रिश्वत"), ("सरकार को घेरा , बोले", "सरकार की आलोचना की , बोले"), ("दिग्विजय की सफाई, बोले", "दिग्विजय का स्पष्टीकरण, बोले"),
                         ("लव जिहादियों के हाथ", "Love Jihad करने वालों के हाथ"), ("एमपी खेत में तालाब", "मध्य प्रदेश: खेत में तालाब"), ("33 चीतों ने", "33 cheetah ने"), ("शान - ए - भोपाल 2 - 3 दिन", "शान-ए-भोपाल 2-3 दिन")):
        assert plain(hindi) == words
    for same in ("सफाई कर्मचारियों की हड़ताल", "MP News: भोपाल", "शहर की सफाई, 5 करोड़ खर्च", "भोपाल - इंदौर"):
        assert plain(same) == same


def test_a_translation_the_model_was_unsure_of_is_not_shown_or_tried_again(conn):
    from livable.translate import by_parts

    doc = _doc(conn, "https://x.test/14", "सिंथेटिक: अजीब- ठीक", "hi")
    unsure = by_parts(lambda parts: ["" if "अजीब" in p else f"EN({p})" for p in parts])
    assert unsure(["ठीक: अजीब", "ठीक: सही"]) == ["", "EN(ठीक): EN(सही)"]
    assert translate_pending(conn, unsure, METHOD) == 0
    assert pending(conn, 10) == []
    assert conn.execute("SELECT title_en FROM public_documents WHERE id = %s", (doc,)).fetchone() == (None,)


def test_last_weeks_wrong_idioms_are_translated_again(conn):
    from pathlib import Path

    state = _doc(conn, "https://x.test/15", "सिंथेटिक एमपी में सड़क", "hi")
    fine = _doc(conn, "https://x.test/16", "सिंथेटिक सड़क", "hi")
    for doc in (state, fine):
        conn.execute("INSERT INTO document_translations (document_id, target_lang, title, method) VALUES (%s, 'en', 'x', %s)", (doc, METHOD))
    conn.execute((Path(__file__).parents[2] / "db/migrations/0043_redo_idioms.sql").read_text(encoding="utf-8"))
    assert [r[0] for r in pending(conn, 10)] == [state]
