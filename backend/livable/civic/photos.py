"""Every new photo is opened and drawn again on the server, because the phone's own clean-up can be skipped by a script (docs/security.md, "Photos").
What is not a JPEG is deleted, and its complaint waits for the owner."""
from __future__ import annotations

from livable.civic.outside import OutsideError, clean


def check(conn, photos) -> dict:
    out = {"photos_checked": 0, "photos_refused": 0, "photos_failed": 0}
    for (name,) in conn.execute("SELECT o.name FROM storage.objects o WHERE o.bucket_id = 'complaints' AND NOT EXISTS (SELECT 1 FROM civic.photo_checks k WHERE k.name = o.name)").fetchall():
        try:
            try:
                photos.write(name, clean(photos.read(name)))
            except ValueError:
                photos.delete([name])
                # not listed as checked: while a complaint is still being sent, another file may come under the same name
                conn.execute("UPDATE civic.complaints SET hold = 'a photo was not a real picture', approved_on = NULL WHERE status <> 'uploading' AND %s IN (photo || '.jpg', photo_place || '.jpg')", (name,))
                conn.execute("UPDATE civic.complaints SET photo_after = NULL, after_on = NULL WHERE photo_after || '.jpg' = %s", (name,))
                conn.execute("UPDATE civic.complaints SET photo_still = NULL, still_on = NULL WHERE photo_still || '.jpg' = %s", (name,))
                out["photos_refused"] += 1
            else:
                conn.execute("INSERT INTO civic.photo_checks (name) VALUES (%s) ON CONFLICT DO NOTHING", (name,))
                out["photos_checked"] += 1
        except OutsideError as exc:
            print(f"one photo not checked: {exc}")
            out["photos_failed"] += 1
        conn.commit()
    return out
