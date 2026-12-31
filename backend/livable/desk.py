"""Private maintenance desk. REMOTE_USER is a server-supplied subject, never a request parameter."""
from contextlib import contextmanager
from datetime import timedelta, timezone
from html import escape
from urllib.parse import parse_qs
from uuid import UUID, uuid4

import psycopg
from psycopg.rows import dict_row


class Conflict(Exception):
    """Refresh a stale queue before acting on a ticket."""


def clean(value, minimum, maximum):
    if not isinstance(value, str) or not minimum <= len(value.strip()) <= maximum or not value.isprintable():
        raise ValueError("invalid field")
    return value.strip()


@contextmanager
def workspace(conn, org, subject):
    """Start one transaction per request and clear identity on commit or rollback."""
    if conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE:
        raise RuntimeError("workspace requires an idle connection")
    with conn.transaction(), conn.cursor(row_factory=dict_row) as cur:
        cur.execute("SELECT set_config('desk.org',%s,true),set_config('desk.subject',%s,true)",
                    (clean(org, 1, 49), clean(subject, 1, 200)))
        cur.execute("""SELECT m.kind,m.subject,m.org,o.name FROM desk.member m
                       JOIN desk.organisation o ON o.slug=m.org WHERE m.org=%s AND m.subject=%s AND m.active""",
                    (org, subject))
        member = cur.fetchone()
        if not member:
            raise PermissionError
        yield Desk(cur, member)


class Desk:
    def __init__(self, cur, member):
        self.cur, self.member = cur, member

    def submit(self, request_id, issue, place):
        if self.member["kind"] != "resident":
            raise PermissionError
        args = (self.member["org"], self.member["subject"], UUID(str(request_id)),
                clean(issue, 3, 180), clean(place, 1, 80))
        self.cur.execute("""INSERT INTO desk.ticket(org,author,request_id,issue,place)
                            VALUES (%s,%s,%s,%s,%s)
                            ON CONFLICT (org,author,request_id) DO NOTHING RETURNING id""", args)
        row = self.cur.fetchone()
        if not row:
            self.cur.execute("""SELECT id FROM desk.ticket WHERE org=%s AND author=%s AND request_id=%s
                                AND issue=%s AND place=%s""", args)
            row = self.cur.fetchone()
        if not row:
            raise Conflict
        return row["id"]

    def change(self, ticket, version, state):
        if state not in ('working','review','confirmed','open') or not 1 <= int(version) < 2147483647:
            raise ValueError
        self.cur.execute("""UPDATE desk.ticket SET state=%s WHERE org=%s AND id=%s AND version=%s
                            RETURNING version""", (state,self.member["org"],UUID(str(ticket)),int(version)))
        if not self.cur.fetchone():
            raise Conflict

    def queue(self, closed=False, offset=0):
        self.cur.execute("""SELECT id,issue,place,state,version,created_at,updated_at,
                                   handler=%s AS mine,
                                   ARRAY(SELECT e.state FROM desk.event e WHERE e.org=t.org AND e.ticket=t.id
                                         ORDER BY e.version) AS history
                            FROM desk.ticket t WHERE org=%s AND (state='confirmed')=%s
                            ORDER BY updated_at DESC,id LIMIT 21 OFFSET %s""",
                         (self.member["subject"],self.member["org"],closed,offset))
        return self.cur.fetchall()

    def outcomes(self):
        """Count distinct requests, never staff claims, across the full visible queue."""
        if self.member["kind"] != "staff":
            raise PermissionError
        self.cur.execute("""SELECT count(*) FILTER (WHERE state='review') AS awaiting,
                                count(*) FILTER (WHERE state!='confirmed'
                                    AND created_at < now()-interval '48 hours') AS overdue,
                                count(*) FILTER (WHERE EXISTS (
                                  SELECT FROM desk.event e WHERE e.org=t.org AND e.ticket=t.id
                                  AND e.version>1 AND e.state='open')) AS reopened
                            FROM desk.ticket t WHERE org=%s""", (self.member["org"],))
        return self.cur.fetchone()

    def counts(self):
        self.cur.execute("""SELECT state,count(*) AS n FROM desk.ticket WHERE org=%s GROUP BY state""",
                         (self.member["org"],))
        return {r["state"]:r["n"] for r in self.cur.fetchall()}


COPY = {
    "open": ("Waiting", "बाकी"),
    "working": ("In progress", "काम जारी"),
    "review": ("Check the fix", "काम जांचें"),
    "confirmed": ("Confirmed", "पुष्टि हुई"),
}


