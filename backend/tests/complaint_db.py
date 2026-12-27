"""A database as Supabase has it, for the complaint tests: its two public roles, and a stand-in for its photo storage."""
import os
import secrets

import psycopg
import pytest

STORAGE = """
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets, name text, metadata jsonb, created_at timestamptz DEFAULT now(), UNIQUE (bucket_id, name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage, public TO anon, authenticated;
GRANT ALL ON storage.objects TO anon, authenticated; -- as Supabase does: only the row rules protect it
SELECT civic.open_bucket();
"""
# Supabase's vault and its http extension. The token "a-real-person" passes; http_calls keeps what Cloudflare would have been sent.
HUMAN = """
DROP SCHEMA IF EXISTS vault CASCADE; DROP SCHEMA IF EXISTS extensions CASCADE; CREATE SCHEMA vault; CREATE SCHEMA extensions;
CREATE TABLE vault.decrypted_secrets (name text, decrypted_secret text);
INSERT INTO vault.decrypted_secrets VALUES ('turnstile_secret', 'the-secret');
CREATE TABLE extensions.http_calls (uri text, body jsonb);
CREATE TYPE extensions.http_request AS (method text, uri varchar, headers text[], content_type varchar, content varchar);
CREATE FUNCTION extensions.http_set_curlopt(varchar, varchar) RETURNS boolean LANGUAGE sql AS 'SELECT true';
CREATE FUNCTION extensions.http(r extensions.http_request, OUT status int, OUT content varchar) LANGUAGE plpgsql AS $$
DECLARE b jsonb := r.content::jsonb;
BEGIN
    INSERT INTO extensions.http_calls VALUES (r.uri, b);
    status := 200;
    content := CASE WHEN b->>'secret' <> 'the-secret' THEN '{"success": false, "error-codes": ["invalid-input-secret"]}'
                    WHEN b->>'response' = 'a-real-person' THEN '{"success": true, "action": "fixit", "error-codes": []}'
                    WHEN b->>'response' = 'another-form' THEN '{"success": true, "action": "login", "error-codes": []}'
                    WHEN b->>'response' = 'cloudflare-page' THEN '<html>502</html>'
                    ELSE '{"success": false, "error-codes": ["invalid-input-response"]}' END;
END $$;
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
    conn.execute(HUMAN)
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
        return self.call("complaint_new", city, need, what, area, pin, self.device, look or secrets.token_hex(8), **{"p_human": "a-real-person"} | more)

    def upload(self, name, kind="image/jpeg", size=250_000):
        self.sql("INSERT INTO storage.objects (bucket_id, name, metadata) VALUES ('complaints', %s, jsonb_build_object('mimetype', %s::text, 'size', %s::bigint))", (name, kind, size))

    def file(self, **k):
        """A whole complaint: (code, owner's secret)."""
        n = self.new(**k)
        self.upload(n["photo"])
        self.upload(n["place"])
        self.call("complaint_done", n["code"], n["owner"], self.device)
        return n["code"], n["owner"]
