from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest

from livable.fetch import Response
from livable.ingest import consecutive_failures, due_sources, run_source
from livable.sources.fpj_sitemap import FpjSitemapAdapter
from livable.sources.gdelt import GdeltDocAdapter
from livable.storage import LocalSnapshotStore

FIXTURES = Path(__file__).parent / "fixtures"


class FakeFetcher:
    """Serves canned responses by URL. Unknown robots.txt URLs return 404."""

    def __init__(self, pages: dict[str, tuple[int, bytes]]):
        self.pages = pages
        self.requested: list[str] = []

    def get(self, url: str, headers=None) -> Response:
        self.requested.append(url)
        if url in self.pages:
            status, body = self.pages[url]
            return Response(url, status, body, "application/xml")
        if url.endswith("/robots.txt"):
            return Response(url, 404, b"", "text/plain")
        return Response(url, 500, b"", None)


@pytest.fixture()
def store(tmp_path):
    return LocalSnapshotStore(tmp_path / "snapshots")


def fpj_fetcher(**extra):
    pages = {FpjSitemapAdapter.url: (200, (FIXTURES / "fpj_news_sitemap.xml").read_bytes())}
    pages.update(extra)
    return FakeFetcher(pages)


# --- parsing ---------------------------------------------------------------

def test_fpj_keeps_only_bhopal_section():
    docs = FpjSitemapAdapter().parse((FIXTURES / "fpj_news_sitemap.xml").read_bytes())
    assert [d.url.rsplit("/", 1)[1] for d in docs] == ["synthetic-test-item-one", "synthetic-test-item-two"]
    assert docs[0].language == "en"
    assert docs[0].publisher == "Free Press Journal"
    assert docs[0].published_at.isoformat() == "2026-12-14T09:30:00+05:30"


def test_gdelt_seen_date_is_not_treated_as_publication_date():
    docs = GdeltDocAdapter().parse((FIXTURES / "gdelt_artlist.json").read_bytes())
    assert len(docs) == 2
    assert all(d.published_at is None for d in docs)
    assert docs[0].source_seen_at == datetime(2026, 12, 14, 6, 30, tzinfo=timezone.utc)
    assert [d.language for d in docs] == ["en", "hi"]
    assert docs[1].publisher == "example-hindi.test"


def test_gdelt_query_targets_india_and_city():
    url = GdeltDocAdapter(city_terms=("Bhopal",)).request_urls()[0]
    q = parse_qs(urlsplit(url).query)
    assert q["query"] == ['"Bhopal" sourcecountry:IN']
    assert q["format"] == ["json"] and q["maxrecords"] == ["250"]


def test_gdelt_empty_response_is_no_items():
    assert GdeltDocAdapter().parse(b"  ") == []


# --- running against the database -----------------------------------------

def test_run_stores_documents_and_logs_run(conn, store):
    result = run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    assert result.error is None
    assert (result.items_seen, result.items_new) == (2, 2)

    run = conn.execute(
        "SELECT http_status, items_seen, items_new, error, finished_at IS NOT NULL FROM fetch_runs WHERE id = %s",
        (result.fetch_run_id,),
    ).fetchone()
    assert run == (200, 2, 2, None, True)

    rows = conn.execute(
        """SELECT d.title, s.storage_key FROM documents d
             JOIN raw_snapshots s ON s.id = d.snapshot_id ORDER BY d.published_at"""
    ).fetchall()
    assert len(rows) == 2
    assert (store.root / rows[0][1]).read_bytes() == (FIXTURES / "fpj_news_sitemap.xml").read_bytes()


def test_second_run_dedupes(conn, store):
    run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    again = run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    assert (again.items_seen, again.items_new) == (2, 0)
    assert conn.execute("SELECT count(*) FROM documents").fetchone()[0] == 2
    assert conn.execute("SELECT count(*) FROM raw_snapshots").fetchone()[0] == 1


def test_robots_disallow_stops_the_run(conn, store):
    robots = b"User-agent: *\nDisallow: /\n"
    fetcher = fpj_fetcher(**{"https://www.freepressjournal.in/robots.txt": (200, robots)})
    result = run_source(conn, FpjSitemapAdapter(), fetcher, store)
    assert result.error and "RobotsDisallowed" in result.error
    assert FpjSitemapAdapter.url not in fetcher.requested
    assert conn.execute("SELECT count(*) FROM documents").fetchone()[0] == 0


