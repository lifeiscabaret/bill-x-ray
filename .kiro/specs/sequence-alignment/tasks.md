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

- [ ] 2. Official sources and units
  - Writes: `data/sources/`, `scripts/align/units.ts`, `tests/scripts/align-units.test.ts`
  - [ ] 2.1 (person, role A) Fetch the five raw documents and record URL, date, SHA-256 in
    `manifest.json`
  - [ ] 2.2 Splitters for the three formats into units (anchor, title, text)
  - Done when: KR bill gives 41 articles, KR law 44, P.L. 116-94 SEC. 503 is one unit,
    and a hash mismatch fails the script.

- [ ] 3. Build script and demo
  - Depends on: 1, 2 · Writes: `scripts/align/build.ts`, `scripts/align/demo.ts`,
    `data/alignment/`, `package.json` (scripts `align:build`, `align:demo`)
  - [ ] 3.1 Write the Alignment_File of each sample, linking `verifiedPathId` from the case
    file when a path joins the same anchors
  - [ ] 3.2 `align:demo` prints the four results and exits 1 on any difference from
    `expected.json`
  - Done when: `npm run align:demo` exits 0 offline with no keys.

- [ ] 4. Kiro checks
  - Writes: `.kiro/hooks/alignment-check.json`, `.kiro/steering/alignment.md`
  - [ ] 4.1 Hook on `src/compare/align.ts` and `scripts/align/` runs the alignment tests
  - [ ] 4.2 Steering file with Requirement 3
  - Done when: the hook file passes the `.kiro` config test.

- [ ] 5. Worker for pasted texts
  - Depends on: 1 · Writes: `src/compare/align.worker.ts`
  - Done when: a 20-million-cell input returns without blocking the page in a real
    browser, and a larger one returns `too_costly`.
