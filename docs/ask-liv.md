# Ask Liv

Liv answers questions about Bhopal from LIVABLE's own records, by voice or text, on every page.

| Part | File |
|---|---|
| Orb button, sheet, speech | `frontend/liv.js`, `frontend/liv.css` |
| Records, search, answers without AI, the check on every AI answer | `frontend/liv-records.js` (runs in the page and in the Worker) |
| `POST /api/ask` | `functions/api/ask.js` (Cloudflare Pages Function) |
| The AI: Cloudflare Workers AI, bound as `AI` | `wrangler.toml` |
| 30 AI answers a day per connection | `db/migrations/0028_ask_limit.sql` |
| Tests | `backend/tests/test_ask.py`, 30 questions in `backend/tests/fixtures/ask_questions.json` |

## How a question is answered

1. Emergencies, health and plain city problems are answered in the page. Nothing is sent. Health questions get hospitals and helplines only.
2. Anything else goes to `/api/ask`. It finds up to 12 records that fit. If none do, it says "I don't have that yet" without asking the AI.
3. The AI gets the question, up to three earlier turns that also went to the AI, and those records, and replies with a text and record ids.
4. The Worker drops ids it did not send, and every sentence with a number the cited records do not have, a number spelt out in words, a link, or an official's name from another record. The page fills in phone numbers, names, sources and dates from the records.
   Limit: this check covers numbers, links and known officials' names. It cannot catch a wrong sentence in plain words. That is what the source link on the card is for.

## Cost and limits

Free. There is no key and nothing to set up. The model is Google's Gemma 4 26B, run by Cloudflare, which [does not keep or train on the text](https://developers.cloudflare.com/workers-ai/platform/data-usage/).

- The [free allowance](https://developers.cloudflare.com/workers-ai/platform/pricing/) is 10,000 "neurons" a day for the whole Cloudflare account. A question uses about 20, so roughly 450 AI answers a day. It starts again at 5:30 AM in India.
- When it is used up, Liv says she cannot reach the answer. Emergencies, health and city problems keep working.
- On Cloudflare's free plan nothing can be charged. On its Workers Paid plan, more is billed at $0.011 per 1,000 neurons, about $0.23 per 1,000 questions.
- Migration 0028 must have run (the hourly collection does it after a merge). Before that, AI questions say Liv cannot be reached.

To check the real answers: `ASK_URL=https://livable.pages.dev node backend/tests/ask_run.mjs live`. It asks the 30 questions, prints each answer, and uses part of that connection's daily 30.

## Phone check

Nobody has run this yet. When the dialler opens for an emergency number, check the number and go back.

TalkBack or VoiceOver off:

1. The orb is at the bottom right of every page. Tap it. The sheet fills the screen and every button can be reached with a thumb.
2. Tap "No water in my home". Liv speaks, the card shows 155304. Tap Call: the dialler shows the same number.
3. Tap the mic. She says your voice goes to Google or Apple. Nothing is recorded yet. Tap again, allow the microphone, ask "ward 48 ka parshad kaun hai", then "aur unka number?".
4. Ask "aag lagi hai". 112 is on the screen at once.
5. Tap हिंदी and ask by voice in Hindi. If the phone has no Hindi voice she says so on the screen.
6. Close the sheet and open it again. The conversation is gone.
7. Block the microphone in the browser's settings. Typing still works.

TalkBack or VoiceOver on:

1. The first item on the page is "Ask Liv, voice assistant".
2. Open it. Focus is on the greeting and cannot leave the sheet. Back or Escape closes it and returns to the orb.
3. Ask something. Do Liv and the screen reader talk over each other? If so, turn "Sound on" off: the screen reader then reads the card itself.
4. Does the screen reader's own voice get picked up as your question? Earphones may help.
