"""The complaint tables as one zip of CSV files, and back (docs/security.md, "Backups").

    python scripts/complaints_backup.py save complaints.zip
    python scripts/complaints_backup.py load complaints.zip     only into a database with no complaints

Photos are not in it, nor the tables LEFT_OUT names. Prints counts only: the weekly log is public."""
import io
import sys
import zipfile

import psycopg
from psycopg import sql

from livable.migrate import database_url

# Kept for hours or days, made again by the next check, or (pushes) a browser's address that must go when its complaint closes.
LEFT_OUT = {"phones", "acts", "pushes", "photo_checks", "channel_checks"}


def tables(conn) -> list[str]:
    names = {n for (n,) in conn.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'civic'")} - LEFT_OUT
    return sorted(names, key=lambda n: (n != "complaints", n))  # the others point to complaints


def save(conn, path: str) -> dict:
    conn.rollback()
    conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ  # every table as it was at one moment
    out = {}
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for t in tables(conn):
            with conn.cursor() as cur, z.open(f"{t}.csv", "w") as f, cur.copy(sql.SQL("COPY civic.{} TO STDOUT (FORMAT csv, HEADER)").format(sql.Identifier(t))) as rows:
                for part in rows:
                    f.write(part)
            out[t] = conn.execute(sql.SQL("SELECT count(*) FROM civic.{}").format(sql.Identifier(t))).fetchone()[0]
    conn.rollback()
    return out


def load(conn, path: str) -> dict:
    """All or nothing. Refuses a database that has complaints, so a restore never overwrites newer ones."""
    out = {}
    with conn.transaction(), zipfile.ZipFile(path) as z:
        if conn.execute("SELECT EXISTS (SELECT 1 FROM civic.complaints)").fetchone()[0]:
            raise SystemExit("This database already has complaints. Nothing was changed.")
        for t in tables(conn):
            if f"{t}.csv" not in z.namelist():  # a table newer than the backup
                continue
            table, data = sql.Identifier(t), z.read(f"{t}.csv")
            columns = [sql.Identifier(c) for c in io.StringIO(data.decode()).readline().strip().split(",")]
            conn.execute(sql.SQL("DELETE FROM civic.{}").format(table))  # what the migrations put there
            with conn.cursor() as cur, cur.copy(sql.SQL("COPY civic.{} ({}) FROM STDIN (FORMAT csv, HEADER)").format(table, sql.SQL(", ").join(columns))) as rows:
                rows.write(data)
            out[t] = conn.execute(sql.SQL("SELECT count(*) FROM civic.{}").format(table)).fetchone()[0]
            if conn.execute("SELECT 1 FROM information_schema.columns WHERE table_schema = 'civic' AND table_name = %s AND column_name = 'id' AND is_identity = 'YES'", (t,)).fetchone():
                conn.execute(sql.SQL("SELECT setval(pg_get_serial_sequence({}, 'id'), greatest((SELECT max(id) FROM civic.{}), 1))").format(sql.Literal(f"civic.{t}"), table))
    return out


if __name__ == "__main__":
    with psycopg.connect(database_url()) as c:
        print({"save": save, "load": load}[sys.argv[1]](c, sys.argv[2]))
