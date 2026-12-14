"""Apply SQL migrations in db/migrations, in filename order, exactly once each.

Plain SQL files keep the schema readable by anyone, not only Python developers.
Applied migrations are recorded in schema_migrations with a checksum, so an edited
migration that was already applied is reported instead of silently ignored.
"""

from __future__ import annotations

import hashlib
import os
import sys
from pathlib import Path

import psycopg

DEFAULT_MIGRATIONS_DIR = Path(__file__).resolve().parents[2] / "db" / "migrations"


def database_url() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set. Copy .env.example to .env and load it.")
    return url


def apply_migrations(conn: psycopg.Connection, migrations_dir: Path = DEFAULT_MIGRATIONS_DIR) -> list[str]:
    """Apply pending migrations. Returns the filenames applied in this call."""
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS schema_migrations (
            filename   text PRIMARY KEY,
            sha256     text NOT NULL,
            applied_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.commit()

    applied = {
        name: digest
        for name, digest in conn.execute("SELECT filename, sha256 FROM schema_migrations")
    }
    newly_applied: list[str] = []

    for path in sorted(migrations_dir.glob("*.sql")):
        sql = path.read_text(encoding="utf-8")
        digest = hashlib.sha256(sql.encode("utf-8")).hexdigest()
        if path.name in applied:
            if applied[path.name] != digest:
                raise RuntimeError(
                    f"{path.name} was changed after it was applied. "
                    "Write a new migration instead of editing an applied one."
                )
            continue
        with conn.transaction():
            conn.execute(sql)
            conn.execute(
                "INSERT INTO schema_migrations (filename, sha256) VALUES (%s, %s)",
                (path.name, digest),
            )
        newly_applied.append(path.name)

    return newly_applied


def main() -> None:
    with psycopg.connect(database_url()) as conn:
        done = apply_migrations(conn)
    if done:
        print("Applied:", ", ".join(done))
    else:
        print("Database is up to date.")


if __name__ == "__main__":
    sys.exit(main())
