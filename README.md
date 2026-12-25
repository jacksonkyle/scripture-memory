# Scripture Memory

Memorize and retain Holy Scripture for the long term through active recall,
progressive memorization, and spaced repetition.

Read → Understand → Memorize → Recall → Review → Retain

## What it is

A fully client-side, installable Progressive Web App. There is no server and
no account — everything you add lives in your browser's IndexedDB. Complete a
useful review session in 5–15 minutes a day, export your entire memorization
state to a JSON file whenever you like, and restore it on any device.

- **Today** — your daily dashboard: what's due, what's new, your streak.
- **Library** — every Scripture you've added, searchable and filterable by
  status, collection, or text.
- **Review** — the memorization flow: read the verse, watch words
  progressively disappear, recall from the reference alone, then type (or
  recite) it from memory and grade your own recall.
- **Collections** — organize Scripture by topic (Faith, Prayer, Identity in
  Christ, etc.).
- **Progress** — mastery counts, streaks, average recall, and upcoming
  review load.
- **Settings** — preferences plus full data & backup controls (download,
  restore, merge, reset).

## Tech stack

| Component        | Technology                     |
| ----------------- | ------------------------------ |
| Frontend          | React + TypeScript             |
| Build tool        | Vite                           |
| Local database    | IndexedDB via Dexie.js         |
| Routing           | React Router (`HashRouter`)    |
| Styling           | Tailwind CSS                   |
| Offline / install | PWA via `vite-plugin-pwa`      |
| Backup format     | JSON                           |
| Speech recitation | Browser Web Speech API (optional, where supported) |
| Verse lookup      | [bible-api.com](https://bible-api.com) (KJV/WEB, public domain, optional) |

No backend, no SQL database, no required account. All Scripture, progress,
and review history stay on your device unless you export a backup yourself.

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL. The app works fully offline once loaded —
try it in airplane mode after the first visit.

### Build

```bash
npm run build   # type-checks and builds to dist/
npm run preview # serve the production build locally
```

## Adding Scripture

Type the text in yourself, or use **Look Up & Fill Text** on the Add Scripture
form: enter a reference (e.g. `John 3:16` or `Romans 8:1-4`), pick KJV or WEB
as the translation, and it fetches the verse text for you from
[bible-api.com](https://bible-api.com) — a free, no-key API serving only
public-domain translations. Automatic lookup is gated to KJV/WEB specifically
because copyrighted translations (ESV, NIV, NASB, CSB, NKJV) can't legally be
redistributed this way; for those, paste the text in manually as before.
Lookup requires an internet connection; everything else in the app works
fully offline. The lookup client (`src/services/bibleProvider.ts`) is written
behind a small `BibleProvider` interface so a licensed provider can be added
later without changing any callers.

### Optional: your own api.bible key

If you have an [api.bible](https://scripture.api.bible) key, paste it into
**Settings → Scripture Lookup**. It unlocks a second lookup panel on the Add
Scripture form listing whatever translations your key is authorized for —
which may include licensed translations beyond KJV/WEB, depending on your
account. The key is stored only in your browser's local database; it is
never committed to this repo, bundled into the built app, or sent anywhere
except directly to api.bible from your own device. Because this app has no
backend, there is no way to keep a shared key secret from users of a public
deployment — each person who wants this feature supplies their own key.

### Adding a verse from a link (e.g. an AI recommendation)

The Add Scripture page reads its fields from URL query parameters, so any
external tool — an LLM chat, a bookmarklet, a script — can hand you a link
that opens the form pre-filled, or saves it with no click at all. This is
the answer to "recommend a scripture": ask any LLM (including Claude, right
in a chat) to suggest a verse for a topic, and have it give you a link built
this way.

```
https://jacksonkyle.github.io/scripture-memory/#/library/new
  ?reference=John+3:16
  &text=For+God+so+loved+the+world...
  &translation=ESV
  &meaning=God's+love+moved+Him+to+act+for+our+salvation.
  &reason=To+remember+the+gospel+in+one+verse.
  &collection=Salvation,Promises+of+God
```

All parameters are optional and independent:

| Param         | Effect                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `reference`   | Fills the Reference field                                               |
| `text`        | Fills the Scripture Text field                                          |
| `translation` | Fills the Translation field (any value, not just the built-in list)     |
| `meaning`     | Fills "What does this Scripture teach?"                                 |
| `reason`      | Fills "Why do you want to remember this Scripture?"                     |
| `collection`  | Comma-separated collection names; matched case-insensitively to existing collections, or created if new |
| `autosave=1`  | Saves immediately (once `reference` and `text` are both present) and jumps straight to the new Scripture's page, instead of waiting for you to review and click Save |

Without `autosave`, the form just opens pre-filled — you still review and
click **Save Scripture** yourself, same as manual entry. With `autosave=1`,
it saves with zero clicks, so only use that for links you trust (your own
tools, or an AI response you've already read) — it's still just local data
on your device either way, so the worst case is an unwanted entry you can
delete, not anything more serious. All values are rendered as plain text (no
HTML/script execution), so there's no injection risk from an untrusted link
— only "content you didn't mean to add."

## Daily verse

The Today page opens with a verse about staying in the Word, read from
[`public/daily-verses.json`](public/daily-verses.json). Each entry has a
`reference`, the `text` in the World English Bible (US edition, public
domain; the file's `translation` field names it), and a one-line
`encouragement`. The app shows one entry per calendar day, in a random order:
every verse appears once before any repeats, and each new pass through the
list is reshuffled. The order is worked out from the date alone, so it needs
no stored state and is the same on every device. The list can be any length.
To change the verses, edit the file and deploy; no code changes are needed.
`node scripts/verify-daily-verses.mjs` checks the texts against bible-api.com.
The service worker precaches the file,
so the verse also appears offline. A new user can tap **Memorize this verse**
to add it to their library and start learning it right away.

## Finding a verse by swiping

**Find a verse for you** (on Today, or **Find** in the Library) opens a deck of
verse cards. Swipe right to add one to your library, left to skip it; buttons
and the ← / → keys do the same, and Undo takes back a swipe. Picking topics
limits the deck to them, and each swipe makes the topics you keep come up
sooner. These preferences stay in local settings, so backups include them.

The verses and their topics are in
[`public/discover-verses.json`](public/discover-verses.json) (World English
Bible, public domain). Edit the file and deploy to change them. The WEB is
revised from time to time, so wording can differ slightly from other sources.

## How memorization works

Each Scripture progresses through five stages the first time you learn it:

1. **Read** — the full text is shown.
2. **Hide Words** — words are progressively hidden (20% → 40% → 60% → 80%).
3. **First-Letter Hints** — only the first letter of each word remains.
4. **Reference Only** — just the reference is shown; you recall the rest.
5. **Typed Recall** — you type the verse from memory and get a scored diff
   (missing / incorrect / extra words) plus a suggested rating you can
   override.

Along the way the review screen keeps the pace visible and the feedback
immediate: a phase stepper for where you are inside a verse, a queue bar for
where you are in the session, tappable blanks so you can peek at one word
instead of bailing to the full text, a live word-match bar while you type, an
animated score ring with the verse replayed in place and each slip marked
where it happened, a streak counter for consecutive good recalls, and session
XP (recall score, plus 25 for a no-peek verse, plus 5 per streak step). Swipe a
step's card right when you've got it, or left to go back a step (which counts
as a peek); the buttons and arrow keys do the same. Press Enter to advance a
phase and 1–4 to rate. XP and streaks are per session —
nothing about them is stored. Every animation is dropped under
`prefers-reduced-motion`.

After that first pass, a Scripture enters spaced repetition: review
intervals follow the ladder 1 → 3 → 7 → 14 → 30 → 60 → 120 → 240 → 365 days,
adjusted up or down based on how you rate each review (Again / Hard / Good /
Easy). Status moves from **New** → **Learning** → **Reviewing** →
**Mastered** as mastery score increases; a poor recall can drop a Scripture
back to a shorter interval.

## Data & backup

Everything is stored locally. From **Settings → Data & Backup** you can:

- **Download Backup** — a complete JSON export (Scripture, collections,
  progress, review history, settings).
- **Export Scripture Only** — just your Scripture text and references.
- **Restore Backup** — choose a JSON file, preview what it contains, then
  either **Replace** (overwrite everything) or **Merge** (newest-wins,
  per-record, by `updatedAt`) with what's already on this device.
- **Reset Local Data** — wipe everything on this device (asks for
  confirmation twice).

Moving to a new device: download a backup on the old one, transfer the file
however you like (email, cloud drive, USB), then restore it on the new
device. You'll have the same Scriptures, collections, mastery levels, review
history, and settings.

## Deployment

This repo deploys to GitHub Pages automatically via
`.github/workflows/deploy.yml` on every push to `main`/`master`. It builds
with Vite (`base: "/scripture-memory/"`) and publishes `dist/`. To deploy
under a different repo name, update `base` in `vite.config.ts` to match.

Routing uses `HashRouter` (URLs like `/#/library`) specifically so GitHub
Pages — which has no server-side routing — never 404s on a client-side
route.

## Project structure

```
src/
├── components/   Presentational UI pieces (cards, nav, review controls)
├── pages/        One component per route
├── db/           Dexie schema, migrations, and repositories
├── models/       TypeScript types for every stored record
├── services/     Memorization logic, spaced repetition, recall scoring,
│                 backup/restore, speech recognition, stats
├── hooks/        Live-query hooks over the local database
└── utils/        Small stateless helpers (dates, ids, reference parsing)
```

## Privacy

No analytics, no remote calls, no account. Your Scripture library,
memorization progress, review history, and notes stay on your device unless
you export them yourself.
