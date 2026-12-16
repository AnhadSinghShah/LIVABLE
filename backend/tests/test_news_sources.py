from datetime import timezone
from pathlib import Path

from livable.sources import ADAPTERS
from livable.sources.news_sitemap import NaiduniaAdapter, city_desk
from livable.sources.rss import GarhwalPostAdapter
from livable.tagging import label_sensitive, tag_city_desks, tag_city_mentions

FIX = Path(__file__).parent / "fixtures"


def test_hindi_sitemap_keeps_city_desk_or_city_headline_only():
    docs = NaiduniaAdapter().parse((FIX / "hindi_news_sitemap.xml").read_bytes())
    assert [d.url.rsplit("/", 1)[1] for d in docs] == [
        "bhopal-synthetic-lake-cleanup-100001",
        "state-synthetic-meeting-100003",
    ]
    first = docs[0]
    assert first.title == "सिंथेटिक: बड़े तालाब की सफाई शुरू"
    assert first.language == "hi" and first.publisher == "Naidunia"
    assert first.published_at.utcoffset().total_seconds() == 5.5 * 3600
    assert docs[1].published_at.astimezone(timezone.utc).hour == 11


def test_city_desk_matches_host_and_prefix_exactly():
    assert city_desk("https://www.jagran.com/uttarakhand/dehradun-city-x-1.html") == "Dehradun"
    assert city_desk("https://www.jagran.com/uttarakhand/haridwar-x-1.html") is None
    assert city_desk("https://evil.test/bhopal-news/x") is None


def test_garhwal_post_rss():
    docs = GarhwalPostAdapter().parse((FIX / "garhwalpost_rss.xml").read_bytes())
    assert [d.title for d in docs] == [
        "SYNTHETIC: Rispana river cleanup drive in Dehradun",
        "SYNTHETIC: Editorial",
    ]
    assert docs[0].published_at.year == 2026 and docs[1].published_at is None
    assert docs[0].language == "en"


def test_every_adapter_has_a_registered_source(conn):
    slugs = {r[0] for r in conn.execute("SELECT slug FROM sources")}
    assert set(ADAPTERS) <= slugs
    new = conn.execute(
        "SELECT count(*) FROM sources WHERE slug IN ('patrika-news-sitemap','naidunia-news-sitemap',"
        "'amarujala-news-sitemap','jagran-news-sitemap','garhwalpost-rss') AND active"
    ).fetchone()[0]
    assert new == 5


def _doc(conn, url, title, lang="hi"):
    sid = conn.execute("SELECT id FROM sources WHERE slug = 'jagran-news-sitemap'").fetchone()[0]
    return conn.execute(
        "INSERT INTO documents (source_id, url, title, language, published_at) VALUES (%s, %s, %s, %s, now()) RETURNING id",
        (sid, url, title, lang),
    ).fetchone()[0]


def test_city_desk_tag_is_weaker_and_does_not_duplicate_headline_tag(conn):
    desk = _doc(conn, "https://www.jagran.com/madhya-pradesh/bhopal-synthetic-1.html", "सिंथेटिक: राज्य बजट")
    both = _doc(conn, "https://www.jagran.com/madhya-pradesh/bhopal-synthetic-2.html", "सिंथेटिक: भोपाल मेट्रो")
    other = _doc(conn, "https://www.jagran.com/madhya-pradesh/indore-synthetic-3.html", "सिंथेटिक: इंदौर")
    assert tag_city_mentions(conn) == 1
    assert tag_city_desks(conn) == 1
    assert tag_city_desks(conn) == 0
    rows = dict(conn.execute(
        "SELECT document_id, (method, round(confidence::numeric, 2)::text, evidence) FROM document_places").fetchall())
    assert rows[desk] == ("rule:filed-under-publisher-city-desk", "0.40",
                          "www.jagran.com/madhya-pradesh/bhopal-")
    assert rows[both][0] == "rule:title-mentions-city"
    assert other not in rows