def render(desk, hi, closed, page, nonce):
    """Server-rendered queue. No scripts, private client storage or external assets."""
    def t(en, hindi):
        return hindi if hi else en

    def url(history, index=0, hindi=hi):
        return f"?closed={int(history)}&amp;page={index}&amp;hi={int(hindi)}"

    def action(state, label):
        return f'<button name="state" value="{state}">{label}</button>'

    def ticket(row):
        state = row["state"]
        controls = ""
        if staff:
            if state == "open":
                controls = action("working", t("Take this", "काम लें"))
            elif state == "working" and row["mine"]:
                controls = action("review", t("Ask resident to check", "निवासी से जांच करवाएं"))
        elif state == "review":
            controls = (action("confirmed", t("Yes, fixed", "हाँ, ठीक हुआ")) +
                        action("open", t("Still broken", "अभी ठीक नहीं हुआ")))
        trail = " → ".join(COPY[s][hi] for s in row["history"])
        when = row["created_at"].astimezone(IST).strftime("%d/%m/%Y · %H:%M")
        return f"""<article>
          <div class="line"><strong>{COPY[state][hi]}</strong><span>#{str(row['id'])[:8]}</span></div>
          <h2>{escape(row['issue'])}</h2><p>{escape(row['place'])} · {when} IST</p>
          <details><summary>{t('History','अब तक')}</summary>{trail}</details>
          <form method="post"><input type="hidden" name="ticket" value="{row['id']}">
          <input type="hidden" name="version" value="{row['version']}">{controls}</form></article>"""

    IST = timezone(timedelta(hours=5, minutes=30))
    staff = desk.member["kind"] == "staff"
    counts = desk.counts()
    pending = sum(counts.values()) - counts.get("confirmed", 0)
    rows = desk.queue(closed, page * 20)
    stats = ""
    if staff:
        outcomes = desk.outcomes()
        labels = [("awaiting", t("Needs confirmation","पुष्टि बाकी")),
                  ("overdue", t("Active over 48h","48 घंटे से अधिक")),
                  ("reopened", t("Ever reopened","फिर से खुले"))]
        stats = '<dl>' + ''.join(f'<div><dt>{label}</dt><dd>{outcomes[key]}</dd></div>' for key,label in labels) + '</dl>'
    form = "" if staff or closed else f"""
      <details class="new"><summary>{t('Report a problem','समस्या बताएं')} ＋</summary>
      <form method="post">
        <input type="hidden" name="request_id" value="{uuid4()}">
        <label>{t('What needs fixing?', 'क्या ठीक करना है?')}<input name="issue" required minlength="3" maxlength="180"></label>
        <label>{t('Where? Use a shared area, such as Block C.', 'कहाँ? जैसे ब्लॉक सी।')}<input name="place" required maxlength="80"></label>
        <p>{t('Visible to staff. Leave out names, phone numbers and personal details.', 'कर्मचारी इसे देखेंगे। नाम, फ़ोन नंबर या निजी जानकारी न लिखें।')}</p>
        <button>{t('Send to staff','कर्मचारियों को भेजें')}</button>
      </form></details>"""
    cards = "".join(ticket(row) for row in rows[:20]) or f'<p>{t("No requests here.", "यहाँ कोई अनुरोध नहीं है।")}</p>'
    prev = f'<a href="{url(closed,page-1)}">{t("Previous", "पिछला")}</a>' if page else ""
    more = f'<a href="{url(closed,page+1)}">{t("Next", "अगला")}</a>' if len(rows)>20 else ""
    return f"""<!doctype html><html lang="{t('en','hi')}"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>{escape(desk.member['name'])} · LIVABLE</title>
      <style nonce="{nonce}">
      *{{box-sizing:border-box}}body{{background:#0b0b0a;color:#ece6d9;font:17px/1.5 system-ui;margin:0;overflow-wrap:anywhere}}
      main{{max-width:48rem;margin:auto;padding:18px}}a,summary,button{{color:#ece6d9;min-height:46px;display:inline-flex;align-items:center;cursor:pointer;text-underline-offset:5px}}
      header,nav,.line{{display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap}}
      header b{{letter-spacing:.06em}}strong,header span{{color:#f1bdb4}}h1{{font:normal clamp(36px,7vw,60px)/1.12 Georgia,serif;margin:16px 0 24px}}
      h2{{font-size:21px;margin:12px 0 2px}}p,.line span{{color:#c6bfb2;margin:4px 0 10px}}article{{border-top:1px solid #53504b;padding:20px 0}}
      dl{{display:flex;flex-wrap:wrap;gap:12px 24px;padding:16px 0;border-block:1px solid #53504b}}
      dl div{{flex:1 1 100px}}dt{{font-size:15px;color:#c6bfb2}}dd{{margin:0;font-size:26px;font-variant-numeric:tabular-nums}}
      .new{{border-radius:16px;background:#151514;padding:10px 18px}}summary{{width:100%;text-decoration:underline}}label{{display:block;margin:10px 0}}
      input,button{{font:inherit;padding:10px 14px;border-radius:12px;border:0;background:#ece6d9;color:#111110}}input{{display:block;width:100%;margin-top:6px}}
      button{{margin:6px 8px 0 0}}button+button{{background:#353332;color:#ece6d9}}nav{{margin:10px 0}}nav a[aria-current=true]{{color:#f1bdb4;font-weight:bold}}
      :focus-visible{{outline:3px solid #f1bdb4;outline-offset:3px}}
      </style><main>
      <header><b>LIVABLE<span>*</span></b><a lang="{t('hi','en')}" href="{url(closed,page,not hi)}">{t('हिंदी','English')}</a></header>
      <p>{escape(desk.member['name'])}</p>
      <h1>{t('Maintenance queue','मरम्मत की सूची') if staff else t('My requests','मेरे अनुरोध')}</h1>{stats}{form}
      <nav><a aria-current="{str(not closed).lower()}" href="{url(False)}">{t('Active','बाकी')} · {pending}</a>
      <a aria-current="{str(closed).lower()}" href="{url(True)}">{COPY['confirmed'][hi]} · {counts.get('confirmed',0)}</a></nav>
      {cards}<nav>{prev}{more}</nav></main></html>"""


