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

export interface AlignFile {
  caseId: string;
  clauses: AlignClause[];
  maps: { from: DocRef; searched: DocRef & { units: number }; rows: MapRow[] }[];
}

export interface NewsClaim {
  quote: string | null;
  provision: string;
  claimByModel: "included" | "not_included" | "changed" | "unclear";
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
