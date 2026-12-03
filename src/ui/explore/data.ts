// View data for the explorer screens (D-027, D-028). It reads the engine's precomputed files and
// the bundled case models, and decides nothing itself: a pair reads as checked only when the
// case's own path status, derived by the contract, is "confirmed".
import type { Evidence, ScanModel } from "../../contract";
import krAlign from "../../../data/alignment/kr-semiconductor-special-act.json";
import usAlign from "../../../data/alignment/us-116-hr748.json";
import krNews from "../../../data/news/kr-semiconductor-special-act.json";
import type { Sample } from "../samples";
import type { Route } from "./router";

export type Segment = ["same", string] | ["changed", string, string] | ["space", string, string];

export interface DocRef {
  documentId: string;
  versionId: string;
}

export interface AlignClause {
  from: DocRef & { anchor: string };
  searched: (DocRef & { units: number })[];
  result: "root_found" | "no_root";
  to: (DocRef & { anchor: string }) | null;
  toIndex: number | null;
  segments: Segment[];
  texts: { from: string; to: string } | null;
  verifiedPathId: string | null;
}

export interface MapRow {
  anchor: string;
  title: string;
  result: "root_found" | "no_root";
  to: string | null;
  toTitle: string | null;
  /** The case path two roles checked between this article and its root, written by align:build. */
  verifiedPathId?: string | null;
}

export interface AlignMap {
  from: DocRef;
  searched: DocRef & { units: number };
  rows: MapRow[];
  units: { from: { anchor: string; chars: number }[]; to: { anchor: string; title: string; chars: number }[] };
}

export interface AlignFile {
  caseId: string;
  clauses: AlignClause[];
  maps: AlignMap[];
}

export interface FinalMatch {
  anchor: string | null;
  title: string | null;
  /** Original articles whose root this final article is; [] when it is only in the final law. */
  from: string[];
}

export interface NewsClaim {
  quote: string | null;
  provision: string;
  claimByModel: "included" | "not_included" | "changed" | "unclear";
  /** The original-bill article each of the model's search phrases points to; `located` is the majority. */
  votes: (string | null)[];
  located: { anchor: string | null; title: string | null; finalResult: "root_found" | "no_root" | null; finalAnchor: string | null; verifiedPathId: string | null };
  /** The same phrases searched in the final law itself (D-031); absent or empty when it was not searched. */
  finalVotes?: (string | null)[];
  final?: FinalMatch | null;
}

/**
 * The final-law article a claim names when the path through the original bill does not lead to
 * it: the engine's own match in the final law, not a root. Null when that path reaches the same
 * article, or when the final law was not searched (a claim that something was left out).
 */
export function directOf(c: NewsClaim): FinalMatch | null {
  const f = c.final;
  if (!f?.anchor) return null;
  if (c.located.finalResult === "root_found" && c.located.finalAnchor === f.anchor) return null;
  return f;
}

export interface NewsArticle {
  inputId: string;
  caseId: string;
  language: "ko" | "en";
  publisher: string;
  title: string;
  url: string;
  date: string;
  claims: NewsClaim[];
}

export interface NewsFile {
  model: string;
  runAt: string;
  articles: NewsArticle[];
}

export const ALIGNMENTS: AlignFile[] = [usAlign as AlignFile, krAlign as AlignFile];
export const NEWS: NewsFile[] = [krNews as NewsFile];

/** What the screen may say about a pair, from the case's derived path status only. */
export interface Check {
  pathId: string;
  kind: string;
  confirmed: boolean;
  rows: Evidence[];
}

export function checkOf(model: ScanModel | null | undefined, pathId: string | null): Check | null {
  if (!model || !pathId) return null;
  const path = model.case.paths.find((p) => p.pathId === pathId);
  const view = model.paths[pathId];
  if (!path || !view) return null;
  const rows = path.evidenceRefs.map((id) => model.case.evidence.find((e) => e.evidenceId === id)).filter((e): e is Evidence => !!e);
  return { pathId, kind: path.kind, confirmed: view.status === "confirmed", rows };
}

