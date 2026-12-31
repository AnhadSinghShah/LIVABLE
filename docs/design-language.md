# Brand colours

The full guide (type, layout, voice, reels) is the "LIVABLE design language and promotion" doc. This page fixes the colours the code uses.

| Name | Hex | CSS | Job |
|---|---|---|---|
| Night | `#0B0B0A` | `--bg` | Page background |
| Elevated surface | `#151514` | `--bg2` | A card on night, with no outline. Never one card inside another |
| Ivory | `#ECE6D9` | `--iv` | Text on dark, main light panel |
| Paper | `#EFE9DC` | `.paper` | What a person acts on or keeps: an answer, a saved number, a case. Ink `#111110`, second text `#55514A` |
| Stone | `#A29C90` | `--mut` | Secondary text on dark |
| Blush | `#F1BDB4` | `--blush` | Accent on dark: asterisk, focus ring, "No public update found" |
| Deep blush | `#96434F` | `--deep` | Accent on ivory: over the limit, chart highlights; the emergency panel, with ivory text |
| Mint | `#D5E4D7` | `--mint` | Air quality only |
| Lavender | `#CDC5E0` | `--lav` | Public money only |

- Contrast: blush on night 11.9 to 1, deep blush on ivory 5.3 to 1, ivory on deep blush 5.3 to 1. Never set blush text on ivory, or deep blush text on night.
- LIVABLE must not look like a party. No saffron, orange or rust, and no strong party colours, in the interface, the logo or posts.
- Two exceptions. The rough air quality bands (`.band`) keep an orange and a red step, because they mean "poor" and worse. The painted lake and the drawn skies keep their own sunset colours.

## Everyone can use it

LIVABLE is for five age groups at the same time: 8 to 15, 16 to 24, 25 to 40, 41 to 60, and over 60. It is also for people using the internet for the first time, people who read little, who see poorly or whose hands are unsteady, people who read Hindi first, and people with an old phone or a slow connection. One design serves them all: there is no separate "easy" mode.

Before a design decision is final, ask:

1. Would a 70-year-old know what to do without help?
2. Would a child understand the words and the signs?
3. Would a Gen Z reader find it current and quick?
4. Would someone who does not know gestures find every important action?
5. Does it work well on an old, cheap Android phone?
6. Would someone under stress find the information fast?

Rules that follow from this:

- An important place is at most two deliberate taps away, where practical.
- A control looks like one and says what it does. Nothing works by a gesture only: a swipe always has a button beside it.
- Text is comfortable to read and controls are at least 44 pixels high. A link inside a sentence, and small second controls, are at least 24.
- Show the important thing first and the rest on request, but do not stack one "more" inside another.
- Plain, human words. One idea and one language at a time; the other language is one tap away.
- Nothing moves by itself while a person is reading.
- WCAG 2.2 AA is the target. Say what was checked, never that a design is accessible to all.
- The first screen has its content in the page itself, so it shows on a slow line and without scripts.

When two of these pull apart: understanding goes before brevity, reading size before fitting on one screen, a visible label before a cleaner look, and an accurate original before a smooth translation.

A check against the five groups by the maker is a guess with reasons. Only sessions with real people are usability testing; write which one it was.

Type, shapes, components and states are in [overhaul-handoff.md](overhaul-handoff.md).
