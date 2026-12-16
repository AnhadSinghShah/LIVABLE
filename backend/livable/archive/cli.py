"""livable-archive: backfill and refresh the city archive.

    livable-archive --years 2005-2026      # first backfill
    livable-archive --recent               # this year and last (weekly refresh)
    livable-archive --auto                 # everything from 2010 (weekly: the dataset adds old years late)
"""

from __future__ import annotations

import argparse
import os
from datetime import date

import psycopg

from livable.archive import courts
from livable.fetch import HttpFetcher

# The dataset has almost nothing for the MP High Court before 2011 (checked 2026-12-16).
BACKFILL_FROM = 2010


def _years(spec: str) -> list[int]:
    if "-" in spec:
        lo, hi = (int(x) for x in spec.split("-", 1))
        return list(range(hi, lo - 1, -1))  # newest first, so a cut-off run keeps recent years
    return [int(spec)]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Fill LIVABLE's city archive from open court data.")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--years", help="a year or a range, e.g. 2014 or 2005-2026")
    g.add_argument("--recent", action="store_true", help="this year and last")
    g.add_argument("--auto", action="store_true", help="every year from 2010 to now; idempotent, about 2 minutes")
    args = p.parse_args(argv)
    this_year = date.today().year
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        if args.auto:
            years = _years(f"{BACKFILL_FROM}-{this_year}")
        else:
            years = [this_year, this_year - 1] if args.recent else _years(args.years)
        years = [y for y in years if courts.FIRST_YEAR <= y <= this_year]
        totals = courts.collect(conn, HttpFetcher(), years)
    print("archive:", ", ".join(f"{k} {v}" for k, v in totals.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
