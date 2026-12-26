"""A database as Supabase has it, for the complaint tests: its two public roles, and a stand-in for its photo storage."""
import os
import secrets

import psycopg
import pytest

STORAGE = """
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets, name text, created_at timestamptz DEFAULT now(), UNIQUE (bucket_id, name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage, public TO anon, authenticated;
GRANT ALL ON storage.objects TO anon, authenticated; -- as Supabase does: only the row rules protect it
SELECT civic.open_bucket();
"""


@pytest.fixture()
def roles():
    if url := os.environ.get("TEST_DATABASE_URL"):
        with psycopg.connect(url, autocommit=True) as c:
            for r in ("anon", "authenticated"):
                try:
                    c.execute(f"CREATE ROLE {r}")
                except (psycopg.errors.DuplicateObject, psycopg.errors.UniqueViolation):
                    pass


@pytest.fixture()
def db(roles, conn):
    conn.execute(STORAGE)
    conn.commit()
    return conn


class Visitor:
    """Calls the database exactly as the website does: as the public role, from one internet address."""

    def __init__(self, db, ip="49.36.1.1"):
        self.db, self.ip, self.device = db, ip, secrets.token_hex(16)

    def sql(self, sql, args=()):
        with self.db.transaction():
            self.db.execute("SELECT set_config('request.headers', %s, true)", (f'{{"cf-connecting-ip": "{self.ip}"}}',))
            self.db.execute("SET LOCAL ROLE anon")
            cur = self.db.execute(sql, args)
            rows = cur.fetchall() if cur.description else None
            self.db.execute("RESET ROLE")  # inside an open transaction SET LOCAL would outlive this block
            return rows

    def call(self, fn, *args, **named):
        marks = ", ".join(["%s"] * len(args) + [f"{k} => %s" for k in named])
        return self.sql(f"SELECT {fn}({marks})", [*args, *named.values()])[0][0]

    def new(self, city="bhopal", need="garbage", what="Kachra 5 din se nahi utha", area="Kolar", pin="462042", look=None, **more):
        return self.call("complaint_new", city, need, what, area, pin, self.device, look or secrets.token_hex(8), **more)

    def upload(self, name):
        self.sql("INSERT INTO storage.objects (bucket_id, name) VALUES ('complaints', %s)", (name,))

    def file(self, **k):
        """A whole complaint: (code, owner's secret)."""
        n = self.new(**k)
        self.upload(n["photo"])
        self.upload(n["place"])
        self.call("complaint_done", n["code"], n["owner"], self.device)
        return n["code"], n["owner"]
