# Question authoring guide

Rules for writing the question bank. Every question author (human or agent) follows this.

## Source of truth

- The only source is the 交通の方法に関する教則 (National Police Agency, current edition including the 2026 revisions).
  - PDF: `reference/kyousoku.pdf`, plain text: `reference/kyousoku.txt` (not committed; re-download from
    https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf and run `pdftotext -layout` if missing).
- Write a question only if its answer can be checked against a specific passage of the 教則. If you cannot find the
  passage, do not write the question.
- Write original statements. Never copy or adapt questions from commercial books, websites or apps, and do not search
  the web for question banks.
- The 教則 text uses old small-kana spelling (あつて, しましよう). Write questions in modern spelling (あって, しましょう).

### Chapter map (line numbers in `reference/kyousoku.txt`)

| Lines | Section |
| --- | --- |
| 151–315 | 第1章 歩行者と運転者に共通の心得 (1節 心構え, 2節 信号・標識, 3節 警察官の指示, 4節 してはいけないこと) |
| 316–619 | 第2章 歩行者の心得 |
| 620–994 | 第3章 特定小型原動機付自転車や自転車に乗る人の心得 (incl. 反則金/blue-ticket info if present) |
| 995–1050 | 第4章 第1節 運転に当たっての注意 |
| 1051–1126 | 第4章 第2節 運転免許の仕組み |
| 1127–1307 | 第4章 第3節 自動車の点検 |
| 1308–1379 | 第4章 第4節 乗車と積載 |
| 1380–1464 | 第4章 第5節 安全運転に必要な知識など |
| 1465–1562 | 第5章 第1節 安全な発進 |
| 1563–1652 | 第5章 第2節 自動車の通行するところ |
| 1653–1774 | 第5章 第3節 歩行者の保護など |
| 1775–1837 | 第5章 第4節 安全な速度と車間距離 |
| 1838–1935 | 第5章 第5節 進路変更など |
| 1936–2005 | 第5章 第6節 追越しなど |
| 2006–2078 | 第5章 第7節 交差点の通り方 |
| 2079–2247 | 第5章 第8節 駐車と停車 |
| 2248–2337 | 第5章 第9節 オートマチック車などの運転 |
| 2339–2368 | 第6章 第1節 踏切 |
| 2369–2407 | 第6章 第2節 坂道・カーブ |
| 2408–2449 | 第6章 第3節 夜間 |
| 2450–2498 | 第6章 第4節 悪天候など |
| 2499–2530 | 第6章 第5節 緊急時の措置 |
| 2531–2725 | 第7章 高速道路での走行 |
| 2726–2936 | 第8章 二輪車 (out of scope for car-licence questions except where rules are shared) |
| 2937–2993 | 第9章 旅客自動車・代行運転 |
| 2994–3159 | 第10章 交通事故、故障、災害などのとき |
| 3160–3277 | 第11章 自動車所有者・使用者・安全運転管理者 |
| 3278–3323 | 用語のまとめ (definitions: 駐車/停車, 徐行, 追越し/追抜き, etc.) |
| 3324–3480 | 付表1 信号の種類と意味 |
| 3481–3519 | 付表2 標示板等 |
| 3520–5168 | 付表3 標識・標示の種類と意味 |
| 5169–5260 | 付表4 車両の種類と略称 |

Licence class: ordinary car (普通免許) full-licence test (本免学科試験). Write from the point of view of the driver of
an ordinary car (普通自動車) unless the statement explicitly names another vehicle.

## File layout

- One file per category: `src/data/questions/<category>.json`, a JSON array. Illustration questions go in
  `src/data/questions/hazard.json` (they may carry another category id, but live in that file).
- Category ids are in `src/data/categories.ts`. Types and validation are in `src/data/schema.ts`.
- Check with `npm run validate -- <category>` (only that file) or `npm run validate` (everything).

## Record format (text question)

```json
{
  "id": "parking-stopping-0001",
  "type": "text",
  "category": "parking-stopping",
  "statement": "交差点とその端から5メートル以内の場所は、駐車も停車も禁止されている。",
  "reading": "{交差点|こうさてん}とその{端|はし}から5メートル{以内|いない}の{場所|ばしょ}は、{駐車|ちゅうしゃ}も{停車|ていしゃ}も{禁止|きんし}されている。",
  "statementEn": "Parking and stopping are both prohibited in an intersection and within 5 m of its edges.",
  "answer": true,
  "explanation": "交差点とその端から5メートル以内の場所は、駐停車禁止場所です。",
  "explanationReading": "{交差点|こうさてん}とその{端|はし}から5メートル{以内|いない}の{場所|ばしょ}は、{駐停車禁止場所|ちゅうていしゃきんしばしょ}です。",
  "explanationEn": "An intersection and the area within 5 m of its edges is a no-stopping, no-parking place.",
  "trap": "number",
  "source": "教則 第5章 第8節 2(1)",
  "image": null,
  "verified": false
}
```

Field rules:

- `id`: `<category>-NNNN`, numbered from 0001 within the category, no gaps needed but no duplicates.
- `statement`: one sentence (two at most) in the style of the real exam, ending in `。`. Use half-width Arabic numerals
  with Japanese units (`5メートル`, `時速30キロメートル`, `30日`). No furigana or brackets in the statement.
- `reading`: the statement with ruby markup `{漢字|かんじ}` around every word that contains kanji. Ruby is hiragana.
  Group compounds as one unit (`{交差点|こうさてん}`, not per character). Do not mark kana, numerals or punctuation.
  Removing the markup must give back `statement` exactly — the validator checks this character by character, and
  also rejects any kanji left outside the markup.
