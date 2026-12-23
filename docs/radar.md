# Private story radar

Suggests Instagram stories for Bhopal and Dehradun to the owner, with a three-step check, a score, a format and a filled kit.
Code: `backend/livable/radar/`. It runs in `collect.yml` after grouping, so as often as collection runs (about once an hour).

**Private.** This repository, its Actions logs and its issues are public. So:
- it writes to three places only: its own tables in the `radar` database schema (no public role can read it), the owner's Telegram chat, one Notion page;
- its log prints counts, never a headline, link, story number or error text. Do not add a `print` of a story, not even to debug;
- never put a real story in a test, a commit message, a pull request or an issue. `tests/test_radar.py` uses invented ones;
- the rules and weights in this folder are readable by anyone. The stories they pick are not.

## How a story is judged (`rules.py`)
1. **Independent sources:** 3 outlets with different owners, or an official source and 2 outlets. Owners come from `outlet_owners`; an outlet that is not listed there does not count, and the alert names it. Outlets whose headlines or article texts are copies count once.
2. **Primary source:** a `.gov.in` or `.nic.in` page linked in an article passes only when LIVABLE could read it and it shares four distinctive words with a headline. Otherwise the owner checks and taps "Primary checked".
3. **Consistency:** numbers by unit, dates, named places and named office-holders in the headlines, and deaths and injuries inside the articles. The first report must be under 48 hours old. Grouping keeps "12 dead" and "8 dead" apart, so the radar compares such neighbours again without their numbers.

| Status | Meaning |
|---|---|
| READY | all three |
| ALMOST | 1 and 3; the primary source needs the owner |
| WATCH | two independent sources |
| CONFLICT | sources disagree; shown, never suggested |
| HOLD | one source, copies, or over 48 hours old; never shown |
| BLOCKED | breaks a safety rule (`safety.py`); logged in `radar.blocks`, never shown |

An alert already sent whose story turns CONFLICT or BLOCKED is followed at once by a STOP message.

## Tuning
Everything is in `radar/config.json`: weights (they add up to 100), share of the daily-life points per topic, size steps, format limits, quiet hours, digest hour. The weekly report suggests changes and makes none.

## Articles
`article.py` reads each article of a story with two or more sources, obeying robots.txt and skipping sites that refuse AI crawlers by name. The text is never stored. Kept: death and injury counts, official links, rule hits, one-way hashes of phrases.

## Kits
`kit.py` fills fixed slots; the look is in `design-language.md`. Lines are pieces of headlines with their outlet, marked DRAFT: headlines belong to their publishers, so reword before posting. English made by machine is marked. `events.py` holds eight prepared kits and takes phone numbers only from Around.

## Secrets (Settings > Secrets and variables > Actions)
| Name | Needed for |
|---|---|
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | anything at all; without them the radar skips itself |
| `NOTION_TOKEN`, `NOTION_DIGEST_PAGE_ID` | the digest in Notion |
| `NOTION_TRACKS_DB_ID` | track suggestions. Columns: Name, Mood, Tempo, Length, Licence, Formats |
| `NOTION_VISUALS_DB_ID` | visual suggestions. Columns: Name, Place, Type, Source, Rights |
| `BUFFER_API_KEY` | post reach in the weekly report (read only) |

## Limits
- Rules read words, not meaning. A name is compared only when it follows an office ("Mayor ...") and its surname is in the list in `facts.py`. The checklist in each kit still has to be done by a person.
- Topics and most checks use headlines. When no article can be read, the alert says so.
- Safety rules cannot tell whether a person is named, so they block whole kinds of story.
- Taps are read at the next run, so a tap can take an hour to count. Telegram keeps them for 24 hours.
- The Buffer query follows Buffer's published examples and has not been run with a real key.
- Dehradun's place names are a short list written by hand.