def test_sensitive_stories_are_labelled_and_hidden(conn):
    hindi = _doc(conn, "https://www.jagran.com/madhya-pradesh/bhopal-synthetic-a.html",
                 "सिंथेटिक: भोपाल में नाबालिग से दुष्कर्म")
    slug_only = _doc(conn, "https://www.jagran.com/madhya-pradesh/bhopal-synthetic-accused-rapes-girl.html",
                     "सिंथेटिक: भोपाल में आरोपी फिर गिरफ्तार")
    safe = _doc(conn, "https://www.jagran.com/madhya-pradesh/bhopal-grape-farm-scrape.html",
                "सिंथेटिक: भोपाल में अंगूर की खेती")
    english = _doc(conn, "https://garhwalpost.in/synthetic-x/", "SYNTHETIC: POCSO case filed in Dehradun", "en")
    assert label_sensitive(conn) == 3
    assert label_sensitive(conn) == 0
    labelled = dict(conn.execute(
        "SELECT document_id, reason FROM labels WHERE value = 'sensitive_sexual_violence'").fetchall())
    assert set(labelled) == {hindi, slug_only, english}
    assert "दुष्कर्म" in labelled[hindi] and "rapes" in labelled[slug_only]
    tag_city_mentions(conn)
    public = {r[0] for r in conn.execute("SELECT id FROM public_documents_safe")}
    assert safe in public and not public & {hindi, slug_only, english}


def test_child_in_crime_stories_are_hidden(conn):
    hi = _doc(conn, "https://www.patrika.com/bhopal-news/synthetic-c1", "सिंथेटिक: भोपाल में बच्चे का अपहरण, आरोपी गिरफ्तार")
    juvenile = _doc(conn, "https://garhwalpost.in/synthetic-c2/", "SYNTHETIC: Juvenile held after Dehradun brawl", "en")
    en = _doc(conn, "https://www.freepressjournal.in/bhopal/synthetic-boy-found-dead-in-lake", "SYNTHETIC: Body found in lake", "en")
    school = _doc(conn, "https://www.patrika.com/bhopal-news/synthetic-c3", "सिंथेटिक: भोपाल के स्कूलों में बच्चों के लिए नया पाठ्यक्रम")
    minor_fire = _doc(conn, "https://www.freepressjournal.in/bhopal/synthetic-minor-fire", "SYNTHETIC: Minor fire at Bhopal market", "en")
    assert label_sensitive(conn) == 3
    assert label_sensitive(conn) == 0
    labelled = dict(conn.execute("SELECT document_id, reason FROM labels WHERE value = 'sensitive_child'").fetchall())
    assert set(labelled) == {hi, juvenile, en}
    assert "बच्च" in labelled[hi] and "juvenile" in labelled[juvenile] and "boy" in labelled[en]
    tag_city_mentions(conn)
    public = {r[0] for r in conn.execute("SELECT id FROM public_documents_safe")}
    assert school in public and minor_fire in public and not public & {hi, juvenile, en}


def test_city_names_must_be_whole_words():
    from livable.citywords import mentions_a_city

    assert not mentions_a_city("भोपालगढ़: रक्त के लिए भटकते मरीज")  # Bhopalgarh, Rajasthan (seen live)
    assert mentions_a_city("भोपाल मेट्रो से बदला ट्रैफिक रूट")
    assert mentions_a_city("भोपालवासियों को राहत")
    assert mentions_a_city("Bhopal's lakes") and mentions_a_city("IMA Dehradun; officers")
    assert not mentions_a_city("Bhopalgarh fair")


def test_title_tagging_skips_bhopalgarh(conn):
    garh = _doc(conn, "https://www.patrika.com/x/1", "सिंथेटिक: भोपालगढ़ में मेला")
    vasi = _doc(conn, "https://www.patrika.com/x/2", "सिंथेटिक: भोपालवासियों को राहत")
    assert tag_city_mentions(conn) == 1
    tagged = {r[0] for r in conn.execute("SELECT document_id FROM document_places")}
    assert tagged == {vasi} and garh not in tagged


def test_metro_city_names_and_desks():
    from livable.citywords import mentions_a_city

    assert mentions_a_city("SYNTHETIC: Bangalore traffic") and mentions_a_city("सिंथेटिक: नई दिल्ली में धुंध")
    assert mentions_a_city("ಸಿಂಥೆಟಿಕ್: ಬೆಂಗಳೂರು ಮಳೆ")
    assert city_desk("https://www.hindustantimes.com/cities/mumbai-news/x-1.html") == "Mumbai"
    assert city_desk("https://www.hindustantimes.com/cities/pune-news/x-1.html") is None


def test_html_in_headlines_is_removed():
    from livable.sources.news_sitemap import HindustanTimesAdapter

    xml = ('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'
           '<url><loc>https://www.hindustantimes.com/cities/delhi-news/synthetic-1.html</loc><news:news>'
           "<news:title>SYNTHETIC rates raised to &lt;span class='x'&gt;₹10&lt;/span&gt; &amp;amp; more</news:title>"
           '</news:news></url></urlset>').encode()
    assert HindustanTimesAdapter().parse(xml)[0].title == "SYNTHETIC rates raised to ₹10 & more"