def application(connect, origin):
    """Mount behind a trusted HTTPS identity gateway at /<organisation>."""
    import secrets
    from urllib.parse import urlsplit

    if not origin.startswith("https://") or urlsplit(origin).path or not urlsplit(origin).hostname:
        raise ValueError("expected one HTTPS origin without a trailing slash")

    def serve(env, start):
        nonce = secrets.token_hex(16)
        hi = False

        def reply(status, body="", extra=()):
            headers = [
                ("Cache-Control", "private, no-store"),
                ("X-Robots-Tag", "noindex, nofollow"),
                ("Referrer-Policy", "same-origin"),
                ("X-Content-Type-Options", "nosniff"),
                ("Content-Type", "text/html; charset=utf-8"),
                ("Content-Security-Policy", f"default-src 'none'; style-src 'nonce-{nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"),
            ]
            start(status, headers + list(extra))
            return [body.encode("utf-8")]

        user = env.get("REMOTE_USER")
        if not user:
            return reply("401 Unauthorized", "Sign in · लॉग इन करें")
        method = env["REQUEST_METHOD"]
        if method not in ("GET", "POST"):
            return reply("405 Method Not Allowed", extra=[("Allow", "GET, POST")])
        if method == "POST" and env.get("HTTP_ORIGIN") != origin:
            return reply("403 Forbidden")
        org = env["PATH_INFO"].removeprefix("/")
        try:
            query = parse_qs(env.get("QUERY_STRING", ""), max_num_fields=5)
            hi = query.get("hi") == ["1"]
            closed = query.get("closed") == ["1"]
            page = int(query.get("page", ["0"])[0])
            if not 0 <= page <= 100000:
                raise ValueError
            if method == "POST":
                size = int(env.get("CONTENT_LENGTH") or "0")
                if not 0 < size <= 4096 or env.get("CONTENT_TYPE") != "application/x-www-form-urlencoded":
                    raise ValueError
                data = parse_qs(env["wsgi.input"].read(size).decode(), max_num_fields=4, errors="strict")
                if any(len(v)!=1 for v in data.values()):
                    raise ValueError
                fields = {k: v[0] for k,v in data.items()}
            with connect() as conn, workspace(conn, org, user) as desk:
                if method == "GET":
                    html = render(desk, hi, closed, page, nonce)
                elif set(fields) == {"request_id","issue","place"}:
                    desk.submit(**fields)
                elif set(fields) == {"ticket","version","state"}:
                    desk.change(**fields)
                else:
                    raise ValueError
            if method == "POST":
                return reply("303 See Other", extra=[("Location", f"/{org}?hi={int(hi)}")])
            return reply("200 OK", html)
        except (PermissionError, psycopg.errors.InsufficientPrivilege):
            return reply("403 Forbidden", "Access denied · अनुमति नहीं है")
        except Conflict:
            return reply("409 Conflict", "Refresh the list · सूची दोबारा खोलें")
        except ValueError:
            return reply("400 Bad Request", "Check your entries · जानकारी जांचें")
        except psycopg.Error:
            return reply("503 Service Unavailable", "Try again shortly · थोड़ी देर में फिर कोशिश करें")
    return serve
