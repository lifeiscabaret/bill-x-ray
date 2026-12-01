// View data for the explorer screens (D-027, D-028). It reads the engine's precomputed files and
// the bundled case models, and decides nothing itself: a pair reads as checked only when the
// case's own path status, derived by the contract, is "confirmed".
import type { Evidence, ScanModel } from "../../contract";
import krAlign from "../../../data/alignment/kr-semiconductor-special-act.json";
import usAlign from "../../../data/alignment/us-116-hr748.json";
import krNews from "../../../data/news/kr-semiconductor-special-act.json";
import type { Sample } from "../samples";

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

export interface NewsClaim {
  quote: string | null;
  provision: string;
  claimByModel: "included" | "not_included" | "changed" | "unclear";
  /** The clause each model run pointed to; the located clause is the majority. */
  votes: (string | null)[];
  located: { anchor: string | null; title: string | null; finalResult: "root_found" | "no_root" | null; finalAnchor: string | null; verifiedPathId: string | null };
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

/** The clauses traced end to end, in the order the screen offers them (words under explore.q). */
export interface TraceSpec {
  id: string;
  caseId: string;
  anchor: string;
}

export const TRACES: TraceSpec[] = [
  { id: "kr15", caseId: "kr-semiconductor-special-act", anchor: "제15조" },
  { id: "kr34", caseId: "kr-semiconductor-special-act", anchor: "제34조" },
  { id: "us2", caseId: "us-116-hr748", anchor: "SEC. 2" },
];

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
