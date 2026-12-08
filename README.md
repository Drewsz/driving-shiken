# 本免学科 練習 — driving written test practice

A personal, offline-first PWA for practising the Japanese ordinary-car licence written test (本免学科試験).
Questions are in Japanese, in the style of the real exam, written from the 交通の方法に関する教則.
No accounts, no backend, no analytics: everything runs and is stored on the device.

Live site: <https://drewsz.github.io/driving-shiken/>

## Features

- **Daily study**: due cards first (Leitner boxes 1–5, due after 0/1/3/7/14 days), then new cards; 10/20/30 per session.
- Every study session is shown in random order (the mock exam too), so reopening one starts on a different card.
- **Category drill** (every card in the category, random order) and **Mistakes** (a card leaves after two correct answers in a row).
- **Question sets** across categories (`src/data/sets.ts`): お気に入り問題 (the owner's favourites), よく間違える問題
  (often missed) and 数字の問題 (numbers); session size from Settings; the weakest cards are picked first.
- **Mock exam**: 90 text + 5 illustration questions, back/forward, answers changeable until you submit, optional
  50-minute timer, pause/resume (saved after every answer), score out of 100, pass at 90. Illustration questions score
  2 points only when all three statements are right.
- Reading aids: furigana on all Japanese text, on by default (Settings → ふりがな is the global switch; each card's
  あ button toggles it on the question for the session), and an English gloss (off by default) that unlocks only
  after answering. Explanations are Japanese first, English underneath, with the 教則 reference.
- Bookmark cards, flag "question looks wrong" with a note, review missed/bookmarked/flagged cards by category.
- **Weakest areas** on Home (up to 3 categories with the lowest accuracy, once a category has ≥ 5 answers; tap to
  drill) and a **成績 / Stats** screen: per category and per question set answered/total, accuracy and mastered cards
  (Leitner box ≥ 4), plus the mock-exam history with a score trend (`src/lib/stats.ts`).
- **Exam countdown and daily target**: set 試験日 in Settings; Home shows the days left and today's target
  = ceil(cards not yet mastered ÷ days left), clamped to 10–150, with the cards answered today (`src/lib/plan.ts`).
- **数字まとめ / Numbers cheat sheet** (`src/data/number-facts.json`, loaded so a missing or half-written file only
  hides facts): every number by topic, a 数字をかくす / Hide numbers self-test (tap a blank to reveal), and drills of
  the questions behind a topic or a single fact (weakest picked first, session size from Settings). Linked from Home and the
  数字の問題 session summary.
- Export / import progress as JSON, export flagged questions, reset. Home shows a gentle **backup reminder** a week
  after the last export (or, before the first export, once there are 20 answers); あとで / Later snoozes it for a week
  (`src/lib/backup.ts`). After the first answer the app asks the browser for persistent storage; Settings shows
  保存データの保護 on/off and can ask again.
- Works in airplane mode after the first load; shows "アップデートがあります / Update available" when a new version is
  deployed (it never reloads by itself).

## Development

Requires Node 22.

```sh
npm ci              # install
npm run dev         # dev server (service worker disabled in dev)
npm test            # unit tests (Vitest): scheduler, scoring, storage, stats, plan, backup, number sheet
npm run validate    # check every question file against the schema
npm run build       # validate + typecheck + production build into dist/
npm run preview     # serve dist/ locally (service worker active)
npm run icons       # regenerate the PNG/SVG icons in public/ (scripts/make-icons.ts)
```

`npm run build` fails if any question file is invalid. To build only the app while a question file is being edited,
run `npx vite build`. The build prints the total precache size and warns above 20 MB.

To try the GitHub Pages path locally: `BASE_PATH=/driving-shiken/ npx vite build && BASE_PATH=/driving-shiken/ npx vite preview`,
then open <http://localhost:4173/driving-shiken/>.

### Layout

```
src/data/questions/*.json   question bank, one file per category (hazard.json = illustration questions)
src/data/schema.ts          types, ruby (furigana) helpers, validation
src/data/bank.ts            loads every questions/*.json at build time (new files are picked up automatically)
src/lib/scheduler.ts        Leitner boxes, session builders, mock exam selection
src/lib/scoring.ts          mock exam scoring
src/lib/storage.ts          IndexedDB (idb-keyval), export/import, flag export
src/lib/stats.ts, plan.ts, backup.ts, numberSheet.ts
                            stats / weakest areas, exam countdown, backup reminder, cheat-sheet helpers (pure, tested)
src/data/number-facts.json  数字まとめ facts (format in src/data/numberFacts.ts)
src/lib/pwa.ts              service-worker registration and update prompt
src/components/, src/screens/
public/images/              sign and scene images (see public/images/CREDITS.md)
docs/authoring.md           rules for writing questions
```

Question authoring rules are in [docs/authoring.md](docs/authoring.md). New questions ship with `"verified": false`
until the owner checks them against the 教則 and flips the flag (the app does not show this flag).

Versions are shown in Settings: the app version (`package.json` + build id) and the data version
`YYYYMMDD-<hash of all question files>`, so you can tell which build is on the phone.

## Deploy

### GitHub Pages (current) — straight to prod, no CI

There is no CI/CD. Deploy from your machine:

```sh
npm run deploy
```

[scripts/deploy.sh](scripts/deploy.sh) runs the tests, builds with `BASE_PATH=/<repo name>/` (validation runs as part of
the build), and force-pushes `dist/` to the `gh-pages` branch. GitHub Pages serves that branch directly
(**Settings → Pages → Source: Deploy from a branch → `gh-pages` / root**). Commit and push `main` separately.

If the repository is public, the question bank is public too.

### Cloudflare Pages (alternative, e.g. for a private repo)

Workers & Pages → Create → Pages → Connect to Git → pick the repo, then:

- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable: `NODE_VERSION=22` (leave `BASE_PATH` unset — the site is served from the domain root)

Or deploy a local build by hand: `npm run build && npx wrangler pages deploy dist --project-name driving-shiken`.
Make sure `sw.js`, `index.html` and `manifest.webmanifest` are not cached long-term (Cloudflare's defaults are fine;
a `public/_headers` file can force `Cache-Control: no-cache` for them).

## Install on iPhone

1. Open the site in **Safari** (it must be Safari for Add to Home Screen to make an app).
2. Tap **Share** → **Add to Home Screen** → Add.
3. Open it once from the home screen **while online** so it can cache everything. The home screen shows
   "オフラインで使えます" when it is ready; after that it works in airplane mode.
4. When a new version is deployed, the app shows **アップデートがあります / Update available** on the home screen (and in
   Settings) next time it is opened online. Tap it when you are not in the middle of a session.

## Your progress can disappear — export it

Progress lives only in the browser's storage on the phone (IndexedDB). iOS can clear a web app's storage (for
example after long disuse or when the phone is low on space), and **deleting the home-screen icon deletes the data**.

- Settings → **学習記録をエクスポート / Export progress** saves a JSON file (on iPhone: Share sheet → Save to Files).
  Do this regularly.
- Settings → **学習記録をインポート / Import progress** restores it (replaces what is on the device).
- Settings → **報告した問題をエクスポート** exports flagged questions with your notes, to fix the question bank.
