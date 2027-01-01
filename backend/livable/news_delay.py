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
              f"missing={missing} invalid={invalid} sampled={len(rows)}")
