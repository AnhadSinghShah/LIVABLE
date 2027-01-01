"""Run one source: fetch, snapshot, parse, store. Every run is logged in fetch_runs.

A run never half-succeeds silently: on any error the run row records it and no
documents from that run are kept.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from dataclasses import dataclass
from pathlib import Path

import psycopg

from livable.airquality import METRO_CITIES, METRO_SLUG, SLUG as OPENAQ_SLUG, run_openaq
from livable.fetch import Fetcher, HttpFetcher, RobotsDisallowed, check_robots
from livable.sources import ADAPTERS
from livable.tagging import label_sensitive
from livable.sources.base import Adapter
from livable.storage import (
    LocalSnapshotStore,
    PostgresSnapshotStore,
    SnapshotStore,
    prune_snapshot_blobs,
    sha256_hex,
)

ALERT_HOURS = 24  # the job fails, and GitHub emails, when a source has had no clean run for this long


@dataclass
class RunResult:
    fetch_run_id: int
    items_seen: int
    items_new: int
    error: str | None


def run_source(
    conn: psycopg.Connection,
    adapter: Adapter,
    fetcher: Fetcher,
    store: SnapshotStore,
    *, early_tags: bool = False,
) -> RunResult:
    source_id = conn.execute("SELECT id FROM sources WHERE slug = %s", (adapter.slug,)).fetchone()
    if source_id is None:
        raise ValueError(f"source {adapter.slug!r} is not registered in the sources table")
    source_id = source_id[0]

    run_id = conn.execute(
        "INSERT INTO fetch_runs (source_id) VALUES (%s) RETURNING id", (source_id,)
    ).fetchone()[0]
    conn.commit()

    seen = new = 0
    new_ids = []
    status: int | None = None
    error: str | None = None
    try:
        with conn.transaction():
            for url in adapter.request_urls():
                check_robots(fetcher, url)
                resp = fetcher.get(url)
                status = resp.status
                if resp.status != 200:
                    raise RuntimeError(f"HTTP {resp.status} from {url}")

                digest = sha256_hex(resp.content)
                row = conn.execute("SELECT id FROM raw_snapshots WHERE sha256 = %s", (digest,)).fetchone()
                if row:
                    snapshot_id = row[0]
                else:
                    key = store.put(resp.content)
                    snapshot_id = conn.execute(
                        """INSERT INTO raw_snapshots (fetch_run_id, url, sha256, storage_key, content_type)
                           VALUES (%s, %s, %s, %s, %s) RETURNING id""",
                        (run_id, url, digest, key, resp.content_type),
                    ).fetchone()[0]

                # Psycopg pipelines the inserts while preserving per-row conflict handling.
                params = [(source_id, snapshot_id, doc.url, doc.title, doc.extract, doc.language,
                           doc.published_at, doc.publisher, doc.source_seen_at)
                          for doc in adapter.parse(resp.content)]
                seen += len(params)
                if not params:
                    continue
                with conn.cursor() as cur:
                    cur.executemany(
                        """INSERT INTO documents
                               (source_id, snapshot_id, url, title, extract, language,
                                published_at, publisher, source_seen_at)
                           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                           ON CONFLICT (url) DO NOTHING RETURNING id""",
                        params, returning=True,
                    )
                    while True:
                        inserted = cur.fetchone()
                        if inserted:
                            new_ids.append(inserted[0])
                        if not cur.nextset():
                            break
            new = len(new_ids)
            if new:
                label_sensitive(conn, commit=False)
                if early_tags:
                    # Same transaction as the privacy gate. Desk inference, translation,
                    # verification and the full reconciliation still run after collection.
                    from livable.tagging import tag_city_mentions
                    from livable.topics import label_topics

                    try:
                        with conn.transaction():
                            tag_city_mentions(conn, only=new_ids)
                            label_topics(conn, only=new_ids)
                    except psycopg.Error as exc:
                        print(f"early tags deferred to --tag ({type(exc).__name__})", file=sys.stderr)
    except (RobotsDisallowed, RuntimeError, ValueError, OSError) as exc:
        error = f"{type(exc).__name__}: {exc}"
        seen = new = 0
    except Exception as exc:  # parsing or network errors we did not anticipate
        error = f"{type(exc).__name__}: {exc}"
        seen = new = 0

    conn.execute(
        """UPDATE fetch_runs
              SET finished_at = now(), http_status = %s, items_seen = %s, items_new = %s, error = %s
            WHERE id = %s""",
        (status, seen, new, error, run_id),
    )
    conn.commit()
    return RunResult(run_id, seen, new, error)


def consecutive_failures(conn: psycopg.Connection, slug: str) -> int:
    """How many of the most recent finished runs for this source failed in a row."""
    rows = conn.execute(
        """SELECT r.error IS NOT NULL
             FROM fetch_runs r JOIN sources s ON s.id = r.source_id
            WHERE s.slug = %s AND r.finished_at IS NOT NULL
            ORDER BY r.started_at DESC, r.id DESC
            LIMIT 50""",
        (slug,),
    ).fetchall()
    count = 0
    for (failed,) in rows:
        if not failed:
            break
        count += 1
    return count


def hours_since_clean(conn: psycopg.Connection, slug: str) -> float:
    """Hours since this source was last read without an error, or since it was first tried."""
    return conn.execute(
        """SELECT extract(epoch FROM now() - coalesce(max(r.finished_at) FILTER (WHERE r.error IS NULL), min(r.started_at)))::float8 / 3600
             FROM fetch_runs r JOIN sources s ON s.id = r.source_id
            WHERE s.slug = %s""",
        (slug,),
    ).fetchone()[0] or 0.0


def due_sources(conn: psycopg.Connection) -> list[str]:
    """Prioritise news before long air/GDELT reads. Back off a failed or interrupted fast feed."""
    rows = conn.execute(
        """SELECT s.slug
             FROM sources s
             LEFT JOIN LATERAL (
                 SELECT started_at AS last, finished_at, error FROM fetch_runs
                  WHERE source_id = s.id ORDER BY started_at DESC, id DESC LIMIT 1
             ) r ON true
            WHERE s.active AND (r.last IS NULL OR r.last + CASE
                WHEN (r.finished_at IS NULL OR r.error IS NOT NULL) AND s.poll_interval < interval '20 minutes'
                  THEN interval '50 minutes'
                ELSE s.poll_interval END <= now())
            ORDER BY s.slug"""
    ).fetchall()
    due = [slug for (slug,) in rows if slug in ADAPTERS or slug in (OPENAQ_SLUG, METRO_SLUG)]
    slow = {OPENAQ_SLUG, METRO_SLUG, "gdelt-doc"}
    return sorted(due, key=lambda slug: slug in slow)


def report_failure(conn: psycopg.Connection, slug: str, error: str, asked_for: bool) -> int:
    """Log one failed read. 1 (fail the job) only when the source has been silent for a day: the next hourly run tries again,
    and three small failures in a row at one newspaper used to turn every run red and hide the ones that mattered."""
    hours = hours_since_clean(conn, slug)
    late = hours >= ALERT_HOURS
    print(f"{slug}: FAILED ({error}); {consecutive_failures(conn, slug)} failure(s) in a row, last clean read {hours:.0f} h ago"
          + ("  ALERT: no clean read for a day" if late else ""))
    return int(late or asked_for)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run LIVABLE source ingestion.")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--source", help="run one source by slug, even if inactive (smoke test)")
    group.add_argument("--due", action="store_true", help="run every active source that is due (for cron)")
    group.add_argument("--tag", action="store_true", help="run rule-based place tagging")
    group.add_argument("--verify-all", action="store_true",
                       help="re-check verification labels of every story (after changing the rules)")
    group.add_argument("--prune-snapshots", type=int, metavar="DAYS",
                       help="delete raw snapshot bytes older than DAYS (hashes are kept)")
    args = parser.parse_args(argv)

    url = os.environ.get("DATABASE_URL")
    if not url:
        print("DATABASE_URL is not set.", file=sys.stderr)
        return 2
    fetcher = HttpFetcher()

    exit_code = 0
    with psycopg.connect(url) as conn:
        if args.tag:
            from livable.tagging import tag_city_desks, tag_city_mentions

            # Hide sensitive stories first, so nothing is ever public before this rule ran.
            print(f"labelled {label_sensitive(conn)} sensitive item(s), hidden from public search")
            print(f"tagged {tag_city_mentions(conn)} city mention(s)")
            print(f"tagged {tag_city_desks(conn)} city-desk item(s)")
            from livable.topics import label_topics

            print(f"added {label_topics(conn)} topic label(s)")
            from livable.verify import run as verify

            stories, labels = verify(conn)
            from livable.news_delay import report

            try:
                with conn.transaction():
                    report(conn)
            except psycopg.Error as exc:
                print(f"news delay unavailable ({type(exc).__name__})", file=sys.stderr)
            print(f"grouped new items into {stories} story(ies); {labels} verification label(s) set or changed")
            return 0
        if args.verify_all:
            from livable.verify import run as verify

            stories, labels = verify(conn, full=True)
            print(f"re-checked every story; {labels} verification label(s) set or changed")
            return 0
        if args.prune_snapshots is not None:
            print(f"pruned {prune_snapshot_blobs(conn, args.prune_snapshots)} snapshot blob(s)")
            return 0
        if os.environ.get("SNAPSHOT_STORE", "local") == "postgres":
            store: SnapshotStore = PostgresSnapshotStore(conn)
        else:
            store = LocalSnapshotStore(Path(os.environ.get("SNAPSHOT_DIR", "./snapshots")))
        slugs = [args.source] if args.source else due_sources(conn)
        for slug in slugs:
            if slug in (OPENAQ_SLUG, METRO_SLUG):
                key = os.environ.get("OPENAQ_API_KEY")
                if not key:
                    print("openaq: OPENAQ_API_KEY is not set", file=sys.stderr)
                    exit_code = 1
                    continue
                if slug == METRO_SLUG:
                    aq = run_openaq(conn, fetcher, store, key, METRO_CITIES, METRO_SLUG, city_named_only=True)
                else:
                    aq = run_openaq(conn, fetcher, store, key)
                if aq.error:
                    exit_code |= report_failure(conn, slug, aq.error, bool(args.source))
                else:
                    print(f"{slug}: {aq.stations} stations, {aq.readings_new} new readings")
                continue
            if slug not in ADAPTERS:
                print(f"{slug}: no adapter yet", file=sys.stderr)
                exit_code = 1
                continue
            started = time.monotonic()
            result = run_source(conn, ADAPTERS[slug](), fetcher, store, early_tags=args.due)
            print(f"{slug}: source transaction {time.monotonic() - started:.2f}s")
            if result.error:
                exit_code |= report_failure(conn, slug, result.error, bool(args.source))
            else:
                print(f"{slug}: {result.items_seen} seen, {result.items_new} new")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
