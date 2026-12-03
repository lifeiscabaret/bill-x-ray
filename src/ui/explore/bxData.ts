// The redesign's data (prototype bill-xray-redesign-1203-v2, src/bx-data.js), built from this
// repository's data instead of typed-in constants. The field names and shapes are the
// prototype's, so a port can replace `import * as D from "./bx-data.js"` with
// `const D = bxData(modelOf)` and keep reading D.COUNTS, D.ARTICLES, D.byNum(15) and the rest.
//
// It decides nothing. Results come from the engine's precomputed map (data/alignment/),
// "confirmed" only from the case's own path status (checkedAnchors in data.ts, D-027), and
// English from the team's table (data/translations/en.json, D-035): never evidence, shown on the
// English screen only, and the renderer decides when. The prototype's STRINGS are interface
// copy and belong in src/i18n (structure.md), not here.
//
// Where the prototype and the data differ, this follows the data:
// - ART15_ALIGN is the engine's segments, every character in order. A stretch that differs only
//   in spacing is kind "space" with each side's own text; the prototype has no such kind. There
//   is no "①" row: the engine's span starts after the paragraph mark.
// - ART15_KO_P1 and ART34_KO_FIRST are the two-role checked excerpts, word for word.
// - Every article has its English title, and FINAL_EN holds every article of the final law.
// - ART15_CHECKS and ART34_CHECK hold what the prototype leaves as "[official URL] · [date]".
import type { ScanModel } from "../../contract";
import {
  absenceOf, absencePathFor, type AlignClause, type AlignFile, type AlignMap, ALIGNMENTS, checkOf, genomeOf, type Segment, sourceRow,
} from "./data";
import { TRANSLATIONS } from "./translations";

export const RESULT_KINDS = ["moved", "same", "notfound", "onlyfinal"] as const;

export type BxResult = "moved" | "same" | "notfound";

export interface BxArticle {
  /** Article number in the original bill. */
  n: number;
  /** Title as the official text writes it. */
  ko: string;
  /** Characters of the article (the prototype sizes keys by it). */
  len: number;
  result: BxResult;
  /** Article number in the final law; null when not found. */
  to: number | null;
  /** The team's English title; null when the table holds none. */
  en: string | null;
  /** True only where two roles checked the result. */
  confirmed: boolean;
}

export interface BxOnlyFinal {
  n: number;
  ko: string;
  en: string | null;
}

export type BxAlignRow =
  | { kind: "same"; a: string }
  | { kind: "sub"; a: string; b: string; en: string | null }
  | { kind: "space"; a: string; b: string };

export interface BxRoleCheck {
  role: string;
  at: string;
}

/** One checked evidence row: the official page opened and who checked it when. */
export interface BxSourceCheck {
  documentId: string;
  versionId: string;
  anchor: string;
  url: string | null;
  a: BxRoleCheck | null;
  b: BxRoleCheck | null;
}

/** A checked absence: the version searched, how, and who checked it when. */
export interface BxAbsenceCheck {
  documentId: string;
  versionId: string;
  url: string | null;
  scope: "whole_text" | { articles: string[] };
  terms: string[];
  termsEn: (string | null)[];
  a: BxRoleCheck | null;
  b: BxRoleCheck | null;
}

export interface BxData {
  BILL: { origNo: string; finalNo: string; origCount: number; finalCount: number };
  COUNTS: { original: number; final: number; rootFound: number; moved: number; same: number; notFound: number; onlyFinal: number; confirmed: number };
  ARTICLES: BxArticle[];
  ONLY_FINAL: BxOnlyFinal[];
  FINAL_EN: Record<number, string>;
  ART15_ALIGN: BxAlignRow[];
  ART15_KO_P1: string | null;
  ART15_EN_P1: string | null;
  ART15_CHECKS: BxSourceCheck[];
  ART34_KO_FIRST: string | null;
  ART34_CHECK: BxAbsenceCheck | null;
  byNum(n: number): BxArticle | null;
  finalSource(m: number): BxArticle | null;
  onlyFinal(m: number): BxOnlyFinal | null;
}

/** "제15조" is 15. Any other shape (제15조의2, SEC. 2) is NaN: the prototype numbers articles 1..n. */
const articleNo = (anchor: string): number => {
  const m = /^제(\d+)조$/.exec(anchor);
  return m ? Number(m[1]) : Number.NaN;
};

const docNo = (documentId: string): string => /\d+/.exec(documentId)?.[0] ?? documentId;

const fromTable = (section: Record<string, string>, key: string | null | undefined): string | null =>
  key && Object.hasOwn(section, key) ? (section[key] ?? null) : null;

const titleEn = (ko: string) => fromTable(TRANSLATIONS.titles, ko);

const roleOf = (by: string | null | undefined, at: string | null | undefined): BxRoleCheck | null => (by && at ? { role: by, at } : null);

