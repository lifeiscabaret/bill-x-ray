# Implementation Plan: sequence-alignment

Drafted 2026-12-01 (D-027). Owner: role B (algorithm). Reviewer: role A. Same conventions as
the `scan-screen` plan: one top-level task is one working session, finished when its
"Done when" line is true with its own tests, and every task ends with `npm test` and
`npm run build` passing.

## Tasks

- [x] 1. Engine
  - Writes: `src/compare/align.ts`, `tests/compare/align.test.ts`,
    `tests/compare/align.properties.test.ts`
  - [x] 1.1 `tokenize` with offset map (design §2)
  - [x] 1.2 Smith-Waterman with start tracking, two rows (design §3)
  - [x] 1.3 `findRoot(source, units, limits)` with the root rule and limits (§4, §5)
  - [x] 1.4 `segmentsOf` on top of `compareTexts` (§6)
  - [x] 1.5 Properties 1 to 6 of design §8
  - Done when: unit tests and properties pass, and the module imports nothing from
    `src/contract/`, the DOM or Node.
  - Result (2026-12-01): 17 tests pass. On the 41 articles of the original Korean bill against
    the 44 of the enacted law, the engine gives the same root or no-root as the Python
    prototype for all 41, in 0.7 s (the prototype took 23 s).

- [x] 2. Official sources and units
  - Writes: `data/sources/`, `scripts/align/units.ts`, `scripts/align/sources.ts`,
    `scripts/align/fetch.ts`, `tests/scripts/align-units.test.ts`
  - [x] 2.1 (person, role A) Run `npm run align:fetch` (needs `LAW_GO_KR_OC`); it writes the
    five raw documents and `manifest.json` with URL, KST date and SHA-256 into `data/sources/`
    Done by role A on 2026-12-01 (`4210828`). The five files are byte for byte the ones of the
    earlier test fetch, and `align:build` on them changed nothing in `data/alignment/`.
  - [x] 2.2 Splitters for the three formats into units (anchor, title, text)
  - Done when: KR bill gives 41 articles, KR law 44, P.L. 116-94 SEC. 503 is one unit,
    and a hash mismatch fails the script.
  - Result (2026-12-01): on a test fetch into a scratch folder, outside the repository: KR
    bill 41 articles, KR law 44, H.R. 748 ih 2 sections, enrolled 287, P.L. 116-94 1,027 with
    `Div. N SEC. 503` as one unit. Two splitter defects were found on the real texts and
    fixed: a 제31조 title that wraps onto the next line ended the bill at 제30조, and the
    appropriations divisions of P.L. 116-94 write `Sec. 101.` and were not split at all.

- [x] 3. Build script and demo
  - Depends on: 1, 2 · Writes: `scripts/align/run.ts`, `scripts/align/build.ts`,
    `scripts/align/demo.ts`, `data/alignment/`, `package.json` (scripts)
  - [x] 3.1 Write the Alignment_File of each sample, linking `verifiedPathId` from the case
    file when a path joins the same anchors
  - [x] 3.2 `align:demo` prints the four results and exits 1 on any difference from
    `expected.json`
  - Done when: `npm run align:demo` exits 0 offline with no keys.
  - Result (2026-12-01): 4 of 4 as expected, in under 2 s, against the scratch fetch. The
    files in `data/alignment/` were built from that fetch; after 2.1, `align:build` must
    rebuild them with no difference. With the two case files in `data/cases/`, KR 제15조 →
    제18조 links to `kr-semi-15-to-18` and the SEC. 503 root to `us-hr748-separate-law`;
    linking SEC. 503 needed the division prefix of the unit anchor to be ignored, because the
    page heading does not repeat it.

- [x] 4. Kiro checks
  - Writes: `.kiro/hooks/alignment-check.json`, `.kiro/steering/alignment.md`,
    `tests/kiro/config.test.ts`, `package.json` (script `test:align`)
  - [x] 4.1 Hook on `src/compare/align*.ts`, `scripts/align/` and `expected.json` runs
    `npm run --silent test:align`
  - [x] 4.2 Steering file with Requirement 3
  - Done when: the hook file passes the `.kiro` config test.
  - Result: `tests/kiro/config.test.ts` checks all five hooks (each command is an npm
    script, each matcher compiles), the MCP config and the steering and agent references.
    Not yet run in Kiro IDE (role A).

- [x] 5. Worker for pasted texts
  - Depends on: 1 · Writes: `src/compare/align.worker.ts`, `src/compare/alignClient.ts`,
    `tests/compare/align.worker.test.ts`
  - Done when: a 20-million-cell input returns without blocking the page in a real
    browser, and a larger one returns `too_costly`.
  - Result (2026-12-01): unit tests for the worker's handler, the answer, the 5 s time
    limit and a missing Worker. In a throwaway Vite build opened in WebKit (Safari's engine),
    the worker found 제18조 for the 제15조 span in 89 ms while a page timer kept running, and
    a 36-million-cell input came back `too_costly`. Not yet timed at 20 million cells, and
    not yet wired into "Scan your own bill" (role A, screen work).
  - Result (2026-12-02): timed on https://bx.sedaily.ai in WebKit with the deployed worker
    and a 50 ms page timer running. 19,888,000 cells (a 400-character source against 44
    units of 1,130 characters, synthetic Hangul) answered in 116 ms while the page timer kept
    ticking; 22,000,000 cells came back `too_costly` in 9 ms. The screen that uses it is
    task 6.

- [x] 6. "Try your own text" screen
  - Depends on: 2, 5 · Writes: `src/compare/units.ts` (moved from `scripts/align/units.ts`,
    which re-exports it), `src/tryExamples.ts`, `src/ui/explore/TryPage.tsx`, the `#/try`
    route, `tests/compare/pasted.test.ts`, `tests/ui/try.test.tsx`
  - Done when: a pasted clause and document align in the worker in a real browser, the
    result is labelled an engine candidate, and the 제15조 example finds the root the build
    recorded (Requirement 5.4).
  - Result (2026-12-02): `pastedUnits` splits plain text by 제N조 or SEC. N. headings
    (numbers must go up, so a cross-reference at a line start is not an article; 장 and 절
    headings are skipped; 부칙 ends the body), else by paragraph; `clauseBody` drops a
    heading at the start of the pasted clause. The final law written back as plain text
    splits into the same 44 articles. Under the browser limit the 제15조 example finds 제18조
    and the 제34조 example finds no root, as `data/alignment/` records. The hook matcher now
    includes `src/compare/units.ts`.
