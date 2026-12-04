<p align="center">
  <img src="src/ui/explore/logo-mark.png" alt="Bill X-Ray mark: a DNA ladder folded into a block" width="96" height="96" />
</p>

<h1 align="center">Bill X-Ray</h1>

<p align="center">
  <b>Same number. Different body.</b><br />
  <b>Follow the clause, not just the bill number.</b>
</p>

<p align="center">
  <a href="https://bx.sedaily.ai/"><b>Live site</b></a> ·
  <a href="https://youtu.be/J407UgUa_7U"><b>Demo video</b></a> ·
  <a href="https://devpost.com/software/bill-x-ray-49o1s6"><b>Devpost entry</b></a> ·
  <a href="https://bx.sedaily.ai/?intro">Replay the intro</a> ·
  <a href="https://bx.sedaily.ai/#/lab">The Lab</a> ·
  <a href="https://bx.sedaily.ai/#/try">Try your own text</a> ·
  <a href="docs/KIRO_USAGE.md">How Kiro was used</a> ·
  <a href="docs/DECISIONS.md">Decision log</a>
</p>

<p align="center">
  <img alt="Kiro: specs, steering, hooks, MCP, Kiro Crew" src="https://img.shields.io/badge/Kiro-specs%20%C2%B7%20steering%20%C2%B7%20hooks%20%C2%B7%20MCP%20%C2%B7%20Crew-059669" />
  <img alt="Smith-Waterman alignment" src="https://img.shields.io/badge/engine-Smith--Waterman%20alignment-10b981" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?logo=vite&amp;logoColor=white" />
  <img alt="Vitest and fast-check" src="https://img.shields.io/badge/tests-Vitest%20%2B%20fast--check-6E9F18?logo=vitest&amp;logoColor=white" />
  <img alt="Amazon Bedrock, offline scripts" src="https://img.shields.io/badge/Amazon%20Bedrock-offline%20scripts-232F3E" />
  <img alt="Served from Amazon S3 and CloudFront" src="https://img.shields.io/badge/hosting-S3%20%2B%20CloudFront-232F3E" />
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-lightgrey" />
</p>

Bill X-Ray is a tool for legislative reporters and data editors. When a law passes, a
reporter asks one question: did the clause everyone argued about make it into the final
text? Bill numbers do not answer it. A bill can keep its number and change its whole body
(U.S. H.R. 748), or change its number three times and keep, change or drop clauses on the
way (the Korean Semiconductor Special Act: 5 of the 41 articles of the original bill keep
their number in the enacted law).

**Frankenstein: genome alignment stitched onto law.** Biologists find a gene after it has
mutated, been renamed and moved to another organism by local sequence alignment
(Smith-Waterman). Bill X-Ray runs the same alignment on clauses: it finds where a clause
of an earlier version went in a later document by its text alone, never by its number or
title, and returns the exact stretch of official text on both sides. A model reads Seoul
Economic Daily reports (Korean and English, found through BigKinds) and proposes which
provision a sentence is about; the alignment finds that provision in the official bill;
two people check the official pages before anything reads as confirmed.

Built at Seoul Economic Daily, founded in 1960.

Submitted by Seoul Economic Daily (Organization)

## Why a newsroom needs it

> "A bill almost never passes as it was first introduced — clauses are rewritten, watered
> down, or quietly added along the way. In the Seoul Economic Daily newsroom, comparing
> initial drafts against amendments and the final enacted law used to consume hours on
> deadline. We built Bill X-Ray so reporters — and the citizens and businesses affected — can
> see through those changes in seconds, backed by exact sources."
>
> — Managing Deputy Editor, Seoul Economic Daily, who commissioned Bill X-Ray and is on the team

### Newsroom use cases

Two workflows the commissioning editor described for the newsroom. They are use cases, not
measured trials: the times are the newsroom's own estimate of the work done by hand today.

| Use case | By hand today | With Bill X-Ray |
|---|---|---|
| **Reporting an amendment.** A committee rewrites a bill; the reporter has to say which clauses survived, which changed and how | Reading the original bill and the amended text side by side in PDF, about 30 to 40 minutes | Paste the original clause and the amended text into **Try your own text**: the alignment shows where the clause went and the exact words that changed; **Copy citation** gives the official sources to quote |
| **Fact-checking a clause.** A report or a press release says a provision was included, dropped or changed | Searching the final law for the provision, 20 minutes or more | **From the news** shows the workflow on two recorded Seoul Economic Daily reports: each claim sentence is traced to the article of the bill and to its root in the final law, and reads Confirmed only where two people checked the official pages. For a new claim, paste the provision and the final law into **Try your own text** |

