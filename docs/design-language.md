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

Type, shapes, components and states are in [overhaul-handoff.md](overhaul-handoff.md).