/**
 * A checked absence in its three parts: the clause, the version that was searched, and how. The
 * contract also needs a passing row from the searched version (it shows that version was opened);
 * that row is about another article, so it is not shown as evidence of this clause.
 */
export interface AbsenceView {
  clause: Evidence | null;
  version: { documentId: string; versionId: string; sourceUrl: string | null };
  scope: "whole_text" | { articles: string[] };
  terms: string[];
  roles: { a: string; aDate: string; b: string | null; bDate: string | null };
}

export function absenceOf(model: ScanModel | null | undefined, pathId: string | null): AbsenceView | null {
  if (!model || !pathId) return null;
  const p = model.case.paths.find((x) => x.pathId === pathId);
  const a = p?.kind === "not_included" ? p.absenceCheck : null;
  if (!p || !a) return null;
  const from = p.from;
  const clause = from.type === "clause" ? (model.case.evidence.find((e) => e.evidenceId === from.evidenceId) ?? null) : null;
  return {
    clause,
    version: { documentId: a.documentId, versionId: a.versionId, sourceUrl: sourceUrlOf(model, a) },
    scope: a.scope,
    terms: a.searchedFor,
    roles: { a: a.checkedBy ?? "", aDate: a.checkedAt ?? "", b: a.confirmedBy ?? null, bDate: a.confirmedAt ?? null },
  };
}

/** The checked "not found in this version" path for a clause, when the case holds one. */
export function absencePathFor(model: ScanModel | null | undefined, from: AlignClause["from"], searched: DocRef): string | null {
  if (!model) return null;
  const ev = new Map(model.case.evidence.map((e) => [e.evidenceId, e]));
  const startsAt = (anchor: string) => anchor === from.anchor || (anchor.startsWith(from.anchor) && !/^[0-9의]/.test(anchor.slice(from.anchor.length)));
  const p = model.case.paths.find((p) => {
    if (p.kind !== "not_included" || p.from.type !== "clause" || p.to.type !== "version") return false;
    const e = ev.get(p.from.evidenceId);
    return !!e && e.documentId === from.documentId && e.versionId === from.versionId && startsAt(e.anchor) && p.to.documentId === searched.documentId && p.to.versionId === searched.versionId;
  });
  return p?.pathId ?? null;
}

/** The evidence row of the case that holds the clause's own text, if two roles checked it. */
export function sourceRow(model: ScanModel | null | undefined, from: AlignClause["from"]): Evidence | null {
  if (!model) return null;
  return (
    model.case.evidence.find(
      (e) => e.documentId === from.documentId && e.versionId === from.versionId && (e.anchor === from.anchor || (e.anchor.startsWith(from.anchor) && !/^[0-9의]/.test(e.anchor.slice(from.anchor.length)))) && model.gate[e.evidenceId]?.pass,
    ) ?? null
  );
}

/** The answer to "did it make it in?", in record-state terms only. */
export type Verdict = "carried" | "carried_changed" | "separate_law" | "not_found";

export function verdictOf(c: AlignClause, kind: string | undefined): Verdict {
  if (c.result === "no_root") return "not_found";
  if (kind === "same_outcome_separate_law") return "separate_law";
  return c.segments.some((s) => s[0] === "changed") ? "carried_changed" : "carried";
}

export function modelFor(samples: Sample[], caseId: string): ScanModel | null {
  return samples.find((s) => s.caseId === caseId && !s.blocked)?.model ?? null;
}

export function sourceUrlOf(model: ScanModel | null | undefined, ref: DocRef): string | null {
  return model?.case.documents.find((d) => d.documentId === ref.documentId && d.versionId === ref.versionId)?.sourceUrl ?? null;
}

/** The language of a version's original text (a language tag), for the language mark of a quote from it. */
export function languageOf(model: ScanModel | null | undefined, ref: DocRef | null | undefined): string | undefined {
  if (!ref) return undefined;
  return model?.case.documents.find((d) => d.documentId === ref.documentId && d.versionId === ref.versionId)?.language;
}

/**
 * The clauses traced end to end, in the order the screen offers them (words under explore.q).
 * `splitPaths` shows the bill's path and the clause's path apart above the trace, for a case
 * whose number went one way and whose clause another (review of 2026-12-01, item 2). The paths
 * are read from the case (tracePathsOf); their words and reference links are copy, under
 * explore.q.<id>Bill / <id>Clause and explore.paths.
 */