def test_unreadable_robots_is_treated_as_refusal(conn, store):
    fetcher = fpj_fetcher(**{"https://www.freepressjournal.in/robots.txt": (503, b"")})
    result = run_source(conn, FpjSitemapAdapter(), fetcher, store)
    assert result.error and "could not read" in result.error


def test_http_error_is_logged_and_nothing_kept(conn, store):
    fetcher = FakeFetcher({FpjSitemapAdapter.url: (502, b"")})
    result = run_source(conn, FpjSitemapAdapter(), fetcher, store)
    assert result.error == f"RuntimeError: HTTP 502 from {FpjSitemapAdapter.url}"
    assert conn.execute("SELECT count(*) FROM raw_snapshots").fetchone()[0] == 0


def test_malformed_feed_is_logged_not_raised(conn, store):
    fetcher = FakeFetcher({FpjSitemapAdapter.url: (200, b"<not-xml")})
    result = run_source(conn, FpjSitemapAdapter(), fetcher, store)
    assert result.error is not None
    assert conn.execute("SELECT count(*) FROM documents").fetchone()[0] == 0


def test_consecutive_failures_counts_until_last_success(conn, store):
    bad = FakeFetcher({FpjSitemapAdapter.url: (500, b"")})
    run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    for _ in range(3):
        run_source(conn, FpjSitemapAdapter(), bad, store)
    assert consecutive_failures(conn, "fpj-news-sitemap") == 3
    run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    assert consecutive_failures(conn, "fpj-news-sitemap") == 0


def test_gdelt_run_keeps_original_publisher(conn, store):
    adapter = GdeltDocAdapter()
    fetcher = FakeFetcher({adapter.request_urls()[0]: (200, (FIXTURES / "gdelt_artlist.json").read_bytes())})
    result = run_source(conn, adapter, fetcher, store)
    assert result.error is None and result.items_new == 2
    publishers = {r[0] for r in conn.execute("SELECT publisher FROM documents")}
    assert publishers == {"example-news.test", "example-hindi.test"}


def test_due_sources_only_lists_active_sources_with_adapters(conn, store):
    conn.execute("UPDATE sources SET active = false")
    assert due_sources(conn) == []
    conn.execute("UPDATE sources SET active = true WHERE slug IN ('fpj-news-sitemap', 'open-meteo')")
    assert due_sources(conn) == ["fpj-news-sitemap"]  # open-meteo has no adapter yet
    run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store)
    assert due_sources(conn) == []  # just ran; 20-minute interval not passed


# --- pacing ------------------------------------------------------------------

def _paced_fetcher(handler):
    import httpx

    from livable.fetch import HttpFetcher

    sleeps: list[float] = []
    now = [0.0]

    def sleep(s):
        sleeps.append(s)
        now[0] += s

    f = HttpFetcher(transport=httpx.MockTransport(handler), sleep=sleep, clock=lambda: now[0])
    return f, sleeps


def test_gdelt_requests_are_spaced_out():
    import httpx

    from livable.fetch import HOST_MIN_INTERVAL

    fetcher, sleeps = _paced_fetcher(lambda req: httpx.Response(200, content=b"{}"))
    fetcher.get("https://api.gdeltproject.org/robots.txt")
    fetcher.get("https://api.gdeltproject.org/api/v2/doc/doc?query=x")
    assert sleeps == [HOST_MIN_INTERVAL["api.gdeltproject.org"]]


def test_429_is_retried_after_backing_off():
    import httpx

    calls = []

    def handler(req):
        calls.append(req)
        if len(calls) == 1:
            return httpx.Response(429, headers={"retry-after": "20"})
        return httpx.Response(200, content=b"ok")

    fetcher, sleeps = _paced_fetcher(handler)
    resp = fetcher.get("https://example.test/feed")
    assert resp.status == 200 and len(calls) == 2
    assert 20.0 in sleeps


def test_persistent_429_is_returned_not_looped_forever():
    import httpx

    from livable.fetch import MAX_429_RETRIES

    calls = []
    fetcher, _ = _paced_fetcher(lambda req: calls.append(req) or httpx.Response(429))
    assert fetcher.get("https://example.test/feed").status == 429
    assert len(calls) == MAX_429_RETRIES + 1


def test_dropped_connection_is_retried_then_raised():
    import httpx
    import pytest

    from livable.fetch import MAX_429_RETRIES

    calls = []

    def handler(req):
        calls.append(req)
        raise httpx.RemoteProtocolError("Server disconnected without sending a response.")

    fetcher, sleeps = _paced_fetcher(handler)
    with pytest.raises(httpx.RemoteProtocolError):
        fetcher.get("https://example.test/feed")
    assert len(calls) == MAX_429_RETRIES + 1


