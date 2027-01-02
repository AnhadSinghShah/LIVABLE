"""Aggregate delay for the latest public city search results. No reader data or headlines."""
from math import ceil


def distribution(samples):
    ordered = sorted(samples)
    if not ordered:
        return "n=0"
    def percentile(q):
        return ordered[ceil(len(ordered) * q) - 1] / 60
    return f"n={len(ordered)} p50={percentile(.5):.1f}m p90={percentile(.9):.1f}m"


def report(conn):
    # These are actual intervals between successful polls, including skipped jobs.
    # No story text or private URLs enter the workflow logs.
    for slug, target, gaps in conn.execute("""
        WITH reads AS (
            SELECT s.slug, s.poll_interval, r.started_at - lag(r.started_at) OVER
                (PARTITION BY s.id ORDER BY r.started_at, r.id) AS gap
            FROM sources s JOIN fetch_runs r ON r.source_id = s.id
            WHERE s.active AND (s.slug LIKE '%-news-sitemap' OR s.slug = 'garhwalpost-rss')
              AND r.started_at >= now() - interval '24 hours'
              AND r.finished_at IS NOT NULL AND r.error IS NULL
        )
        SELECT slug, extract(epoch FROM poll_interval)::int / 60,
               array_agg(extract(epoch FROM gap)::float8) FILTER (WHERE gap IS NOT NULL)
          FROM reads GROUP BY slug, poll_interval ORDER BY slug
    """):
        print(f"{slug} | min interval={target}m | successful poll gaps | {distribution(gaps or [])}")
    # Use the public read function, so a hidden document cannot skew the public sample.
    for city in ("Bhopal", "Dehradun"):
        rows = conn.execute("""
            SELECT published_at, collected_at, statement_timestamp()
              FROM search_documents(city => %s, lim => 100)
             WHERE collected_at >= statement_timestamp() - interval '24 hours'
        """, (city,)).fetchall()
        lag = []
        missing = invalid = 0
        for published, collected, observed in rows:
            if published is None:
                missing += 1
            elif published > collected or collected > observed:
                invalid += 1
            else:
                lag.append((collected - published).total_seconds())
        print(f"{city} | published to collected | {distribution(lag)} | "
              f"missing={missing} invalid={invalid} sampled={len(rows)} "
              f"under10m={sum(seconds < 600 for seconds in lag)}/{len(lag)}")
