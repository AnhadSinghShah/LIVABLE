"""The outside services: the private photo store, the email service and browser messages. Errors carry a status only, never an address or a key."""
from __future__ import annotations

import base64
import io
import json
import time
from urllib.parse import urlsplit

import httpx

BUCKET, PUBLIC = "complaints", "cases"  # the private photos, and the copies the reporter let LIVABLE show (publish.py)


class OutsideError(Exception):
    pass


def _ask(client, what, method, url, **kw):
    try:
        r = client.request(method, url, **kw)
    except httpx.HTTPError as exc:
        raise OutsideError(f"{what}: {type(exc).__name__}") from None
    if r.status_code >= 400:
        raise OutsideError(f"{what}: HTTP {r.status_code}") from None
    return r


class Photos:
    """One of the two buckets, with the project's secret key (docs/complaints.md, "Set up by hand")."""

    def __init__(self, url: str, key: str, client: httpx.Client, bucket: str = BUCKET) -> None:
        self._url, self._client, self._head, self._bucket = url.rstrip("/"), client, {"apikey": key}, bucket

    def read(self, name: str) -> bytes:
        return _ask(self._client, "photo", "GET", f"{self._url}/storage/v1/object/{self._bucket}/{name}", headers=self._head).content

    def write(self, name: str, photo: bytes) -> None:
        _ask(self._client, "photo write", "PUT", f"{self._url}/storage/v1/object/{self._bucket}/{name}", headers=self._head | {"Content-Type": "image/jpeg"}, content=photo)

    def add(self, name: str, picture: bytes, kind: str = "image/jpeg") -> None:
        _ask(self._client, "photo add", "POST", f"{self._url}/storage/v1/object/{self._bucket}/{name}", headers=self._head | {"Content-Type": kind, "x-upsert": "true", "Cache-Control": "max-age=86400"}, content=picture)

    def delete(self, names: list[str]) -> None:
        for i in range(0, len(names), 100):
            _ask(self._client, "photo delete", "DELETE", f"{self._url}/storage/v1/object/{self._bucket}", headers=self._head, json={"prefixes": names[i:i + 100]})


def opened(photo: bytes):
    """The picture alone, the right way up, without anything a camera noted. ValueError when it is not a JPEG."""
    from PIL import Image, ImageOps
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(photo), formats=["JPEG"])).convert("RGB")
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("not a picture") from exc
    im.info = {}  # Pillow would copy a camera's comment into the new file
    return im


def clean(photo: bytes, side: int = 1600) -> bytes:
    """The photo as it stays in the private bucket: drawn again, at most 1600 px like the page makes it."""
    im = opened(photo)
    im.thumbnail((side, side))
    im.save(b := io.BytesIO(), "JPEG", quality=85)
    return b.getvalue()


def stamped(photo: bytes, code: str, most: int) -> bytes:
    """The photo as it goes in an email: at most `most` bytes, the complaint's code written across the bottom, and nothing a camera noted. ValueError when it is not a picture."""
    from PIL import ImageDraw, ImageFont
    im = opened(photo)
    for side in (1280, 1024, 800, 640, 480):
        im.thumbnail((side, side))
        out = im.copy()
        draw, bar = ImageDraw.Draw(out), max(22, out.width // 18)
        draw.rectangle((0, out.height - bar, out.width, out.height), fill="black")
        draw.text((bar // 3, out.height - bar // 2), f"{code}  LIVABLE", fill="white", font=ImageFont.load_default(bar * 0.62), anchor="lm")
        for quality in (80, 65, 50):
            out.save(b := io.BytesIO(), "JPEG", quality=quality)
            if b.tell() <= most:
                return b.getvalue()
    return b.getvalue()


class Mail:
    """Resend (https://resend.com/docs/api-reference/emails/send-email). The same key within 24 hours never sends twice."""

    def __init__(self, key: str, sender: str, reply_to: str, client: httpx.Client) -> None:
        self._key, self._sender, self._reply, self._client = key, sender, reply_to, client

    def send(self, to: str, subject: str, html: str, text: str, once: str, files: dict[str, bytes] | None = None) -> None:
        try:
            r = self._client.post("https://api.resend.com/emails", headers={"Authorization": f"Bearer {self._key}", "Idempotency-Key": once},
                                  json={"from": self._sender, "to": [to], "reply_to": self._reply, "subject": subject, "html": html, "text": text,
                                        "attachments": [{"filename": n, "content": base64.b64encode(b).decode(), "content_type": "image/jpeg"} for n, b in (files or {}).items()]})
        except httpx.HTTPError as exc:
            raise OutsideError(f"email: {type(exc).__name__}") from None
        # a day counted, or a complaint approved, since the first try changes the text, so the service answers "same key, other text": the first try did go out
        if r.status_code == 409 and "invalid_idempotent_request" in r.text:
            return
        if r.status_code >= 400:
            raise OutsideError(f"email: HTTP {r.status_code}")


class Push:
    """An empty message to a browser (RFC 8030, signed as RFC 8292 asks). sw.js shows one fixed line, so the browser's maker learns nothing."""

    def __init__(self, private_key: str, contact: str, client: httpx.Client) -> None:
        from cryptography.hazmat.primitives.asymmetric import ec
        self._sk = ec.derive_private_key(int.from_bytes(_unb64(private_key), "big"), ec.SECP256R1())
        self._contact, self._client = contact, client

    @property
    def public(self) -> str:
        n = self._sk.public_key().public_numbers()
        return _b64(b"\x04" + n.x.to_bytes(32, "big") + n.y.to_bytes(32, "big"))

    def token(self, endpoint: str, now: float) -> str:
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
        u = urlsplit(endpoint)
        claims = {"aud": f"{u.scheme}://{u.netloc}", "exp": int(now) + 12 * 3600, "sub": self._contact}
        head = ".".join(_b64(json.dumps(x, separators=(",", ":")).encode()) for x in ({"typ": "JWT", "alg": "ES256"}, claims))
        r, s = decode_dss_signature(self._sk.sign(head.encode(), ec.ECDSA(hashes.SHA256())))
        return head + "." + _b64(r.to_bytes(32, "big") + s.to_bytes(32, "big"))

    def send(self, endpoint: str) -> bool:
        """False when that browser no longer takes messages."""
        try:
            r = self._client.post(endpoint, headers={"TTL": "259200", "Authorization": f"vapid t={self.token(endpoint, time.time())}, k={self.public}"})
        except httpx.HTTPError as exc:
            raise OutsideError(f"push: {type(exc).__name__}") from None
        if r.status_code in (404, 410):
            return False
        if r.status_code >= 400:
            raise OutsideError(f"push: HTTP {r.status_code}")
        return True


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