export interface TraceSpec {
  id: string;
  caseId: string;
  anchor: string;
  splitPaths?: boolean;
}

export const TRACES: TraceSpec[] = [
  { id: "kr15", caseId: "kr-semiconductor-special-act", anchor: "제15조" },
  { id: "kr34", caseId: "kr-semiconductor-special-act", anchor: "제34조" },
  { id: "us2", caseId: "us-116-hr748", anchor: "SEC. 2", splitPaths: true },
];

/** One of the two paths of a split trace: the case path, and the copy key it is written under. */
export interface TracePath {
  pathId: string;
  track: "number" | "clause";
  key: string;
}

/**
 * The bill's path (a number-track path that starts at the traced clause's version) and the
 * clause's path (the checked path the engine's root links to), both from the case file.
 */
export function tracePathsOf(model: ScanModel | null | undefined, q: TraceSpec): TracePath[] {
  if (!model || !q.splitPaths) return [];
  const passes = passesOf(q);
  const from = passes[0]?.from;
  if (!from) return [];
  const bill = model.case.paths.find((p) => model.paths[p.pathId]?.track === "number" && p.from.type === "version" && p.from.documentId === from.documentId && p.from.versionId === from.versionId);
  const clauseId = passes.map((c) => c.verifiedPathId).find((id): id is string => !!id && model.case.paths.some((p) => p.pathId === id));
  const out: TracePath[] = [];
  if (bill) out.push({ pathId: bill.pathId, track: "number", key: `${q.id}Bill` });
  if (clauseId) out.push({ pathId: clauseId, track: "clause", key: `${q.id}Clause` });
  return out;
}

/** The version a path ends in: the version itself, or the version that holds its end clause. */
export function endVersionOf(model: ScanModel | null | undefined, pathId: string): DocRef | null {
  const p = model?.case.paths.find((x) => x.pathId === pathId);
  if (!model || !p) return null;
  const to = p.to;
  if (to.type === "version") return { documentId: to.documentId, versionId: to.versionId };
  if (to.type !== "clause") return null;
  const e = model.case.evidence.find((x) => x.evidenceId === to.evidenceId);
  return e ? { documentId: e.documentId, versionId: e.versionId } : null;
}

/** The latest date the case records for the version a path ends in, as written; null when none. */
export function endDateOf(model: ScanModel | null | undefined, pathId: string): string | null {
  const v = endVersionOf(model, pathId);
  if (!model || !v) return null;
  const dates = model.case.events.filter((e) => e.documentId === v.documentId && e.versionId === v.versionId && e.eventDate !== "unknown").map((e) => e.eventDate);
  return dates.sort().at(-1) ?? null;
}

/** The stage label of a version when its document has more than one version in the case. */
export function stageOf(model: ScanModel | null | undefined, ref: DocRef): string | null {
  const versions = model?.case.documents.filter((d) => d.documentId === ref.documentId) ?? [];
  if (versions.length < 2) return null;
  return versions.find((d) => d.versionId === ref.versionId)?.localEventLabel ?? null;
}

/**
 * The traces the root page draws: one clause of the bill on one screen. The U.S. trace keeps the
 * long page, because it has two paths to tell apart.
 */
export const ROOT_IDS = ["kr15", "kr34"];

/** Where a trace opens from any link on any screen: the root page for a Korean clause, else the long page. */
export const traceRoute = (id: string): Route => (ROOT_IDS.includes(id) ? { page: "root", id } : { page: "trace", id });

export const passesOf = (q: TraceSpec): AlignClause[] =>
  ALIGNMENTS.find((a) => a.caseId === q.caseId)?.clauses.filter((c) => c.from.anchor === q.anchor) ?? [];

export const traceFor = (caseId: string, anchor: string | null): TraceSpec | null =>
  TRACES.find((x) => x.caseId === caseId && x.anchor === anchor) ?? null;