function alignRow(s: Segment): BxAlignRow {
  if (s[0] === "same") return { kind: "same", a: s[1] };
  if (s[0] === "space") return { kind: "space", a: s[1], b: s[2] };
  const a = fromTable(TRANSLATIONS.texts, s[1].trim());
  const b = fromTable(TRANSLATIONS.texts, s[2].trim());
  return { kind: "sub", a: s[1], b: s[2], en: a && b ? `${a} → ${b}` : null };
}

/** The first bill-wide map the data holds, as mainGenome picks it (today: the Korean case). */
function mainMap(): { file: AlignFile; map: AlignMap } | null {
  for (const file of ALIGNMENTS) for (const map of file.maps) if (map.units) return { file, map };
  return null;
}

const clauseOf = (file: AlignFile, map: AlignMap, n: number): AlignClause | null =>
  file.clauses.find((c) => c.from.documentId === map.from.documentId && c.from.versionId === map.from.versionId && articleNo(c.from.anchor) === n) ?? null;

function sourceChecks(model: ScanModel | null, c: AlignClause | null): BxSourceCheck[] {
  const check = c ? checkOf(model, c.verifiedPathId) : null;
  if (!check?.confirmed) return [];
  return check.rows.map((e) => ({
    documentId: e.documentId,
    versionId: e.versionId,
    anchor: e.anchor,
    url: e.check.url,
    a: roleOf(e.check.checkedBy, e.check.checkedAt),
    b: roleOf(e.check.confirmedBy, e.check.confirmedAt),
  }));
}

function absenceCheck(model: ScanModel | null, c: AlignClause | null, map: AlignMap): BxAbsenceCheck | null {
  if (!c || c.result !== "no_root") return null;
  const pathId = absencePathFor(model, c.from, map.searched);
  if (!checkOf(model, pathId)?.confirmed) return null;
  const v = absenceOf(model, pathId);
  if (!v) return null;
  return {
    documentId: v.version.documentId,
    versionId: v.version.versionId,
    url: v.version.sourceUrl,
    scope: v.scope,
    terms: v.terms,
    termsEn: v.terms.map((t) => fromTable(TRANSLATIONS.terms, t)),
    a: roleOf(v.roles.a, v.roles.aDate),
    b: roleOf(v.roles.b, v.roles.bDate),
  };
}

/** The prototype's data for the bill-wide map, or null when the data holds none. */
export function bxData(modelOf: (caseId: string) => ScanModel | null): BxData | null {
  const main = mainMap();
  if (!main) return null;
  const { file, map } = main;
  const model = modelOf(file.caseId);
  const g = genomeOf(file, map, model);

  const ARTICLES: BxArticle[] = g.fromBands.map((b) => {
    const result: BxResult = b.fate === "none" ? "notfound" : b.fate === "kept" ? "same" : "moved";
    return { n: articleNo(b.anchor), ko: b.title, len: b.chars, result, to: result === "notfound" || !b.to ? null : articleNo(b.to), en: titleEn(b.title), confirmed: b.checked };
  });
  const ONLY_FINAL: BxOnlyFinal[] = g.toBands.filter((b) => b.fate === "new").map((b) => ({ n: articleNo(b.anchor), ko: b.title, en: titleEn(b.title) }));
  const FINAL_EN: Record<number, string> = {};
  for (const b of g.toBands) {
    const en = titleEn(b.title);
    if (en) FINAL_EN[articleNo(b.anchor)] = en;
  }

  const c15 = clauseOf(file, map, 15);
  const c34 = clauseOf(file, map, 34);
  const ko15 = c15 ? (sourceRow(model, c15.from)?.excerpt ?? null) : null;

  return {
    BILL: { origNo: docNo(map.from.documentId), finalNo: docNo(map.searched.documentId), origCount: g.counts.total, finalCount: g.counts.toTotal },
    COUNTS: {
      original: g.counts.total,
      final: g.counts.toTotal,
      rootFound: g.counts.found,
      moved: g.counts.moved,
      same: g.counts.kept,
      notFound: g.counts.none,
      onlyFinal: g.counts.added,
      confirmed: g.counts.checked,
    },
    ARTICLES,
    ONLY_FINAL,
    FINAL_EN,
    ART15_ALIGN: c15 && c15.result === "root_found" ? c15.segments.map(alignRow) : [],
    ART15_KO_P1: ko15,
    ART15_EN_P1: fromTable(TRANSLATIONS.texts, ko15),
    ART15_CHECKS: sourceChecks(model, c15),
    ART34_KO_FIRST: c34 ? (sourceRow(model, c34.from)?.excerpt ?? null) : null,
    ART34_CHECK: absenceCheck(model, c34, map),
    byNum: (n) => ARTICLES.find((a) => a.n === n) ?? null,
    finalSource: (m) => ARTICLES.find((a) => a.to === m) ?? null,
    onlyFinal: (m) => ONLY_FINAL.find((o) => o.n === m) ?? null,
  };
}
