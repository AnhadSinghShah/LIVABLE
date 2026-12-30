#!/usr/bin/env python3
"""Paints the Upper Lake picture at the top of Around and Know Your City.

It lays about 150,000 brush strokes over the founder's photograph of the lake (big brush first, small last), each following
the shapes under it, in the site's own dusk colours. A painting made by software: the page says so.

  pip install opencv-python-headless numpy
  python3 backend/art/paint_lake.py photo.webp frontend/img/city      # the photograph is in git history as frontend/img/city/bhopal-3840.webp
"""
import sys
from pathlib import Path

import cv2
import numpy as np

rng = np.random.default_rng(7)


def grade(img):
    """Orange and blue noon colours to the board's dusk: plum shadows, stone and blush lights."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    light = lab[..., 0] / 255
    lab[..., 1] = 128 + (lab[..., 1] - 128) * 0.66 + 7 * (1 - abs(light - 0.55) * 1.4)
    lab[..., 2] = 128 + (lab[..., 2] - 128) * 0.46 - 3 * (1 - light)
    lab[..., 0] = 255 * np.clip(light * 0.9 - 0.02, 0, 1) ** 1.08
    return cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)


def flow(gray, sigma):
    """The direction a brush would follow: along edges, near level where nothing is there."""
    gx, gy = cv2.Sobel(gray, cv2.CV_32F, 1, 0), cv2.Sobel(gray, cv2.CV_32F, 0, 1)
    a, b, c = (cv2.GaussianBlur(m, (0, 0), sigma) for m in (gx * gx, gy * gy, gx * gy))
    b = b + 0.002  # a slight pull towards level strokes, as in water and evening sky
    return 0.5 * np.arctan2(2 * c, a - b) + np.pi / 2


def bristles(length, width):
    """One stroke's paint: uneven hairs, soft ends."""
    hairs = cv2.GaussianBlur(rng.random((width, 1)).astype(np.float32), (1, 3), 0)
    grain = cv2.GaussianBlur(rng.random((width, length)).astype(np.float32), (0, 0), sigmaX=max(1, length / 6), sigmaY=0.6)
    y = np.linspace(-1, 1, width)[:, None]
    x = np.linspace(-1, 1, length)[None]
    ends = 1 - 0.55 * cv2.GaussianBlur(rng.random((width, 2)).astype(np.float32), (1, 3), 0) - 0.18 * y ** 2  # every hair lifts off at its own place
    body = np.clip((1 - abs(y) ** 3) * 1.6, 0, 1) * np.clip((ends[:, :1] + x) * 5 + 1, 0, 1) * np.clip((ends[:, 1:] - x) * 5 + 1, 0, 1)
    return np.clip(body * (0.62 + 0.5 * hairs + 0.7 * (grain - 0.5)), 0, 1), (hairs - 0.5) * 16


def paint(img):
    h, w = img.shape[:2]
    out = cv2.GaussianBlur(img, (0, 0), w / 60).astype(np.float32)
    out = out * 0.9
    for width, step, ratio, blur in ((w // 34, w // 100, 4.5, 14), (w // 70, w // 190, 4.2, 7), (w // 150, w // 330, 3.6, 3), (w // 300, w // 560, 3.2, 1.4)):
        ref = cv2.GaussianBlur(img, (0, 0), blur).astype(np.float32)
        gray = cv2.cvtColor(ref.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        ang = flow(gray, max(3, width / 2))
        detail = cv2.GaussianBlur(abs(cv2.Laplacian(cv2.GaussianBlur(gray, (0, 0), max(1, width / 5)), cv2.CV_32F)), (0, 0), width / 2)
        small = width < w // 100
        cut = np.quantile(detail, 0.55 if width == w // 150 else 0.74) if small else -1
        brushes = [bristles(max(6, int(width * ratio * f)), max(3, width)) for f in np.linspace(0.6, 1.3, 14)]
        ys, xs = np.mgrid[0:h:step, 0:w:step]
        pts = np.stack([ys.ravel(), xs.ravel()], 1) + rng.integers(-step // 2, step // 2 + 1, (ys.size, 2))
        rng.shuffle(pts)
        for y, x in pts:
            if not (0 <= y < h and 0 <= x < w) or detail[y, x] < cut:
                continue
            tip, ridge = brushes[rng.integers(len(brushes))]
            bh, bw = tip.shape
            r = int(np.hypot(bh, bw) / 2) + 1
            m = cv2.getRotationMatrix2D((bw / 2, bh / 2), -np.degrees(ang[y, x]) + rng.normal(0, 6), 1)
            m[:, 2] += r - np.array([bw / 2, bh / 2])
            a = cv2.warpAffine(tip.astype(np.float32), m, (2 * r, 2 * r))
            k = cv2.warpAffine(np.repeat(ridge, bw, 1).astype(np.float32), m, (2 * r, 2 * r))
            y0, x0, y1, x1 = max(0, y - r), max(0, x - r), min(h, y + r), min(w, x + r)
            sy, sx = y0 - (y - r), x0 - (x - r)
            a = a[sy:sy + y1 - y0, sx:sx + x1 - x0, None]
            k = k[sy:sy + y1 - y0, sx:sx + x1 - x0, None]
            colour = ref[y, x] + rng.normal(0, 5) + rng.normal(0, 2.5, 3)
            out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - a) + (colour + k) * a
    return np.clip(out, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    src, to = cv2.imread(sys.argv[1]), Path(sys.argv[2])
    src = cv2.resize(src, (2400, 1350), interpolation=cv2.INTER_AREA)
    art = paint(grade(src))
    h, w = art.shape[:2]
    save = lambda name, im, q=80: cv2.imwrite(str(to / f"upper-lake-{name}.webp"), im, [cv2.IMWRITE_WEBP_QUALITY, q])
    fit = lambda im, width: cv2.resize(im, (width, width * im.shape[0] // im.shape[1]), interpolation=cv2.INTER_AREA)
    save("2400", art, 72), save("1600", fit(art, 1600)), save("900", fit(art, 900))
    save("tall", fit(art[:, w * 6 // 100: w * 6 // 100 + h * 3 // 4], 900))  # phones: the sun, the island and the first boats
    band = art[h * 30 // 100: h * 92 // 100]  # Around: the far shore, low and wide
    save("band", fit(band, 1600), 76), save("band-tall", fit(band[:, w * 6 // 100: w * 6 // 100 + band.shape[0] * 3 // 2], 860), 76)