- `statementEn`: a faithful English gloss of the statement itself (not the answer).
- `answer`: `true` = ○ (correct statement), `false` = × (incorrect statement).
- `explanation`: Japanese, 1–3 sentences. For × say what is wrong and state the correct rule. Quote numbers exactly.
- `explanationReading`: the explanation with the same ruby markup rules as `reading`. Required for every question
  (text and illustration).
- `explanationEn`: faithful English version of the explanation.
- `trap`: one of `number`, `absolute` (必ず, いかなる場合も, 絶対に), `obligation` (しなければならない vs するようにする /
  してはならない vs しないようにする), `exception` (a rule with an exception the statement ignores or invents),
  `similar-term` (駐車/停車, 徐行/一時停止, 追越し/追抜き, 安全地帯/立入り禁止部分, etc.), or `null`.
- `source`: `教則 第N章 第N節` plus the item number if useful (`教則 第5章 第8節 2(1)`), or `教則 付表N`.
  Use half-width digits. Must point to the passage that proves the answer.
- `image`: `null`, or a path under `public/images` (for example `signs/330-A.svg`).
- `verified`: always `false`. The owner flips it after checking.

## Writing good exam-style statements

- ○ statements must be unambiguously true according to the 教則. × statements must be unambiguously false, with one
  clear, checkable defect: a wrong number, a wrong vehicle type, an absolute word that ignores an exception, a
  recommendation stated as a duty (or the reverse), a swapped similar term, an invented permission.
- Never write a statement whose answer depends on interpretation, opinion or regional practice.
- Train the real exam's precise wording: 必ず, いかなる場合も, 〜しなければならない vs 〜するようにする,
  〜してはならない vs 〜しないほうがよい, 徐行 vs 一時停止, 駐車 vs 停車, 追越し vs 追抜き, and exact distances, speeds,
  times and ages.
- Keep each category close to half ○ and half × (the validator warns outside 40–60%).
- Cover the whole section, not just the famous rules. Avoid near-duplicates.
- Cover the 2026 changes wherever your categories touch them: the April 2026 partial revision of the 教則, the
  statutory limit of 時速30キロメートル on roads without a centre line (生活道路, from 1 September 2026), the rules for
  passing bicycles (側方通過), and fixed-penalty (反則金, "blue ticket") treatment of bicycle violations from 1 April 2026.
  Only write what the 教則 text actually says about them.

## Self-check before finishing

For every question: re-read the cited 教則 passage, confirm the answer, confirm the statement has exactly one
reading, and confirm the explanation matches. Then run `npm run validate -- <category>` until it passes with no
errors and no balance warnings.

## Special sets

### Numbers (`数字の問題`)

Automatic: every text question whose `trap` is `number` or whose statement contains a digit (see `src/data/sets.ts`).
When a question turns on a number, tag it `trap: "number"` and write the number in the statement with half-width digits.
Number questions should cover speeds, distances, lengths/widths/heights, weights, times and durations, ages, counts and
ratios — every number the 教則 states that a driver must know. For × versions, change the number to a plausible wrong
value that makes the statement clearly false (if the real limit is 10メートル, "5メートル以内は禁止" is still literally
true, so use a form like "8メートル離れていれば駐停車できる" instead).

### Often missed (`よく間違える問題`)

Curated: set `"oftenMissed": true` on text questions that test a classic ひっかけ point — where test-takers commonly
answer wrongly because of wording, a look-alike term, a forgotten exception or a confusable number. There are no
published statistics; use these patterns:

- Look-alike terms: 徐行 / 一時停止, 駐車 / 停車, 追越し / 追抜き / 進路変更, 安全地帯 / 立入り禁止部分 / 停止禁止部分,
  車両通行止め / 車両進入禁止 / 通行止め, 駐車禁止 / 駐停車禁止, 優先道路 / 前方優先道路, 最高速度 / 最低速度,
  専用通行帯 / 優先通行帯, 路側帯の種類, はみ出し禁止 / 追越し禁止.
- Absolute words that ignore an exception (必ず, いかなる場合も, すべて, 絶対に), and invented absolutes.
- Duty vs recommendation (しなければならない vs するようにする / 努力義務).
- Commonly forgotten exceptions: overtaking at intersections on a 優先道路, passing a signalled 踏切 on green, 左折可,
  emergency vehicles near vs away from intersections, the yellow light when you cannot stop safely, keeping right on a
  one-way road, the 3.5メートル rule's exceptions, hill crests vs steep downhills (追越し禁止 vs 徐行).
- Number pairs people confuse: 5 / 10 メートル (駐停車禁止), 1 / 3 / 5 メートル (駐車禁止), 30メートル (追越し禁止,
  合図), 3秒前, expressway and statutory speeds, loading limits.

Aim for roughly 20–35% of each category's text questions; flag only questions where the trap is the point.

### Favourites (`お気に入り問題`)

The owner's own saved review questions, kept in their exact original wording at the owner's request
(`src/data/questions/favorites-*.json`). Records have `"favorite": true`, ids `fav-NNNN` (the number from the owner's
review PDF), `verified: true`, and the owner's English explanation in `explanationEn` with a Japanese version in
`explanation`. `source` cites the 教則 where possible, otherwise the law. They are excluded from the ○/× balance check
and use the `motorcycles` category for 二輪車 questions.
