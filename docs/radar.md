# Private story radar

Tells the owner, by private Telegram message, which Bhopal and Dehradun stories are worth an Instagram post. It suggests; it never designs, publishes or drafts anything.
Code: `backend/livable/radar/`. It runs in `collect.yml` after grouping, so as often as collection runs (about once an hour).

**Private.** This repository, its Actions logs and its issues are public. So:
- it writes to two places only: its own tables in the `radar` database schema (no public role can read it) and the owner's Telegram chat;
- its log prints counts, never a headline, link, story number or error text. Do not add a `print` of a story, not even to debug;
- never put a real story in a test, a commit message, a pull request or an issue. `tests/test_radar.py` uses invented ones;
- the rules and weights in this folder are readable by anyone. The stories they pick are not.

## What gets sent
A story is sent once, when all of these hold (`rules.py`):
1. **2 independent sources that agree.** With 3 or more the message says VERIFIED ✅✅✅; with 2 it says "2 sources, not verified", at the top and above the sources (owner's choice, 2026-12-24). One owner is one source (`outlet_owners`; an outlet not listed there does not count). Copied headlines or article texts are one source. All official bodies together are one source. Sources whose numbers, dates, places or office-holders differ do not confirm each other: what they say goes under NOT CONFIRMED. If as many sources disagree as agree, nothing is sent. With only 2 that agree, one that disagrees is enough to stop it.
2. **Score 5 or more** out of 10.
3. **First reported under 48 hours ago.**
4. **No safety rule broken** (`safety.py`): sexual violence, children as victims or accused, an accusation or death from one outlet, communal or caste claims, treatment claims without an official source, disputed, private individuals. These are logged in the database and never shown.

Score 8 or more is sent as soon as it passes; the rest follow once every story has been judged. From 11 pm to 6 am only 9 or more is sent; the rest is judged again at 6.

**Updates.** A new independent source or a new number is sent as a reply to the first message, with only what is new, for 7 days. When a third source confirms a 2-source story, the reply says NOW VERIFIED. Grouping keeps "12 dead" and "14 dead" apart, so the radar compares such neighbours again without their numbers; that way a changed toll is a reply, not a second story. If a sent story later breaks a safety rule, one reply says not to post it.

## The message
Every headline, WHAT line and quoted number is a source's own words, with its outlet. Nothing is written by a model or translated, so Hindi headlines stay in Hindi. NUMBERS TO USE needs two independent sources; a number from one source is under NOT CONFIRMED. PHOTO is a file photo of the place from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA, with a named author), never of the event.

TONE is "light satire OK" only for a light topic with no word of death, accident, crime, health, disaster, religion or caste in any headline, and nothing of the kind found in the articles.

## Tuning
Everything is in `radar/config.json`: weights (they add up to 100; the score is a tenth of that), share of the daily-life points per topic, size steps, sources needed to send and to say VERIFIED, score limits, quiet hours.

## Articles
`article.py` reads the articles of stories with two or more sources, obeying robots.txt and skipping sites that refuse AI crawlers by name. The text is never stored. Kept: death and injury counts, rule hits, one-way hashes of phrases.

## Secrets and test
`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in Settings > Secrets and variables > Actions. Without them the radar skips itself.
To test: Actions > "radar sample" > Run workflow. It sends one invented story marked SAMPLE.
A send that fails is tried 3 more times, then again at the next run. If Telegram gives no answer at all, the story is not sent again, because it may have arrived.

## Limits
- Rules read words, not meaning. A name is compared only when it follows an office ("Mayor ...") and its surname is in the list in `facts.py`.
- Most checks use headlines. An article that cannot be read is not checked.
- Safety rules cannot tell whether a person is named, so they block whole kinds of story.
- "Time ago" is when the outlet published, or when LIVABLE first saw the story if the outlet gives no time.
- NOT CONFIRMED can list a piece that another source says in very different words.
- Few outlets cover Dehradun and allow collection. Several newspapers and TV sites refuse AI crawlers by name or block automated requests; they are left out.
- An outlet whose company could not be confirmed is counted under its own name (`note` in `outlet_owners`).
- Dehradun's place names are a short list written by hand.
