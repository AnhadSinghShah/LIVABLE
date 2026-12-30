# Handoff spec: LIVABLE overhaul, 30 December 2026

## Overview
Three pillars, no more: **Around** (who to call), **Fix It** (report and track), **Know Your City** (air, money, news, people). A person in a hurry, a 70-year-old or someone in an emergency opens `/`, taps a problem and sees one number. Two taps at most.

## Layout
| | Phone, up to 720px | Laptop, from 721px |
|---|---|---|
| Side space | `max(4vw, 16px)` (`--g`) | same; content at most 1180px (`--w`), Around 920px |
| Header | logo and ⋮, then three equal tabs | logo, three tabs with a line of purpose, ⋮ |
| Around | Water and Power 136px high, four more at 60px, 2 columns; page 1,197px, under 1.5 screens | Water and Power across two columns each, the other four in one row |
| Answer | call card, then area, then who fixes it | call card beside area and who |
| Footer map | 2 columns; on `/` two centred rows of three | one row |

Order on an answer: Back, search, emergency pills, problem, **Call**, other numbers ▾, zone, who fixes it, "Did the call work?", What to do next ▾, report it, source and date.

## Tokens (`frontend/styles.css`, `:root`)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0B0B0A` | canvas |
| `--bg2` | `#151514` | a surface, with no outline; never one inside another |
| `--hov` | `#1C1B19` | the same surface under a mouse, lifted 2px (`--lift`: .25s `cubic-bezier(.22,1,.36,1)`) |
| `--ld` | `rgba(236,230,217,.07)` | divider between rows and sections only |
| `--sf`, `--hs` | Instrument Serif, 42px, 60px on laptop | page headlines. In Hindi: the phone's Devanagari at `--h1` |
| `.hword` | 72px to 168px | the city's name on `/city` only |
| `--iv` | `#ECE6D9` | text, main button |
| `--mut` | `#A29C90` | secondary text on night. On ivory use `--mut2` `#58544C`: stone is too pale there |
| `--deep` | `#96434F` | accent on ivory only |
| `--blush` | `#F1BDB4` | accent on night, emergency |
| `--mint` / `--lav` | `#D5E4D7` / `#CDC5E0` | air only / public money only |
| `--bd` | `rgba(236,230,217,.28)` | outline of a second button |
| `--h1` | 34px, 44px on laptop, -0.03em | figures, and Hindi headlines |
| `--h2` | 20px, 22px on laptop | sections |
| `--b` | 17px, line 1.55 | body, card titles, buttons |
| `--s` | 15px | smallest readable text |
| `--xs` | 12px capitals | status tags and dates only |
| Hindi | body 19px, small 17px, line 1.65 | `:lang(hi)` changes the tokens, so nothing else needs a rule |

## Components
| Component | Class | Rules |
|---|---|---|
| Main button | `.btn.iv` | ivory fill, night text, 999px, at least 44px high. One per view |
| Second button | `.btn` | outline only |
| Opens something | `summary`, `.ar-dd` | always the ▾; it turns when open |
| Status tag | `.lab` | 6px corners, 12px capitals. Never a pill, never clickable |
| Emergency pill | `.ar-bar a` | 112, 100, 101, 108 identical: `rgba(241,189,180,.12)`, blush text, phone icon |
| Problem tile | `.ar-t` | 20px icon, 1.5px line, one colour, plain English or plain Hindi |
| Back | `.bk a`, `#nmBack` | first thing on every page but the three front pages |
| Footer map | `footer .map` | ten links, written by `BAND`; six on `/` and `/hi/`, by `HOME_BAND`, in `build_site_pages.py` |
| Not emailed | `.tk-direct` | officer, phone, ward, 155304, 181. More than three zones: folded |

## States
| Element | State | Behaviour |
|---|---|---|
| Buttons | hover, pressed, focus | lighter outline or fill; scale .96 to .98; 2px blush ring |
| Refresh | Around | problem and city in the address; words, area, folds and scroll in the tab's history |
| | `/city` | city, section and offset, MP tab, open figure |
| | `/reel` | city and card in the address |
| | `/report` | step, answers and photos in the tab until sent. A new visit starts clean |
| News | loading | saved stories with their time stay |
| | failed | three tries, then the last good answer, then the saved stories. Never an empty list |
| Swipe preview | no data | not drawn |
| Beta city | thin data | one line in the hero; parts not checked are left out |
| No officer known | | 155304 and 181 only; no guess |

## Edge cases
- A PIN can cross several zones: every zone is listed and the page says to ask. A zone is "likely", never certain.
- Emergency, women's and child helplines and health words are never written into the address.
- Long Hindi names wrap; a case code never does. Tags wrap inside a narrow number card.
- Without scripts, `/` still lists every number, and cases, guides and the scorecard are complete.
- "Officially reported" only when an official body is the source.

## Motion
| Element | Trigger | Animation | Time |
|---|---|---|---|
| Buttons | hover, press | colour, scale | 200ms, 150ms |
| ▾ | open | half turn | 200ms |
| Swipe preview | every 3.4s on screen | top card slides up | 420ms |
| `/city` hero | city change | closes, swaps, opens | 380ms, about 1s |

All of it stops with "reduce motion".

## Accessibility
- Order of focus follows the reading order; "Skip to content" comes first.
- Phone links are read digit by digit ("Call 1 5 5 3 0 4").
- An answer moves focus to its heading. Counts and results use `aria-live="polite"`.
- Contrast: ivory on night 15.8, stone on night 7.2, blush on night 11.9, deep blush on ivory 5.3.
- Not tested with a screen reader or on real phones yet.