/** How one original article relates to the final law, in record-state terms (no scores). */
export type Fate = "kept" | "moved" | "none";
/** A final-law article no original article leads to. */
export type ToFate = "linked" | "new";

export interface GeneBand {
  anchor: string;
  title: string;
  chars: number;
  /** Start and end along the strand, 0..1. */
  a: number;
  b: number;
}

export interface FromBand extends GeneBand {
  fate: Fate;
  to: string | null;
  checked: boolean;
}

export interface ToBand extends GeneBand {
  fate: ToFate;
  from: string[];
}

export interface Genome {
  caseId: string;
  from: DocRef;
  to: DocRef;
  fromBands: FromBand[];
  toBands: ToBand[];
  counts: { total: number; found: number; kept: number; moved: number; none: number; added: number; checked: number; toTotal: number };
}

/** Lays units end to end along a strand of length 1, each as long as its text, with small gaps. */
function strand<T extends { chars: number }>(units: T[]): (T & { a: number; b: number })[] {
  const gap = 0.0035;
  const total = units.reduce((n, u) => n + Math.max(u.chars, 1), 0);
  const room = 1 - gap * (units.length - 1);
  let x = 0;
  return units.map((u) => {
    const w = (Math.max(u.chars, 1) / total) * room;
    const band = { ...u, a: x, b: x + w };
    x += w + gap;
    return band;
  });
}

/** Anchors of original articles whose result two roles checked: a root pair or a checked absence. */
export function checkedAnchors(file: AlignFile, m: AlignMap, model: ScanModel | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const r of m.rows) if (r.verifiedPathId && checkOf(model, r.verifiedPathId)?.confirmed) out.add(r.anchor);
  for (const c of file.clauses) {
    if (c.verifiedPathId && checkOf(model, c.verifiedPathId)?.confirmed) out.add(c.from.anchor);
    if (c.result === "no_root" && checkOf(model, absencePathFor(model, c.from, m.searched))?.confirmed) out.add(c.from.anchor);
  }
  return out;
}

export function genomeOf(file: AlignFile, m: AlignMap, model: ScanModel | null | undefined): Genome {
  const checked = checkedAnchors(file, m, model);
  const rowOf = new Map(m.rows.map((r) => [r.anchor, r]));
  const fromBands: FromBand[] = strand(m.units.from).map((u) => {
    const r = rowOf.get(u.anchor);
    const fate: Fate = !r || r.result === "no_root" ? "none" : r.to === r.anchor ? "kept" : "moved";
    return { ...u, title: r?.title ?? "", fate, to: r?.to ?? null, checked: checked.has(u.anchor) };
  });
  const toBands: ToBand[] = strand(m.units.to).map((u) => {
    const from = m.rows.filter((r) => r.to === u.anchor).map((r) => r.anchor);
    return { ...u, fate: from.length ? "linked" : "new", from };
  });
  const found = fromBands.filter((b) => b.fate !== "none").length;
  const kept = fromBands.filter((b) => b.fate === "kept").length;
  return {
    caseId: file.caseId,
    from: m.from,
    to: m.searched,
    fromBands,
    toBands,
    counts: {
      total: fromBands.length,
      found,
      kept,
      moved: found - kept,
      none: fromBands.length - found,
      added: toBands.filter((b) => b.fate === "new").length,
      checked: checked.size,
      toTotal: toBands.length,
    },
  };
}

/** The first bill-wide map the data holds (today there is one: the Korean case). */
export function mainGenome(modelOf: (caseId: string) => ScanModel | null): Genome | null {
  for (const file of ALIGNMENTS) for (const m of file.maps) if (m.units) return genomeOf(file, m, modelOf(file.caseId));
  return null;
}

/** The kind of change a stretch is, in sequence-alignment terms. Whitespace reads as same. */
export type Mutation = "substitution" | "insertion" | "fromOnly";

export function mutationOf(s: Segment): Mutation | null {
  if (s[0] !== "changed") return null;
  if (s[1] === "") return "insertion";
  if (s[2] === "") return "fromOnly";
  return "substitution";
}

export const fromText = (s: Segment) => s[1];
export const toText = (s: Segment) => (s[0] === "same" ? s[1] : s[2]);
