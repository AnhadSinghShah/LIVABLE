"""Verification labels and story grouping. All headlines are synthetic."""

from datetime import datetime, timedelta, timezone

from livable.tagging import label_sensitive
from livable.verify import COPY_SCORE, decide, run, same_story, words, Doc

T0 = datetime(2026, 12, 10, 6, 0, tzinfo=timezone.utc)


def _doc(conn, url, title, hours=0, publisher=None, language="en", official=False, title_en=None):
    slug = "gdelt-doc"
    if official:
        conn.execute(
            """INSERT INTO sources (slug, name, kind, access_method, base_url, licence, language,
                                    poll_interval, is_official, active)
               VALUES ('test-gov', 'Test Municipal Corporation', 'government', 'html', 'https://bmc.gov.in',
                       'test', 'en', '1 day', true, false) ON CONFLICT (slug) DO NOTHING"""
        )
        slug = "test-gov"
    sid = conn.execute("SELECT id FROM sources WHERE slug = %s", (slug,)).fetchone()[0]
    did = conn.execute(
        """INSERT INTO documents (source_id, url, title, language, published_at, publisher)
           VALUES (%s, %s, %s, %s, %s, %s) RETURNING id""",
        (sid, url, title, language, T0 + timedelta(hours=hours), publisher),
    ).fetchone()[0]
    if title_en:
        conn.execute(
            "INSERT INTO document_translations (document_id, target_lang, title, method) VALUES (%s, 'en', %s, 'mt:test')",
            (did, title_en),
        )
    conn.commit()
    return did


def _label(conn, did):
    return conn.execute("SELECT verification FROM public_documents WHERE id = %s", (did,)).fetchone()[0]


def _story(conn, did):
    return conn.execute("SELECT story_id FROM story_documents WHERE document_id = %s", (did,)).fetchone()[0]


def test_single_outlet_is_unconfirmed_with_reason(conn):
    a = _doc(conn, "https://www.freepressjournal.in/bhopal/a", "Corporation falls 164 crore short of revenue target", publisher="FPJ")
    run(conn)
    assert _label(conn, a) == "unconfirmed"
    reason = conn.execute("SELECT verification_reason FROM story_details(ARRAY[%s]::bigint[])", (a,)).fetchone()[0]
    assert "one outlet" in reason


def test_two_independent_outlets_are_independently_reported(conn):
    a = _doc(conn, "https://www.freepressjournal.in/bhopal/a", "Upper Lake water level drops to lowest in decade", publisher="FPJ")
    b = _doc(conn, "https://www.hindustantimes.com/cities/bhopal/b", "Bhopal: Upper Lake water level at lowest in a decade, officials say", 5, publisher="HT")
    run(conn)
    assert _story(conn, a) == _story(conn, b)
    assert _label(conn, a) == _label(conn, b) == "independently_reported"
    row = conn.execute("SELECT outlets, independent_owners, others FROM story_details(ARRAY[%s]::bigint[])", (a,)).fetchone()
    assert row[0] == 2 and row[1] == 2 and row[2][0]["publisher"] == "HT"


def test_same_owner_counts_as_one_source(conn):
    a = _doc(conn, "https://www.naidunia.com/mp/a", "Slum free housing project cleared after ten year legal hurdle", publisher="Nai Dunia")
    b = _doc(conn, "https://www.jagran.com/mp/b", "Slum free housing project cleared after legal hurdle of ten year", 2, publisher="Dainik Jagran")
    run(conn)
    assert _story(conn, a) == _story(conn, b)
    assert _label(conn, a) == "unconfirmed"
    reason = conn.execute("SELECT verification_reason FROM story_details(ARRAY[%s]::bigint[])", (b,)).fetchone()[0]
    assert "Jagran Prakashan" in reason


def test_near_identical_headlines_count_as_one_source(conn):
    t = "Madhya Pradesh cabinet approves new metro corridor for Bhopal and Indore cities"
    a = _doc(conn, "https://www.ndtv.com/a", t, publisher="NDTV")
    b = _doc(conn, "https://www.thehindu.com/b", t, 1, publisher="The Hindu")
    run(conn)
    assert conn.execute("SELECT is_copy FROM story_documents WHERE document_id = %s", (b,)).fetchone()[0]
    assert _label(conn, a) == "unconfirmed"


