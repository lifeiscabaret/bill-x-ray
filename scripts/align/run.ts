import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type AlignSegment, findRoot } from "../../src/compare/align";
import type { Case } from "../../src/contract";
import type { LoadedSource } from "./sources";

// Shared by align:build and align:demo (spec sequence-alignment, task 3).

export interface Trace {
  caseId: string;
  from: { source: string; anchor: string };
  search: string[];
  expect: { result: "root_found" | "no_root"; anchor?: string };
}

export interface MapSpec {
  caseId: string;
  from: string;
  search: string;
}

export interface Expected {
  note: string;
  traces: Trace[];
  maps: MapSpec[];
}

export interface DocRef {
  documentId: string;
  versionId: string;
}

export interface ClauseResult {
  from: DocRef & { anchor: string };
  searched: (DocRef & { units: number })[];
  result: "root_found" | "no_root";
  to: (DocRef & { anchor: string }) | null;
  /** Position of the root among the units of its own document (0-based), so a screen can show
   * where in the document it sits; null when no root. */
  toIndex: number | null;
  spans: { from: [number, number]; to: [number, number] } | null;
  segments: AlignSegment[];
  /** Source and root text of the spans, for the screen; null when no root. */
  texts: { from: string; to: string } | null;
  verifiedPathId: string | null;
}

export interface MapRow {
  anchor: string;
  title: string;
  result: "root_found" | "no_root";
  to: string | null;
  toTitle: string | null;
  /** The case path two roles checked between this article and its root, if the case file holds one. */
  verifiedPathId: string | null;
}

export interface AlignmentFile {
  caseId: string;
  engine: { name: "smith-waterman"; version: "1"; tokens: string };
  note: string;
  clauses: ClauseResult[];
  maps: { from: DocRef; searched: DocRef & { units: number }; rows: MapRow[]; units: MapUnits }[];
}

/** Every unit on both sides in document order, with its length in characters, so a screen can
 * draw both documents to scale. Titles come from the splitter; the engine never reads them. */
export interface MapUnits {
  from: { anchor: string; chars: number }[];
  to: { anchor: string; title: string; chars: number }[];
}

// The build reads whole public laws; the browser limit is lower (design §5).
const BUILD_CELLS = 2_000_000_000;

const ref = (s: LoadedSource): DocRef => ({ documentId: s.entry.documentId, versionId: s.entry.versionId });

function get(sources: Map<string, LoadedSource>, id: string): LoadedSource {
  const s = sources.get(id);
  if (!s) throw new Error(`source ${id} is not in the manifest`);
  return s;
}

// An evidence anchor is written as on the page ("SEC. 503. REPEAL OF …", "제18조(…)"); a unit
// anchor may carry the division the splitter added ("Div. N SEC. 503"), which the page heading
// does not repeat.
const anchorMatches = (evidenceAnchor: string, unitAnchor: string) =>
  [unitAnchor, unitAnchor.replace(/^Div\. [A-Z]+ /, "")].some(
    (a) => evidenceAnchor === a || (evidenceAnchor.startsWith(a) && !/^[0-9의]/.test(evidenceAnchor.slice(a.length))),
  );

/** The checked clause path between the same two anchors, if the case file holds one. */
export function verifiedPath(c: Case | null, from: DocRef & { anchor: string }, to: DocRef & { anchor: string }): string | null {
  if (!c) return null;
  const ev = new Map(c.evidence.map((e) => [e.evidenceId, e]));
  const at = (id: string, d: DocRef & { anchor: string }) => {
    const e = ev.get(id);
    return !!e && e.documentId === d.documentId && e.versionId === d.versionId && anchorMatches(e.anchor, d.anchor) && e.check.state === "matched_official";
  };
  for (const p of c.paths) {
    if (p.reviewState !== "confirmed" || !["carried", "transferred", "same_outcome_separate_law"].includes(p.kind)) continue;
    if (p.from.type !== "clause" || p.to.type !== "clause") continue;
    if (at(p.from.evidenceId, from) && at(p.to.evidenceId, to)) return p.pathId;
  }
  return null;
}

export function runTrace(t: Trace, sources: Map<string, LoadedSource>, c: Case | null): ClauseResult {
  const src = get(sources, t.from.source);
  const unit = src.units.find((u) => u.anchor === t.from.anchor);
  if (!unit) throw new Error(`${t.from.source}: no unit ${t.from.anchor}`);
  const targets = t.search.map((id) => get(sources, id));
  const all = targets.flatMap((s) => s.units.map((u) => ({ s, u })));
  const r = findRoot(unit.text, all.map(({ u }) => ({ anchor: u.anchor, text: u.text })), { maxCells: BUILD_CELLS });
  if (!r.ok) throw new Error(`${t.from.anchor}: ${r.reason}`);
  const from = { ...ref(src), anchor: unit.anchor };
  const searched = targets.map((s) => ({ ...ref(s), units: s.units.length }));
  if (r.result === "no_root") return { from, searched, result: "no_root", to: null, toIndex: null, spans: null, segments: [], texts: null, verifiedPathId: null };
  const hit = all[r.index];
  const to = { ...ref(hit.s), anchor: hit.u.anchor };
  const toIndex = hit.s.units.indexOf(hit.u);
  return {
    from, searched, result: "root_found", to, toIndex, spans: r.spans, segments: r.segments ?? [],
    texts: { from: unit.text.slice(r.spans.from[0], r.spans.from[1]), to: hit.u.text.slice(r.spans.to[0], r.spans.to[1]) },
    verifiedPathId: verifiedPath(c, from, to),
  };
}

export function runMap(m: MapSpec, sources: Map<string, LoadedSource>, c: Case | null = null): AlignmentFile["maps"][number] {
  const src = get(sources, m.from), dst = get(sources, m.search);
  const rows = src.units.map((u): MapRow => {
    const r = findRoot(u.text, dst.units, { maxCells: BUILD_CELLS });
    if (!r.ok || r.result === "no_root") return { anchor: u.anchor, title: u.title, result: "no_root", to: null, toTitle: null, verifiedPathId: null };
    const verifiedPathId = verifiedPath(c, { ...ref(src), anchor: u.anchor }, { ...ref(dst), anchor: r.anchor });
    return { anchor: u.anchor, title: u.title, result: "root_found", to: r.anchor, toTitle: dst.units[r.index].title, verifiedPathId };
  });
  const units: MapUnits = {
    from: src.units.map((u) => ({ anchor: u.anchor, chars: [...u.text].length })),
    to: dst.units.map((u) => ({ anchor: u.anchor, title: u.title, chars: [...u.text].length })),
  };
  return { from: ref(src), searched: { ...ref(dst), units: dst.units.length }, rows, units };
}

export function readCase(caseId: string, root = "."): Case | null {
  const p = join(root, "data", "cases", `${caseId}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Case) : null;
}

export function sameResult(r: ClauseResult, e: Trace["expect"]): boolean {
  return r.result === e.result && (e.result === "no_root" || r.to?.anchor === e.anchor);
}

export function argValue(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
