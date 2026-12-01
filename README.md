# Bill X-Ray

**Same number. Different body.**
**Follow the clause, not just the bill number.**

Bill X-Ray is a tool for legislative reporters and data editors. It compares a bill with
its later versions and follow-up documents, keeps the path of the bill number and its
versions apart from the path of each clause, and opens the official source behind every
line it draws.

Built at Seoul Economic Daily, founded in 1960.

Submitted by Seoul Economic Daily (Organization)

## Status

Mockup build, state of 2026-11-24.

- The app runs locally (`npm run dev`, http://127.0.0.1:4748). It has the scan screen and
  the "Scan your own bill" form. With no case data it opens on the form.
- Tests and checks run offline: `npm test`, `npm run validate:data`, `npm run check:copy`,
  `npm run check:repo`, `npm run check:dist` and `npm run build`.
- No demo case is loaded. `data/cases/` and `data/verification/` hold only placeholders,
  because the two evidence rechecks (the U.S. and the Korean sample) are still pending.
- Nothing is deployed. The deploy runbook, [docs/DEPLOY.md](docs/DEPLOY.md), has not been
  run.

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

Open http://127.0.0.1:4748. With no case data loaded, the app opens on the "Scan your own
bill" form.

To see the scan screen now, run `npm run dev:fixtures` instead. It adds the "United States"
and "Korea" buttons, which load two synthetic sample cases from `tests/fixtures/samples/`
(invented text, links on example.org). They are for looking at the screen only and do not
go into a built site: `npm run check:dist` fails on them.

The tests and checks listed under "Status" run offline.
[docs/HANDOFF.md](docs/HANDOFF.md) says what each one does.

## What was built for this hackathon

The repository was started on 2026-11-22 (first commit `2313a53`). Everything in it was
committed from that day on. What existed before is listed under "Pre-existing work".

| Path | What it holds |
|---|---|
| `src/contract/`, `src/compare/` | The data contract (types, schema, evidence gate, path status) and the sentence-level text comparison |
| `src/ui/`, `src/i18n/` | The scan screen, the evidence panel, the "Scan your own bill" form and the interface strings |
| `src/ai/` | The extraction step (D-025): a rule-based extractor, replay of recorded model output and the guard that keeps only quotes found word for word in the text. Candidates only; they never confirm a link |
| `scripts/` | The command-line checks (`validate:data`, `check:copy`, `check:repo`, `check:dist`) and a one-off worksheet script |
| `scripts/ai/`, `scripts/mcp/` | Development tools that never reach the built site (D-025): the offline model extraction run, and an MCP server that fetches official records from GovInfo, the National Law Information Center, the National Assembly Open API and BigKinds (metadata only). Keys come from environment variables |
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
described in [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md) (draft).

## Sources and materials used

- **Official legal texts.** The demo cases rest on official originals only: bill, statute
  and public-law pages that a person opens and checks before a row is loaded
  ([docs/DECISIONS.md](docs/DECISIONS.md), D-002 and D-006; which sources count as official
  is in [`.kiro/steering/legal-sources.md`](.kiro/steering/legal-sources.md)). The app links
  to them and does not fetch them. No case data is loaded yet (see "Status").
- **Seoul Economic Daily articles.** Short excerpts may appear (D-016).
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
  *Draft wording, to be confirmed before submission.*

`/.kiro` (specs, steering and hooks) is part of the project and must stay committed.

## How Kiro was used

See [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md) (draft).

## Team and roles

Contributors are named by GitHub account only (seunghow, lifeiscabaret, kyk02405). The "Team and
roles" section of [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md) lists who did what, with commit
hashes and paths, and says what the repository does not show.