def test_official_source_is_officially_reported(conn):
    a = _doc(conn, "https://bmc.gov.in/notice/1", "Tender notice for drain cleaning in zone 18", official=True)
    run(conn)
    assert _label(conn, a) == "officially_reported"


def test_does_not_group_different_stories_or_conflicting_numbers(conn):
    a = _doc(conn, "https://www.freepressjournal.in/a", "Three killed in road accident on Hoshangabad road", publisher="FPJ")
    b = _doc(conn, "https://www.hindustantimes.com/b", "Five killed in road accident on Hoshangabad road", 1, publisher="HT")
    c = _doc(conn, "https://www.ndtv.com/c", "Tree felling for metro depot draws protest from residents", 2, publisher="NDTV")
    d = _doc(conn, "https://www.thehindu.com/d", "Upper Lake water level drops to lowest in decade", 200, publisher="The Hindu")
    e = _doc(conn, "https://www.indianexpress.com/e", "Upper Lake water level drops to lowest in decade", 0, publisher="IE")
    run(conn)
    assert len({_story(conn, x) for x in (a, b, c)}) == 3
    assert _story(conn, d) != _story(conn, e)  # more than 3 days apart
    assert all(_label(conn, x) == "unconfirmed" for x in (a, b, c, d, e))


def test_different_cities_are_not_grouped(conn):
    a = Doc(1, "https://a.in/1", "Municipal corporation budget proposes property tax hike", None, "en", T0, "A", False, {1})
    b = Doc(2, "https://b.in/2", "Municipal corporation budget proposes property tax hike", None, "en", T0, "B", False, {2})
    assert same_story(a, b) is None
    b.cities = {1}
    assert same_story(a, b) is not None


def test_label_upgrade_is_logged_and_person_label_wins(conn):
    a = _doc(conn, "https://www.freepressjournal.in/a", "Upper Lake water level drops to lowest in decade", publisher="FPJ")
    run(conn)
    assert _label(conn, a) == "unconfirmed"
    _doc(conn, "https://www.hindustantimes.com/b", "Bhopal: Upper Lake water level at lowest in a decade, officials say", 3, publisher="HT")
    run(conn)
    assert _label(conn, a) == "independently_reported"
    rows = conn.execute("SELECT what, old_value, new_value, changed_by FROM public_corrections()").fetchall()
    assert ("Verification label", "unconfirmed", "independently_reported", "rule") in rows
    # A person's label overrides the rule, and later rule runs never replace it.
    conn.execute(
        "INSERT INTO labels (document_id, kind, value, applied_by, reason) VALUES (%s, 'verification', 'disputed', 'user:anhad', 'test')",
        (a,),
    )
    conn.commit()
    _doc(conn, "https://www.ndtv.com/c", "Upper Lake level drops to decade low as water supply cut looms", 4, publisher="NDTV")
    run(conn)
    assert _label(conn, a) == "disputed"
    assert conn.execute("SELECT labelled_by FROM story_details(ARRAY[%s]::bigint[])", (a,)).fetchone()[0] == "person"


def test_rule_never_sets_person_only_labels(conn):
    _doc(conn, "https://www.freepressjournal.in/a", "Upper Lake water level drops to lowest in decade", publisher="FPJ")
    _doc(conn, "https://www.hindustantimes.com/b", "Bhopal: Upper Lake water level at lowest in a decade, officials say", 3, publisher="HT")
    _doc(conn, "https://bmc.gov.in/n", "Tender notice for drain cleaning in zone 18", official=True)
    run(conn)
    values = {r[0] for r in conn.execute("SELECT value FROM labels WHERE kind = 'verification'")}
    assert values <= {"officially_reported", "independently_reported", "unconfirmed"}


def test_translated_hindi_matches_english(conn):
    a = _doc(conn, "https://www.patrika.com/a", "अपर लेक का जलस्तर दशक में सबसे कम", language="hi", publisher="Patrika",
             title_en="Upper Lake water level lowest in a decade")
    b = _doc(conn, "https://www.freepressjournal.in/b", "Upper Lake water level drops to lowest in decade", 2, publisher="FPJ")
    run(conn)
    assert _story(conn, a) == _story(conn, b)


