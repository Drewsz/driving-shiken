# Development plan: offline study app for the Japanese driving written test

Dec 7, 2026 · @Drews

## Summary

Build a personal, offline-capable web app (PWA) for one user to prepare for the Japanese driving licence written test (本免学科試験), taken in Japanese. The app shows one question per card and the user advances at their own pace.

Fixed decisions:

- **Platform:** installable PWA, used on an iPhone via Safari's Add to Home Screen. No App Store, no native build.
- **Users:** one person. No accounts, no backend, no analytics.
- **Offline:** the whole app and question bank work with no connection after the first load.
- **Content language:** questions are in Japanese, written in the style of the real exam.
- **Questions:** original, written from the official rulebook. Do not copy commercial question books or other apps.

This document is a brief for the Claude instance doing the build. Work through the milestones in order and stop for the owner at each acceptance check marked "owner".

## Exam format the app models

The full-licence written test has 95 questions in 50 minutes and needs 90 points out of 100 to pass.

| Part | Count | Format | Points |
| --- | --- | --- | --- |
| Text questions (文章問題) | 90 | One statement, answer ○ or × | 1 each |
| Illustration questions (イラスト問題) | 5 | One driving scene with 3 statements, each ○ or × | 2 each, only if all 3 are right |

- Counts, time and pass mark come from the [Aichi police test centre notice](https://www.pref.aichi.jp/police/menkyo/tetsuzuki/menkyoshiken/images/shikyou-sonota.pdf).
- The all-three-correct scoring rule for illustration questions comes from a [third-party prep site](https://autoviatest.com/en-JM/driving-test/japan). Confirm it against an official source before relying on the mock-exam score.
- Questions are based on the 交通の方法に関する教則, published by the National Police Agency as a [PDF](https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf). Real exam questions are not published, and there is no official question bank or API.
- Real questions rely on precise wording: 必ず, いかなる場合も, しなければならない versus するようにする, and exact numbers such as distances and speeds. Practice questions must train this.

## Tech stack

Use Vite, React and TypeScript with `vite-plugin-pwa`, deployed as static files. Nothing here needs a server.

| Concern | Choice | Note |
| --- | --- | --- |
| Build | Vite + React + TypeScript | Any equivalent the builder is faster in is fine; keep it a static site |
| PWA | `vite-plugin-pwa` (Workbox) | Generates the manifest and service worker |
| Styling | Plain CSS or CSS modules | Mobile-first, one-handed use, large tap targets |
| Question data | JSON files in the repo, bundled at build | Precached by the service worker |
| Progress storage | IndexedDB via a small wrapper such as `idb-keyval` | On-device only |
| Hosting | GitHub Pages or Cloudflare Pages | HTTPS is required for service workers |
| Tests | Vitest for scoring and scheduling logic | No end-to-end suite needed |

Suggested structure:

```
src/
  data/questions/*.json     question bank, one file per category
  data/schema.ts            types + runtime validation
  lib/scoring.ts            mock exam scoring
  lib/scheduler.ts          which card comes next
  lib/storage.ts            IndexedDB read/write, export/import
  screens/                  Home, Study, MockExam, Results, Review, Settings
  components/               Card, IllustrationCard, AnswerButtons, Explanation
public/images/              sign and scene images
scripts/validate.ts         checks every question file against the schema
```

## Question data

Every question is a JSON record tagged to a section of the 教則, so each answer can be checked against the official text.

Text question:

```json
{
  "id": "parking-0042",
  "type": "text",
  "category": "parking",
  "statement": "交差点とその端から5メートル以内の場所は、駐車も停車も禁止されている。",
  "reading": "こうさてんとそのはしから…",
  "answer": true,
  "explanation": "…",
  "explanationEn": "…",
  "trap": "number",
  "source": "教則 第○章 第○節",
  "image": null,
  "verified": false
}
```

Illustration question:

```json
{
  "id": "scene-0007",
  "type": "illustration",
  "category": "hazard",
  "scene": "時速40キロメートルで進行しています。…",
  "image": "scenes/0007.svg",
  "statements": [
    { "text": "…", "answer": true },
    { "text": "…", "answer": false },
    { "text": "…", "answer": true }
  ],
  "explanation": "…",
  "source": "教則 第○章 第○節",
  "verified": false
}
```

These samples show the record shape only. Check every real answer against the 教則.

Categories (adjust to the 教則's chapter structure once read): signals; signs and markings; where to drive; speed and stopping distance; overtaking and passing; intersections; pedestrians and cyclists; railway crossings; parking and stopping; lights and signalling; expressways; loading and passengers; bad weather and emergencies; accidents and duties; licence system and penalties; vehicle checks; hazard prediction.

Authoring rules for the builder:

1. Download the current 教則 PDF and write questions only from its text. Record the chapter and section in `source`.
2. Write original statements. Do not reproduce questions from books, sites or apps.
3. Keep roughly half the answers ○ and half × per category.
4. Tag the trap type where one exists: `number`, `absolute` (必ず, いかなる場合も), `obligation` (duty versus recommendation), `exception`, `similar-term` (駐車/停車, 徐行/一時停止, 追越し/追抜き).
5. Cover rules changed in 2026: the 教則 was partly revised in April 2026, the statutory speed limit on residential roads dropped on 1 September 2026, and bicycle violations came under the fixed-penalty (blue ticket) system on 1 April 2026.
6. Set `verified: false` on generated questions. The owner flips it after checking; the app can show unverified questions with a small marker.
7. Target for version 1: 300 text questions and 15 illustration questions. Grow to 600+ and 30+ later.

Images:

- **Road signs:** use SVGs of the official sign designs, for example from Wikimedia Commons. Record each file's licence and attribution in `public/images/CREDITS.md`.
- **Illustration scenes:** draw simple original SVG scenes (road layout, vehicles, pedestrians). Do not copy scene artwork from books or apps.

## Screens and card flow

The study screen shows exactly one card, and nothing advances until the user taps Next.

Text card:

1. Show the category, the position in the session (for example 12 / 30) and the statement in large Japanese text.
2. Show two large buttons at thumb height: ○ and ×.
3. On answer, lock the buttons, mark the choice right or wrong, and reveal the explanation and the 教則 reference below the statement.
4. Show a Next button. No timer and no auto-advance in study mode.

Illustration card:

1. Show the scene image and scene text, then the three statements, each with its own ○ / × toggle.
2. A Check button becomes active once all three are answered.
3. On check, mark each statement, show whether the card scored (all three right), and reveal the explanation. Then Next.

Reading aids on every card, off by default so the card matches the exam:

- Tap to show furigana for the statement.
- Tap to show an English gloss of the statement. Only available after answering, so it does not become a crutch.
- The explanation shows Japanese first, with English underneath.

Other card controls: bookmark the card, and flag it as "question looks wrong" with a short note, saved for later export.

Screens:

| Screen | Purpose |
| --- | --- |
| Home | Start buttons for each mode, cards due today, overall accuracy, last mock score |
| Study | The card flow above |
| Mock exam | 95 cards in exam proportions, see Study modes |
| Results | Score, pass or fail against 90, list of missed cards to step through |
| Review | Missed and bookmarked cards, filter by category |
| Settings | Reading-aid defaults, export and import progress, app version and data version |

## Study modes and progress

Four modes share the same card component; they differ only in which cards are picked and when feedback appears.

| Mode | Card selection | Feedback | Timer |
| --- | --- | --- | --- |
| Daily study | Due cards first, then new cards, session size chosen by the user (10 / 20 / 30) | After each card | None |
| Category drill | All cards in one category, weakest first | After each card | None |
| Mistakes | Cards answered wrong at least once and not yet cleared | After each card | None |
| Mock exam | 90 text + 5 illustration, spread across categories | Only at the end | Optional 50-minute countdown, off by default |

Scheduling uses a simple Leitner system, not a full spaced-repetition algorithm:

- Each card sits in box 1 to 5. A correct answer moves it up one box; a wrong answer sends it to box 1.
- Boxes are due after 0, 1, 3, 7 and 14 days.
- A card leaves the Mistakes list after two correct answers in a row.

Mock exam rules:

- The user can move back and forward between cards and change answers until they submit.
- A session can be paused and resumed; state is saved after every answer.
- Score with the exam's point values and show pass or fail against 90.

Progress stored per card: box, due date, times seen, times correct, last answer, bookmarked, flagged note. Also store mock exam history (date, score, per-category accuracy). All of it lives in IndexedDB and is included in export.

## Offline, install and deploy

The service worker precaches the app shell, every question file and every image, so the app opens and runs in airplane mode.

- **Caching:** precache everything at install. Total size should stay small (text plus SVGs); warn in the build if the precache passes 20 MB.
- **Updates:** on launch with a connection, check for a new service worker. Show an "Update available" button; do not reload mid-session.
- **Versioning:** show the app version and question-data version in Settings so the owner can tell which build is on the phone.
- **Manifest:** `display: standalone`, portrait orientation, app name, theme colour, and icons including a 180×180 `apple-touch-icon`.
- **iPhone details:** respect the safe-area insets, disable double-tap zoom on buttons, and keep all controls reachable with one thumb.
- **Storage risk:** iOS can clear a web app's storage, and deleting the home-screen icon deletes its data. Settings must offer Export progress (downloads a JSON file) and Import progress.
- **Deploy:** a GitHub Actions workflow builds and publishes to GitHub Pages on every push to `main`. Set Vite's `base` to the repository path.
- **Privacy:** if the repository is public, the question bank is public too. Use a private repository with Cloudflare Pages if that matters.

Install on the phone: open the site in Safari, tap Share, then Add to Home Screen. Open it once online so the cache fills.

## Milestones

Build in this order; each milestone ends with something the owner can use on the phone.

| # | Milestone | Delivers | Acceptance check |
| --- | --- | --- | --- |
| 1 | Skeleton on the phone | Vite project, PWA config, deploy workflow, a placeholder home screen | Owner: installs from Safari and opens it in airplane mode |
| 2 | Schema and seed data | Types, validation script, 30 text and 3 illustration questions across 5 categories | `npm run validate` passes; owner reads the 33 questions and confirms style and difficulty |
| 3 | Card flow | Text card, illustration card, feedback, Next, reading aids | Owner: completes a 20-card session one-handed; nothing advances without a tap |
| 4 | Progress and scheduling | IndexedDB storage, Leitner boxes, Daily study, Mistakes, Category drill | Unit tests for the scheduler pass; progress survives closing and reopening the app |
| 5 | Mock exam | 95-card exam, pause and resume, scoring, results screen | Unit tests for scoring pass, including the illustration rule; owner finishes one full mock |
| 6 | Full question bank | 300 text and 15 illustration questions, sign images with credits | Validation passes; every question has a `source`; category balance within ±10% of an even ○/× split |
| 7 | Polish | Export and import, update prompt, flagged-question export, home-screen stats | Owner: exports progress, reinstalls the app, imports, and sees the same state |

Milestone 6 is the largest piece of work and can run in parallel with 4 and 5 once the schema is fixed in milestone 2.

Out of scope for version 1: accounts or sync, a backend, the provisional-licence (仮免) test, other licence classes, other question languages, App Store release.

## Open questions for the owner

The plan assumes an answer to each of these; change them before the build starts if any is wrong.

- [ ] **Exam date.** Not given. It decides whether to cut milestone 7 or shrink the question bank.
- [ ] **Reading aids.** Assumed: furigana and English gloss are wanted, off by default. Drop them if Japanese reading is not a problem.
- [ ] **Explanation language.** Assumed: Japanese first with English underneath.
- [ ] **Licence class.** Assumed: ordinary car (普通免許) full-licence test. Motorcycle or moped tests need different content.
- [ ] **Answer checking.** Generated questions can be wrong. Assumed: the owner spot-checks against the 教則 or their driving-school textbook and uses the in-app flag for anything doubtful.
- [ ] **Illustration scoring rule.** Confirm with the driving school or test centre that an illustration question scores 2 points only when all three statements are right.
- [x] **Repository visibility.** Public repo (Drewsz/driving-shiken) on GitHub Pages: https://drewsz.github.io/driving-shiken/
