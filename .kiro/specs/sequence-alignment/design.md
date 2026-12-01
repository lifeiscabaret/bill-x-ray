# Design Document: sequence-alignment

## 1. Where it sits

```
data/sources/ (official text, URL, date, SHA-256)
   │  scripts/align/units.ts   split each document into clauses or sections
   ▼
units (anchor, title, text)
   │  src/compare/align.ts     Smith-Waterman, one source clause against every unit
   ▼
data/alignment/<caseId>.json   result, root anchor, spans, segments, pathId link
   │
   ▼
screen (reads the file; never aligns the samples)      Web Worker (pasted texts only)
```

The engine is pure: no DOM, no Node, nothing from `src/contract/`. It does not read or
write case files. The only link to the evidence chain is the `verifiedPathId` that the
build script copies from the case file when a path joins the same two anchors.

## 2. Tokens

`tokenize(text)` returns tokens and, for each token, its start and end offset in the
original text, so that a span maps back to the text a person can quote.

- **Korean** (any Hangul in the text): one token per character after normalization.
  Whitespace and circled numbers (①–⑳) are dropped; `·` (U+00B7) and `・` (U+30FB) become
  `ㆍ` (U+318D), the form the official viewers copy. Punctuation stays a token.
- **English** (no Hangul): one token per run of letters or digits, lower-cased; a
  paragraph marker such as `(a)` is one token, so a span keeps its brackets.

shortcut: one character per Korean token aligns syllables, not words. It found the right
roots in the prototype; `Intl.Segmenter` words are a later option.

## 3. Alignment

Local alignment with linear gaps: match +2, mismatch −1, gap −1. Two rows of the score
matrix are kept, with the start cell of each running alignment, so memory is O(m) and the
span is known without a traceback matrix. Ties keep the first best cell.

## 4. Root rule

`cover = best score / (2 × source tokens)`: the share of a perfect self-alignment.
`root_found` when the best unit has `cover ≥ 0.35`; otherwise `no_root`.

Prototype values (2026-12-01, `bill-x-ray-private/align-prototype/`): KR 제15조 → 제18조
0.78; KR 제34조 best 0.11; US ih SEC. 2 against the enrolled bill best 0.04, against
P.L. 116-94 SEC. 503 0.58. Of the 41 original articles, 34 reach 0.4 and 7 do not
(제2조 정의, 제11조, 제16조, 제18조 국제협력, 제30조, 제32조, 제34조).

shortcut: 0.35 is set from two cases, not measured on labelled pairs. Any unit under it is
`no_root`, which can miss a heavily rewritten root (제16조 and 제30조 sit near the line).
That is the safe direction: a missed root shows as "no root found", never as a false
match. Revisit with a third case.

First build in TypeScript (2026-12-01), with titles and numbers left out of the unit text:
37 of the 41 original articles get a root and 4 do not (제16조, 제18조 국제협력, 제30조,
제34조); 5 of the 37 roots keep their article number. These are engine candidates; only
제15조 → 제18조 and the absence of 제34조 have been checked by two roles.

The score and `cover` never leave the engine (D-012).

## 5. Limits

`maxCells` (source tokens × all unit tokens) 120 million in the build script and
20 million in the browser worker; above it the engine returns
`{ ok: false, reason: "too_costly" }`. The worker also stops after 5 s
(`reason: "timeout"`).

## 6. Segments

For a `root_found` pair, the two span texts are split into words (runs of non-space
characters, and runs of whitespace) and compared with jsdiff `diffArrays`. Equal runs
become `["same", text]`; a run of deletions and insertions between two equal runs becomes
`["changed", before, after]`. The first build used `compareTexts`, the screen's word
comparison; it splits Korean into syllables and matched the 전 of 전력수급기본계획 with the
전 of 「전기사업법」, so the ladder showed broken words. Whole words fixed it (2026-12-01). Joining the first
text of every segment rebuilds the source span; joining `same` text and the `after` text of
`changed` rebuilds the target span (Requirement 2.2).

A `changed` run whose two sides differ only in whitespace becomes `["space", before, after]`.
Found while checking the engine on the official Korean bill (2026-12-01): the 의안정보시스템
viewer returns text line by line, and a line break may fall inside a word ("반도체산업" /
"의 발전") or between words ("반영하여야" / "한다"), so no join rule rebuilds the spaces. The
screen shows `space` as same; tokens ignore whitespace, so the root is not affected.

## 7. Files

`data/sources/manifest.json`: one entry per document: `documentId`, `versionId`, `url`,
`fetchedAt` (KST date), `sha256` of the raw file, `raw` (file name), `format`
(`govinfo-html`, `law-go-kr-xml`, `likms-viewer-text`).

`data/alignment/<caseId>.json`:

```json
{
  "caseId": "kr-semiconductor-special-act",
  "engine": { "name": "smith-waterman", "version": "1", "tokens": "ko-char" },
  "clauses": [
    {
      "from": { "documentId": "…", "versionId": "…", "anchor": "제15조" },
      "searched": [{ "documentId": "…", "versionId": "…", "units": 44 }],
      "result": "root_found",
      "to": { "documentId": "…", "versionId": "…", "anchor": "제18조" },
      "spans": { "from": [0, 152], "to": [0, 210] },
      "segments": [["same", "…"], ["changed", "관해", "관하여"]],
      "verifiedPathId": "…"
    }
  ]
}
```

`data/alignment/expected.json` lists the four expected results of Requirement 4.3.

## 8. Tests

Unit tests on short synthetic texts, and properties with fast-check:

1. A text aligned with itself covers every token (`cover = 1`), span = whole text.
2. Cutting the returned span out of each original text gives a substring whose tokens are
   the aligned tokens' range (offset map is exact).
3. Inserting unrelated units before or after the root does not change the root.
4. Joining segments rebuilds both span texts (Requirement 2.2).
5. Same input, same output.
6. Output never holds a number field outside offsets and counts.