def test_hindi_story_joins_an_english_one_after_it_is_translated(conn):
    # Live order: collected and grouped first, translated later (the 2026-12-21 cause of missed matches).
    b = _doc(conn, "https://www.freepressjournal.in/b", "Upper Lake water level drops to lowest in decade", publisher="FPJ")
    a = _doc(conn, "https://www.patrika.com/a", "अपर लेक का जलस्तर दशक में सबसे कम", language="hi", publisher="Patrika")
    conn.execute("UPDATE documents SET published_at = now() - interval '1 hour'")
    run(conn)
    assert _story(conn, a) != _story(conn, b)
    conn.execute("INSERT INTO document_translations (document_id, target_lang, title, method) "
                 "VALUES (%s, 'en', 'Upper Lake water level is the lowest of the decade, supply cut feared', 'mt:test')", (a,))
    run(conn)
    assert _story(conn, a) == _story(conn, b)
    assert _label(conn, a) == _label(conn, b) == "independently_reported"
    assert conn.execute("SELECT count(*) FROM stories").fetchone()[0] == 1  # the story left empty is gone
    assert run(conn) == (0, 0)


def test_a_grouping_made_by_a_person_is_not_retried(conn):
    a = _doc(conn, "https://www.freepressjournal.in/a", "Upper Lake water level drops to lowest in decade", publisher="FPJ")
    conn.execute("UPDATE documents SET published_at = now()")
    run(conn)
    conn.execute("UPDATE story_documents SET method = 'user:anhad' WHERE document_id = %s", (a,))
    before = _story(conn, a)
    b = _doc(conn, "https://www.hindustantimes.com/b", "Tree felling for metro depot draws protest from residents", publisher="HT")
    conn.execute("UPDATE documents SET published_at = now(), title = 'Upper Lake water level drops to lowest in decade' WHERE id = %s", (b,))
    run(conn)
    assert _story(conn, a) == before == _story(conn, b)  # b joins a; a is never moved


def test_two_hindi_headlines_are_compared_in_hindi():
    def hi(i, title):
        return Doc(i, f"https://{'ab'[i]}.in/1", title, f"unrelated translation {i}", "hi", T0, "P", False, set())

    assert same_story(hi(0, "कलियासोत बांध के गेट खुले, निचले इलाकों में चेतावनी"),
                      hi(1, "कलियासोत बांध के दो गेट खुले, निचले इलाकों को चेतावनी जारी"))


def test_other_state_and_yesterdays_weather_do_not_match():
    def en(i, title, hours=0):
        return Doc(i, f"https://{'ab'[i]}.in/1", title, None, "en", T0 + timedelta(hours=hours), "P", False, set())

    roll = "Voter roll revision deadline extended till December 31 in "
    assert same_story(en(0, roll + "Delhi"), en(1, roll + "Maharashtra")) is None
    assert same_story(en(0, roll + "Dehradun"), en(1, roll + "Uttarakhand"))
    cold = "Cold wave grips Karaundi as minimum temperature drops below normal"
    assert same_story(en(0, cold), en(1, cold, 30)) is None
    assert same_story(en(0, cold), en(1, cold, 5))


def test_sensitive_items_never_appear_in_details_or_corrections(conn):
    a = _doc(conn, "https://www.freepressjournal.in/a", "Man arrested in rape case, police say", publisher="FPJ")
    b = _doc(conn, "https://www.hindustantimes.com/b", "Police arrest man in rape case", 1, publisher="HT")
    label_sensitive(conn)
    run(conn)
    assert conn.execute("SELECT count(*) FROM story_details(ARRAY[%s, %s]::bigint[])", (a, b)).fetchone()[0] == 0
    assert conn.execute("SELECT count(*) FROM public_corrections()").fetchone()[0] == 0


def test_words_drop_city_and_stopwords():
    assert words("Bhopal: The roads of the city are flooded") == {"road", "flooded"}
    assert COPY_SCORE > 0.5


def test_decide_reason_names_outlets():
    d1 = Doc(1, "https://www.freepressjournal.in/a", "x y z", None, "en", T0, "FPJ", False, set())
    d2 = Doc(2, "https://www.amarujala.com/b", "x y z", None, "en", T0, "Amar Ujala", False, set())
    label, reason, outlets, owners = decide([d1, d2], {"freepressjournal.in": ("FPJ", False), "amarujala.com": ("Amar Ujala", False)})
    assert (label, outlets, owners) == ("independently_reported", 2, 2)
    assert "FPJ and Amar Ujala" in reason