## For judges: where to check each criterion

| Criterion | What to look at | How to check it yourself |
|---|---|---|
| Potential impact | The newsroom need and two newsroom use cases ("Why a newsroom needs it" above), two real cases (one U.S., one Korean), any two texts of your own, and a citation a reporter can paste | Live site https://bx.sedaily.ai: press an article, open its card, press **Copy citation** (law name, the result with Confirmed or Engine candidate, the official URLs). **Compare your own bill →** opens Try your own text, which aligns any clause against any later document in the browser. Records: `data/cases/`, `data/verification/` |
| Technological implementation (Kiro) | Four specs, one of them requirements-only, written before their code; steering, five hooks, an MCP server, a custom agent, property-based tests; and a defect the tests missed, fixed with a regression test (`7cdde09`) | `.kiro/`, [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md); `npx vitest run tests/kiro` checks that every hook command and reference exists |
| Innovation | Sequence alignment on law, and news claims traced to official clauses | `npm run align:demo` reproduces the four claims below offline, with no keys; spec in `.kiro/specs/sequence-alignment/` |
| Design | The front door is the gene board itself: a first-visit helix that turns into the clause and unwinds into the board, one Start, then every article a key. The Lab holds the root finder, the news trace, the gene map and Try your own text | https://bx.sedaily.ai (add `?intro` to replay the first visit), or `npm run dev` |
| Honesty of results | Where a simple baseline does as well, and what the model gets wrong ("What the numbers mean" below) | [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md), "Experiments" |

`npm run align:demo` checks, against official texts pinned by SHA-256 in `data/sources/`:
the Korean original bill's 제15조 (power and water supply) has its root in 제18조 of the
enacted law; its 제34조 (working-hours exemption) has no root there; H.R. 748's repeal of
26 U.S.C. 4980I has no root in the enrolled H.R. 748 (the CARES Act); the same words are
SEC. 503 of Division N of a separate law, P.L. 116-94. Each of the four was first checked
by two people on the official pages.

### What the numbers mean

The board shows three kinds of number. They measure different things and are never added
together.

**Where the original bill's 41 articles went (an engine result).** 32 land in a different
article of the enacted law, 5 keep their number, and 4 have no root in the final text
(제34조 among them). A row is an engine candidate: it reads as checked only where
`data/verification/` holds a two-role record for that path.

**What two people have checked so far (a verification status over the same 41).** 18 articles
read as Confirmed (제4조, 제5조, 제7조, 제9조, 제10조, 제11조, 제13조, 제15조, 제17조, 제19조,
제25조, 제27조, 제33조, 제35조, 제38조, 제39조 and 제41조 by a root pair, and 제34조 by a
checked absence) and 23 are still Engine candidate. Confirmed means two people opened the
official pages. It does not mean the other 23 are wrong, only that nobody has checked them yet.

**38 of 41 is a baseline, not our result.** A plain word-overlap score picks the same article
as the alignment for 38 of the 41, so the claim is not that only alignment finds these roots.
What alignment adds is the exact span on both official texts, and that no search term has to
be chosen in advance ([docs/KIRO_USAGE.md](docs/KIRO_USAGE.md), "Experiments").

### Technical evidence, starting with a defect

Most of this page is checks and test counts. The first piece of evidence is one the tests did
not catch. An MCP tool call from Kiro IDE (`source-verifier`, 2026-12-01) showed that the
answer's `bodyBytes` counted characters, not bytes (52,904 for a 106,998-byte law page): on a
Korean page that is about half the bytes the SHA-256 beside it is taken over, so the number was
wrong while the hash was right. Commit `7cdde09` counts `Buffer.byteLength(body, "utf8")` and
adds the regression test "counts the body in UTF-8 bytes, the bytes its hash is taken over" in
`tests/scripts/mcp-official-records.test.ts`, which fails on the old code. The MCP server is a
development tool and is not part of the site. Four further defects that synthetic text could
not show are listed in [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md), "Defects found on the official
texts, not by the tests". The five hook commands were rerun by hand on 2026-12-04 and all
exited 0; Kiro kept neither the exit code nor the output, so no record of a hook catching a
failure exists.

