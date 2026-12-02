# Requirements Document: sequence-alignment

## Introduction

A clause rarely keeps its number on the way from a bill to a law. In the Korean
Semiconductor Special Act, 5 of the 41 articles of the original bill keep their number in
the enacted law (prototype run, 2026-12-01); the power and water article moves from 제15조
to 제18조 and changes its title and wording. Biologists meet the same problem with genes
that mutate, are renamed and move between organisms, and they find them by sequence
alignment. This spec brings local sequence alignment (Smith-Waterman) to bill clauses: for
one clause of an earlier version, it finds the clause of a later document that shares its
root, and returns the exact stretch of text on both sides.

The engine only proposes. A pair it finds is a candidate until two roles have checked it on
the official pages (D-002, D-006); the screen never shows its internal score (D-012).

Related: `product.md`, `research-data.md`, `alignment.md`; specs `data-contract` (paths and
evidence), `scan-screen` (screen), `research-ingest` (source text). Decision D-027.

## Glossary

- **Engine**: the alignment code in `src/compare/align.ts`.
- **Source_Clause**: one clause of an earlier version, the one being traced.
- **Target_Units**: the clauses or sections of a later document that are searched.
- **Root**: the Target_Unit whose text shares the longest well-scored local alignment with
  the Source_Clause, when that alignment passes the Root_Rule.
- **Root_Rule**: the internal rule that decides `root_found` or `no_root` (design §4).
- **Span**: a pair of character ranges, one in the Source_Clause and one in the Root, that
  the alignment matched.
- **Segments**: the Span split into stretches that are the same on both sides and stretches
  that changed.
- **Alignment_File**: `data/alignment/<caseId>.json`, written by the build script.
- **Verified_Path**: a clause path of the case file whose evidence passed the two-role
  recheck.

## Requirements

### Requirement 1: Find the root of a clause

**User Story:** As a legislative reporter, I want to know where a clause of the original
bill went in the final law, even when its number and title changed, so that I do not follow
the number into the wrong article.

#### Acceptance Criteria

1. WHEN given a Source_Clause and a list of Target_Units, THE Engine SHALL align the
   Source_Clause with every Target_Unit and return the best Target_Unit with result
   `root_found` if it passes the Root_Rule, or result `no_root` otherwise.
2. THE Engine SHALL not use clause numbers or titles to choose the Root.
3. WHEN `root_found`, THE Engine SHALL return the Span: character offsets into the original,
   un-normalized texts of both sides.
4. THE Engine SHALL handle Korean text (one token per syllable after normalization) and
   English text (one token per word) with the same code path.
5. THE Engine SHALL be deterministic: the same input gives the same output, and ties go to
   the Target_Unit that comes first.

### Requirement 2: Show what changed inside the root

**User Story:** As a reporter, I want to see the words that stayed and the words that
changed between the clause and its root, so that I can quote the change.

#### Acceptance Criteria

1. WHEN `root_found`, THE Engine SHALL return Segments of the Span, each marked `same`,
   `changed` or `space` (only whitespace differs), compared word by word, a word being a
   run of non-space characters.
2. Joining the source side of the Segments SHALL rebuild the source text of the Span, and
   joining the target side SHALL rebuild the target text of the Span.

### Requirement 3: Candidate, never confirmed

**User Story:** As the product owner, I want every engine result to read as a candidate, so
that an engine guess never shows as a checked fact.

#### Acceptance Criteria

1. THE Engine and the Alignment_File SHALL hold no score, percentage, rank number or
   similarity figure (D-012). Scores exist only inside the Engine.
2. THE Alignment_File SHALL link a pair to a Verified_Path only through its `pathId`; the
   Engine SHALL never create or change a path, evidence row or recheck record.
3. WHEN a pair has no Verified_Path, THE screen SHALL label it as an engine candidate that
   no person has checked.
4. A `no_root` result SHALL read as "the engine found no root in these units", never as
   "removed" or "deleted".

### Requirement 4: Reproduce the claim with one command

**User Story:** As a judge, I want to run one command and see the engine find the three
results the team claims, so that I do not have to trust the write-up.

#### Acceptance Criteria

1. `npm run align:demo` SHALL run offline, with no keys, from official texts kept in
   `data/sources/` with their URL, fetch date and SHA-256.
2. It SHALL print, for each traced clause, the source anchor, the result, the root anchor
   (when found) and the first and last words of both sides of the Span, and no score.
3. It SHALL exit 1 if any of these differ from the expected results in
   `data/alignment/expected.json`: KR 제15조 → 제18조 `root_found`; KR 제34조 `no_root`;
   US H.R. 748 ih SEC. 2 against the enrolled H.R. 748 `no_root`; the same clause against
   P.L. 116-94 → SEC. 503 `root_found`.

### Requirement 5: Precompute the samples, keep the screen responsive

**User Story:** As a viewer, I want the samples to open at once and my own texts to align
without freezing the page.

#### Acceptance Criteria

1. `scripts/align/build.ts` SHALL write the Alignment_File of each sample from
   `data/sources/`, and the app SHALL read the samples from those files, not align them in
   the browser.
2. WHEN the user aligns pasted texts, THE Engine SHALL run in a Web Worker and the page
   SHALL stay usable.
3. THE Engine SHALL refuse inputs over its limits (design §5) with a reason, not hang.
4. WHEN a user pastes a clause and a later document on the "Try your own text" screen, THE
   page SHALL split the document by its headings (제N조, SEC. N.) or, without headings, by
   paragraph, leave a heading at the start of the clause out of what is aligned, and run the
   Engine in the worker. The result SHALL read as an engine candidate and never as
   confirmed. An example MAY fill the two boxes from `data/sources/`; running it is a
   pasted-text run and SHALL give the root the build recorded for that clause.

### Requirement 6: Kiro checks

1. A hook SHALL run the alignment tests when `src/compare/align.ts` or
   `scripts/align/` is saved.
2. `alignment.md` steering SHALL state the rules of Requirement 3 for every agent.
