# The reel (frontend/reel.html)

A swipeable, one-card-per-screen feed for a city. Built 2026-12-15 as a prototype.

## Card kinds

| Kind | Where it comes from | What it may say |
| --- | --- | --- |
| `live` air | `latest_air_quality`, `air_quality_series` | Shown only while the newest reading is under 3 hours old. Hourly readings are highlighted above India's 24-hour limits (PM2.5 60, PM10 100) but only *judged* when one station has readings in 16+ different hours of the last 24. |
| `live` desk | `search_documents` (city, last 24 hours, max 6) | English headlines, or the English machine translation of a Hindi one (labelled, with the paper's own headline one tap away; garbled translations dropped). Chosen and ordered by `select()` in `brief.js`, as Today is. Untranslated Hindi stories are counted on the last card, not shown. Headline as published, publisher, date rule from the main site. Crime stories are left out of the reel. Stories that already have a researched card are skipped. |
| `record` | `frontend/reel-cards.js`, researched by hand | Must cite a working source URL with its publication date and the date LIVABLE checked it. Allegations are attributed ("the petitioner says"), never in our words. |
| `sample` | `frontend/reel-cards.js` | Format preview. Says "Sample · format preview, no real data" on screen. Contains no numbers. |

## Moving between cards

Next and Back buttons at the foot, the arrow keys, or a swipe. Numbers do not count up: a wrong figure was on screen while they did.

## Motion (built)
- Cards build in as they arrive (staggered fade and rise, headline unblurs), air bars grow towards a tick at the 24-hour limit, soft glow per card type.
- The outgoing card sinks back as the next slides over it (CSS scroll-driven animations; Chrome on Android, desktop Chrome and Edge. Other browsers just snap).
- Intro card shows the drawn city sky from sky.js, slowly drifting (or a licensed photograph if one is set in `PHOTO`).
- Reduced-motion setting: only fades, no movement.

## Return and growth features (built)
- **Since you last looked**: the last visit time per city is stored on the device; the next visit says how many records are newer.
- **Follow a topic**: stored on the device; followed topics come first. No account.
- **Share a card**: Web Share API (WhatsApp on phones), else copies text + link. Links open at that card (`reel.html?city=bhopal#card-<id>`).
- **Story picture**: `share-card.js` draws a 1080×1920 picture on the phone with the headline, label, source and date, and opens the phone's share sheet (WhatsApp, Instagram); without one it downloads. Nothing is uploaded.
- **Install**: web app manifest + service worker (shell only; database answers are never cached).

## Not built (needs data first)
- Ward cards (needs ward boundaries + complaint portal data).
- Promise clock with automatic status (needs a promises table and tender matching).
- Push notifications for followed topics (needs a server-side change detector).

## Known limits
- Untranslated Hindi stories are hidden until the translation job reaches them.
- Records in `reel-cards.js` are static. They belong in the database (an `issues` / `promises` table with evidence rows) once the backend has one.