### Prior work, and what is different here

Smith-Waterman alignment has been used on legislation before. The Legislative Influence
Detector ([KDD 2016](https://dl.acm.org/doi/10.1145/2939672.2939697)) uses it to find
passages that U.S. state bills copy from model legislation, and Wilkerson, Smith and Stramp
([AJPS 2015](https://www.khoury.northeastern.edu/home/dasmith/wilkerson-smith-stramp-AJPS.pdf))
use text reuse to trace policy ideas from bills that died into bills that became law. Bill
X-Ray takes the method from that line of work and points it at a reporter's question about
one law:

- every clause of one bill gets its root in a named later document, with the exact span on
  both official texts and the words that changed;
- Korean law is aligned syllable by syllable, U.S. law word by word;
- the starting point can be a sentence of a Seoul Economic Daily report, in Korean or
  English, traced to a Korean statute;
- nothing reads as confirmed until two people have opened the official pages;
- anyone can paste a clause and a later document and run the alignment in the browser.

## Status

State of 2026-12-04.

- Submitted to Kiroween 2026 on 2026-12-04 (KST): the entry is public at
  https://devpost.com/software/bill-x-ray-49o1s6.
- The engine, the data and the checks are done: clause alignment, the news-claim trace,
  two rechecked cases (18 of the 41 Korean articles read as Confirmed; the other 23 are engine
  candidates awaiting a person's check), `align:demo` (4 of 4), and 1,288 tests.
- The bare address opens the instrument (`#/play`): the gene board of the Korean case, with a
  first-visit helix, one Start that lands Art. 15 → Art. 18 with the verdict, the wording, the
  official text and the card in one bar under the board, a reading per article and a specimen
  card with Copy citation.
  The Lab (`#/lab`) holds the dashboard, the root finder, the news trace, the clause gene map
  and Try your own text. The screen opens in English with Korean on the toggle.
- https://bx.sedaily.ai serves the sixteenth upload (D-047, `index.html` sha256
  `53b0bceb…`). Each upload is signed off in [docs/DECISIONS.md](docs/DECISIONS.md) and done
  through [docs/DEPLOY.md](docs/DEPLOY.md).

`.kiro/specs/` holds four specs. `data-contract` and `scan-screen` have requirements, a design
and a task list; `sequence-alignment` has all three and was committed before its code;
`research-ingest` is requirements-only, its design and task list postponed (D-020). The
instrument's interface — the board, the bar under it, the specimen card (pull requests #46
and #47) — was built outside the specs, following the steering files.

What is finished, what is left and what waits on a decision is in
[docs/HANDOFF.md](docs/HANDOFF.md). The specs are in `.kiro/specs/`, and the steering files
in `.kiro/steering/` describe the product, the stack and the folder layout.

## Run it locally

You need Git and Node 22 LTS. The app needs no account, API key or login.

```sh
git clone https://github.com/lifeiscabaret/bill-x-ray.git
cd bill-x-ray
npm ci
npm run dev
```

Open http://127.0.0.1:4748. The app loads the two rechecked cases from `data/cases/`.

`npm run dev:fixtures` loads two synthetic cases from `tests/fixtures/samples/` instead
(invented text, links on example.org), for screen work only; they never go into a built
site (`npm run check:dist` fails on them).

These run offline: `npm test`, `npm run align:demo`, `npm run validate:data`,
`npm run check:copy`, `npm run check:repo`, `npm run check:dist` and `npm run build`.
[docs/HANDOFF.md](docs/HANDOFF.md) says what each one does. `npm run align:fetch` (fetch the
official texts again; needs `LAW_GO_KR_OC`) and `scripts/ai/` (model runs; need AWS
Bedrock) are for the team and are not needed to check anything.

## What was built for this hackathon

The repository was started on 2026-11-22 (first commit `2313a53`). Everything in it was
committed from that day on. What existed before is listed under "Pre-existing work".

| Path | What it holds |
|---|---|
| `src/contract/` | The data contract: types, schema, evidence gate, path status |
| `src/compare/` | The sentence-level text comparison, and the clause alignment engine (`align.ts`, D-027) with its browser worker |
| `scripts/align/` | Splitters for the three official formats, `align:fetch`, `align:build` and `align:demo` |
| `data/cases/`, `data/verification/` | The two demo cases and their two-role recheck records |
| `data/sources/`, `data/alignment/`, `data/news/` | Official texts pinned by SHA-256; the engine's results (candidates); the published news-claim trace (D-028) |
| `src/ui/`, `src/i18n/` | The scan screen, the evidence panel, the "Scan your own bill" form and the interface strings |
| `src/ai/` | The extraction step (D-025): a rule-based extractor, replay of recorded model output and the guard that keeps only quotes found word for word in the text. Candidates only; they never confirm a link |
| `scripts/` | The command-line checks (`validate:data`, `check:copy`, `check:repo`, `check:dist`) and a one-off worksheet script |
| `scripts/ai/`, `scripts/mcp/` | Development tools that never reach the built site (D-025, D-028): the offline model runs (promise extraction, and `trace-news.ts`, news claim to clause), and an MCP server that fetches official records from GovInfo, the National Law Information Center, the National Assembly Open API and BigKinds (metadata only). Keys come from environment variables |
| `tests/` | Unit, component and property tests, and the synthetic fixture cases |
| `.kiro/` | Specs, steering files and hooks |
| `docs/` | The decision log, deploy runbook, handoff note, how Kiro was used, and the accessibility check sheet |

The app is a static Vite + React + TypeScript single-page app.

## Pre-existing work

The optional promise field follows the structure of an existing Seoul Economic Daily
promise-tracking service (yaksok.sedaily.ai), which is a separate service.
A check of the tracked files and history found no code or data from that service in
this repository.

Two planning notes (a handover note and a mockup work order) were written on 2026-11-19 to
2026-11-20 and are kept outside this repository; the steering files summarize them. The
first eight .kiro files were prepared outside Kiro on 2026-11-22 and committed as received,
apart from one title; later changes to them were made in Kiro. How Kiro was used is
described in [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md).

## Sources and materials used

- **Official legal texts.** The demo cases rest on official originals only: bill, statute
  and public-law pages that a person opens and checks before a row is loaded
  ([docs/DECISIONS.md](docs/DECISIONS.md), D-002 and D-006; which sources count as official
  is in [`.kiro/steering/legal-sources.md`](.kiro/steering/legal-sources.md)). The app links
  to them and does not fetch them. The alignment reads copies kept in `data/sources/`, each
  with its URL, fetch date and SHA-256: GovInfo (U.S. federal works), 국가법령정보센터 and
  의안정보시스템 (Korean statutes and bills).
- **Seoul Economic Daily articles.** Short excerpts may appear, at most 200 characters
  (D-016). Articles were found through BigKinds metadata; full texts stay outside this
  repository.
- **Other outlets' news.** Outlet, date, title, link and our own sentence only. No
  excerpt appears in this repository or on the screen (D-016).
- **Synthetic test data.** `tests/fixtures/` holds invented cases for the tests and for
  `npm run dev:fixtures`.
- **Open-source libraries.** React and React DOM (MIT), zod (MIT) and diff (BSD-3-Clause)
  are in the app. Vite, Vitest, TypeScript, tsx, fast-check, Testing Library and jsdom
  build and test it. The development tools under `scripts/ai/` and `scripts/mcp/` use the
  AWS SDK Bedrock Runtime client (Apache-2.0) and the MCP TypeScript SDK (MIT); neither is in
  the built site. The list is in `package.json` and `package-lock.json`.

The rights wording for the texts and news excerpts above is under "License".

## License

- **Code:** MIT. See [LICENSE](LICENSE).
- **Legal texts and news:** excerpts of bill and statute texts and of Seoul Economic Daily
  articles may appear in this repository. Other news appears only as outlet, date, title,
  link and our own sentence. These texts are not covered by the MIT License. Any rights in
  them remain with their original authors and publishers, under each source's own terms.

`/.kiro` (specs, steering and hooks) is part of the project and must stay committed.

## How Kiro was used

See [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md).

## Team and roles

Contributors are named by GitHub account only (seunghow, lifeiscabaret, kyk02405). The "Team and
roles" section of [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md) lists who did what, with commit
hashes and paths, and says what the repository does not show.
