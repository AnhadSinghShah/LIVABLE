"""The outside services: the private photo store, the email service and browser messages. Errors carry a status only, never an address or a key."""
from __future__ import annotations

import base64
import json
import time
from urllib.parse import urlsplit

import httpx

BUCKET = "complaints"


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
    """The private bucket, with the project's secret key (docs/complaints.md, "Set up by hand")."""

    def __init__(self, url: str, key: str, client: httpx.Client) -> None:
        self._url, self._client, self._head = url.rstrip("/"), client, {"apikey": key}

    def read(self, name: str) -> bytes:
        return _ask(self._client, "photo", "GET", f"{self._url}/storage/v1/object/{BUCKET}/{name}", headers=self._head).content

    def links(self, names: list[str], days: int) -> dict[str, str]:
        if not names:
            return {}
        rows = _ask(self._client, "photo links", "POST", f"{self._url}/storage/v1/object/sign/{BUCKET}", headers=self._head, json={"expiresIn": days * 86400, "paths": names}).json()
        if any(not r.get("signedURL") for r in rows):
            raise OutsideError("photo links: a photo is missing")
        return {r["path"]: f"{self._url}/storage/v1{r['signedURL']}" for r in rows}

    def delete(self, names: list[str]) -> None:
        for i in range(0, len(names), 100):
            _ask(self._client, "photo delete", "DELETE", f"{self._url}/storage/v1/object/{BUCKET}", headers=self._head, json={"prefixes": names[i:i + 100]})


def camera_notes(photo: bytes) -> bool:
    """True when a JPEG still carries anything a camera writes beside the picture, or is not a JPEG. The phone cuts these (photo.js); this is for a sender who skipped the page."""
    if photo[:2] != b"\xff\xd8":
        return True
    i = 2
    while i + 4 <= len(photo):
        if photo[i] != 0xFF:
            return True
        marker = photo[i + 1]
        if marker == 0xDA:
            return False
        if 0xE1 <= marker <= 0xEF and marker != 0xEE or marker == 0xFE:
            return True
        i += 2 + int.from_bytes(photo[i + 2:i + 4], "big")
    return True


class Mail:
    """Resend (https://resend.com/docs/api-reference/emails/send-email). The same key within 24 hours never sends twice."""

    def __init__(self, key: str, sender: str, reply_to: str, client: httpx.Client) -> None:
        self._key, self._sender, self._reply, self._client = key, sender, reply_to, client

    def send(self, to: str, subject: str, html: str, text: str, once: str) -> None:
        try:
            r = self._client.post("https://api.resend.com/emails", headers={"Authorization": f"Bearer {self._key}", "Idempotency-Key": once},
                                  json={"from": self._sender, "to": [to], "reply_to": self._reply, "subject": subject, "html": html, "text": text})
        except httpx.HTTPError as exc:
            raise OutsideError(f"email: {type(exc).__name__}") from None
        # the photo links differ on a second try, so the service answers "same key, other text": the first try did go out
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
