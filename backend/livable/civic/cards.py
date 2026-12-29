"""The picture WhatsApp, Instagram and X show beside a link: 1200 by 630, words only, drawn from what the page itself says. Used for cases (publish.py) and for the guides (backend/scripts/build_cards.py)."""
from __future__ import annotations

import io

from livable.civic import FRONTEND

INK, IVORY, STONE, BLUSH, MINT = "#0b0b0a", "#ece6d9", "#a29c90", "#f1bdb4", "#d5e4d7"
W, H, M = 1200, 630, 72


def _font(size: int, weight: int):
    from PIL import ImageFont
    f = ImageFont.truetype(str(FRONTEND / "fonts/inter-tight-latin.woff2"), size)
    f.set_variation_by_axes([weight])
    return f


def _wrap(font, text: str, most: int) -> list[str]:
    out, line = [], ""
    for w in text.split():
        if line and font.getlength(f"{line} {w}") > most:
            out.append(line)
            line = w
        else:
            line = f"{line} {w}".strip()
    return [*out, line]


def card(kick: str, title: str, big: str, foot: str, good: bool = False) -> bytes:
    """good: mint instead of blush, for a verified fix. The font holds Latin letters only, so give it English."""
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    d.text((M, 60), "LIVABLE", fill=IVORY, font=_font(40, 600))
    d.text((M + _font(40, 600).getlength("LIVABLE") + 4, 60), "*", fill=BLUSH, font=_font(40, 600))
    d.text((W - M, 66), kick, fill=STONE, font=_font(30, 500), anchor="ra")
    for size in (92, 80, 68, 56):
        lines = _wrap(f := _font(size, 500), title, W - 2 * M)
        if len(lines) <= 2:
            break
    y = 160
    for line in lines[:3]:
        d.text((M, y), line, fill=IVORY, font=f)
        y += int(size * 1.08)
    d.text((M, y + 26), big, fill=MINT if good else BLUSH, font=_font(56, 600))
    d.rectangle((M, 530, W - M, 532), fill="#34322d")
    d.text((M, 552), foot, fill=STONE, font=_font(28, 500))
    im.quantize(32).save(b := io.BytesIO(), "PNG", optimize=True)
    return b.getvalue()
