#!/usr/bin/env python3
"""Draws the asterisk of LIVABLE* in halftone dots: python3 backend/art/dots.py > frontend/img/asterisk.svg (styles.css uses it as a mask, so the colour is the stylesheet's)."""
import math

SIZE, STEP, LEVELS = 480, 12, 7
rows = {}
for j in range(SIZE // STEP):
    for i in range(SIZE // STEP):
        x, y = (i + 0.5) * STEP, (j + 0.5) * STEP
        u, v = x - SIZE / 2, y - SIZE / 2
        near = min(math.dist((u, v), (t * math.cos(a), t * math.sin(a))) for a in (math.pi / 2 + k * math.pi / 3 for k in range(6)) for t in [max(0, min(178, u * math.cos(a) + v * math.sin(a)))])
        size = max(0.0, min(1.0, (62 - near) / 46)) * (0.72 + 0.28 * (1 - math.hypot(u, v) / 240))
        if (level := round(size * LEVELS)) > 0:
            rows.setdefault(level, []).append(f"M{x:g} {y:g}h0")
print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" fill="none" stroke="#000" stroke-linecap="round">' + "".join(f'<path stroke-width="{n * 11 / LEVELS:.1f}" d="{"".join(d)}"/>' for n, d in sorted(rows.items())) + "</svg>")
