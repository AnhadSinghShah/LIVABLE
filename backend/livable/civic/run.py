"""livable-civic daily | nightly | photos. Settings come from the environment; .github/workflows/complaints.yml runs it."""
import os
import sys

import httpx
import psycopg

from livable.civic import channels, digest, letters, nightly, publish, receipts, today
from livable.civic import photos as photo_check
from livable.civic.outside import PUBLIC, Mail, OutsideError, Photos, Push
from livable.migrate import database_url
from livable.radar.telegram import Telegram

env = os.environ.get


def photos(http, *bucket):
    return Photos(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), http, *bucket) if env("SUPABASE_URL") and env("SUPABASE_SECRET_KEY") else None


def tell(http, text):
    if env("TELEGRAM_BOT_TOKEN") and env("TELEGRAM_CHAT_ID"):
        Telegram(env("TELEGRAM_BOT_TOKEN"), env("TELEGRAM_CHAT_ID"), http).send(text)


def mail(http):
    return Mail(env("RESEND_API_KEY"), env("MAIL_FROM"), env("MAIL_REPLY_TO"), http) if env("RESEND_API_KEY") and env("MAIL_FROM") and env("MAIL_REPLY_TO") else None


def look(conn, http):
    store = photos(http)
    n = photo_check.check(conn, store) if store else {"photos_failed": 0}
    print(n)
    if store:
        shown = publish.run(conn, store, photos(http, PUBLIC))
        print(shown)
        n["photos_failed"] += shown["publish_failed"]
    return n["photos_failed"]


def daily(conn, http):
    look(conn, http)
    store, post, n = photos(http), mail(http), {"failed": 0}
    if store and post:
        n = digest.run(conn, channels(), store, post, today())
        waiting = conn.execute("SELECT count(*) FROM civic.complaints WHERE approved_on IS NULL AND hold IS DISTINCT FROM 'held by you' AND emptied_on IS NULL AND status NOT IN ('uploading', 'removed', 'fixed')").fetchone()[0]
        print(n, "waiting:", waiting)
        if n["sent"] or n["failed"]:
            tell(http, f"Complaints: {n['complaints']} sent to {n['sent']} departments. {n['failed']} departments failed and will be tried again. {waiting} waiting for your review: https://livable.today/admin")
        m = letters.monthly(conn, channels(), post, today())
        print(m)
        n["failed"] += m["months_failed"]
    else:
        print("The email keys are not set yet; nothing is sent.")
    if env("TELEGRAM_BOT_TOKEN"):
        print("weekly list:", letters.weekly(conn, channels(), lambda text: tell(http, text), today()))
    print("reminders:", nightly.remind(conn, channels()))
    if env("VAPID_PRIVATE_KEY") and env("MAIL_REPLY_TO"):
        print("browsers told:", digest.tell_browsers(conn, Push(env("VAPID_PRIVATE_KEY"), f"mailto:{env('MAIL_REPLY_TO')}", http)))
    return n["failed"]


def night(conn, http):
    print(receipts.make(conn, channels(), today()))
    print(nightly.tidy(conn, photos(http)))


def hourly(conn, http):
    print(receipts.make(conn, channels(), today()))  # the scorecard's month counts; making them again changes nothing that is the same
    return look(conn, http)


def main():
    job = {"daily": daily, "nightly": night, "photos": hourly}[sys.argv[1]]
    with psycopg.connect(database_url()) as conn, httpx.Client(timeout=60) as http:
        try:
            sys.exit(1 if job(conn, http) else 0)
        except OutsideError as exc:
            sys.exit(str(exc))


if __name__ == "__main__":
    main()