def test_dropped_connection_then_success():
    import httpx

    calls = []

    def handler(req):
        calls.append(req)
        if len(calls) == 1:
            raise httpx.RemoteProtocolError("dropped")
        return httpx.Response(200, content=b"ok")

    fetcher, _ = _paced_fetcher(handler)
    assert fetcher.get("https://example.test/feed").status == 200


def test_due_batch_search_and_delay_before_reconciliation(conn, store, capsys):
    from livable.sources.base import DocumentCandidate
    from livable.news_delay import report, distribution
    from livable.tagging import tag_city_mentions
    from livable.topics import label_topics
    from datetime import timedelta

    class Feed(FpjSitemapAdapter):
        def parse(self, content):
            published = datetime.now(timezone.utc) - timedelta(minutes=18)
            first = DocumentCandidate("https://example.org/a", "Bhopal water supply", "en", published)
            return [first, first, DocumentCandidate("https://example.org/b", "Bhopal school opens", "en"),
                    DocumentCandidate("https://example.org/c", "Bhopal rape case", "en"),
                    DocumentCandidate("https://example.org/d", "Dehradun school opens", "en",
                                      published + timedelta(hours=1))]

    got = run_source(conn, Feed(), fpj_fetcher(), store, early_tags=True)
    assert got.error is None and (got.items_seen, got.items_new) == (5, 4)
    rows = conn.execute("SELECT title, topics FROM search_documents(city => 'Bhopal')").fetchall()
    assert {r[0] for r in rows} == {"Bhopal water supply", "Bhopal school opens"}
    assert "education" in dict(rows)["Bhopal school opens"]
    assert not tag_city_mentions(conn) and not label_topics(conn)
    report(conn)
    log = capsys.readouterr().out
    assert "Bhopal | published to collected | n=1 " in log and "missing=1 invalid=0 sampled=2" in log
    assert "Dehradun | published to collected | n=0 | missing=0 invalid=1" in log
    assert distribution([180, 120, 60]) == "n=3 p50=2.0m p90=3.0m"


def test_early_tag_failure_preserves_collected_rows_for_reconciliation(conn, store, monkeypatch):
    import psycopg
    from livable import topics

    def fail(*args, **kwargs):
        raise psycopg.Error("simulated tagging outage")

    monkeypatch.setattr(topics, "label_topics", fail)
    got = run_source(conn, FpjSitemapAdapter(), fpj_fetcher(), store, early_tags=True)
    assert got.error is None and got.items_new == 2
    assert conn.execute("SELECT count(*) FROM documents").fetchone()[0] == 2
    assert conn.execute("SELECT count(*) FROM document_places").fetchone()[0] == 0


def test_city_poll_slots_and_error_backoff(conn):
    conn.execute("UPDATE sources SET active = false")
    rows = conn.execute("""UPDATE sources SET active = true
                            WHERE slug IN ('amarujala-news-sitemap', 'jagran-news-sitemap',
                                           'gdelt-doc', 'openaq') RETURNING slug, id, poll_interval""").fetchall()
    by_slug = {slug: (sid, interval) for slug, sid, interval in rows}
    assert by_slug['amarujala-news-sitemap'][1].total_seconds() == 480
    assert by_slug['gdelt-doc'][1].total_seconds() >= 3600
    assert by_slug['openaq'][1].total_seconds() >= 1200
    assert due_sources(conn)[:2] == ['amarujala-news-sitemap', 'jagran-news-sitemap']
    for slug, minutes, error in [('jagran-news-sitemap', 7, None), ('amarujala-news-sitemap', 10, '429')]:
        conn.execute("""INSERT INTO fetch_runs (source_id, started_at, finished_at, error)
                        VALUES (%s, now() - make_interval(mins => %s), now(), %s)""",
                     (by_slug[slug][0], minutes, error))
    assert not set(due_sources(conn)) & {'amarujala-news-sitemap', 'jagran-news-sitemap'}
    conn.execute("UPDATE fetch_runs SET started_at = started_at - interval '3 minutes'")
    assert 'jagran-news-sitemap' in due_sources(conn)
    assert 'amarujala-news-sitemap' not in due_sources(conn)
    conn.execute("UPDATE fetch_runs SET started_at = started_at - interval '50 minutes'")
    assert 'amarujala-news-sitemap' in due_sources(conn)
