"""Send to the owner's private Telegram chat. The radar sends nothing anywhere else."""

from __future__ import annotations

import time

import httpx

TELEGRAM_MAX = 4000  # Telegram allows 4096
WAITS = (1, 3, 9)    # seconds before each of the 3 retries


class TelegramError(Exception):
    """Carries only a status: a full error could print the token or a story into the public Actions log."""


class Unsure(TelegramError):
    """Sent, but no answer came back. Telegram may have delivered it, so sending again could repeat a story."""


class Telegram:
    def __init__(self, token: str, chat_id: str, client: httpx.Client) -> None:
        self._url = f"https://api.telegram.org/bot{token}/sendMessage"
        self.chat_id, self._client = chat_id, client

    def send(self, text: str, reply_to: int | None = None) -> int:
        """Plain text, so nothing in a headline is read as formatting. Returns the message's id."""
        body = {"chat_id": self.chat_id, "text": text, "link_preview_options": {"is_disabled": True}}
        if reply_to:
            body["reply_parameters"] = {"message_id": reply_to, "allow_sending_without_reply": True}
        for wait in (*WAITS, None):
            try:
                r = self._client.post(self._url, json=body)
                data = r.json()
                if r.status_code < 400 and data.get("ok"):
                    return data["result"]["message_id"]
                why = f"HTTP {r.status_code}"
                wait = wait and max(wait, min(60, (data.get("parameters") or {}).get("retry_after", 0)))
            except httpx.ReadTimeout:
                raise Unsure("Telegram: no answer, so it was not sent again") from None
            except (httpx.HTTPError, ValueError) as exc:
                why = type(exc).__name__
            if wait:
                time.sleep(wait)
        raise TelegramError(f"Telegram: {why}, tried {len(WAITS) + 1} times") from None
