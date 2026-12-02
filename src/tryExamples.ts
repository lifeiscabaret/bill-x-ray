/// <reference types="vite/client" />
// Examples for the "Try your own text" screen (spec sequence-alignment, task 6). An example
// only fills the two boxes, the way a person would paste them: the clause from the engine's
// precomputed file or the case's checked excerpt, and the later document as plain text made
// from the official source this project fetched. Running it is a pasted-text run in the
// worker; its result is not stored or shown as checked. The source file is loaded only when
// an example is picked, so it is not in the first page load.
import { lawGoKrUnits, type SourceUnit } from "./compare/units";
import krAlign from "../data/alignment/kr-semiconductor-special-act.json";

export interface ClauseRef {
  documentId: string;
  versionId: string;
  anchor: string;
}

type KrFile = { caseId: string; clauses: { from: ClauseRef; texts: { from: string } | null }[] };
const KR = krAlign as KrFile;

export interface TryExample {
  id: "moved" | "absent";
  caseId: string;
  /** The clause as the original bill writes it, for the label. */
  anchor: string;
  /** The later document, for the label. */
  documentId: string;
}

export const TRY_EXAMPLES: TryExample[] = [
  { id: "moved", caseId: KR.caseId, anchor: "제15조", documentId: "법률 제21337호" },
  { id: "absent", caseId: KR.caseId, anchor: "제34조", documentId: "법률 제21337호" },
];

/** A document's units written back as plain text, one heading per article, as a law page reads. */
export function asPlainText(units: SourceUnit[]): string {
  return units.map((u) => `${u.anchor}${u.title ? `(${u.title})` : ""} ${u.text}`).join("\n\n");
}

/**
 * The two texts of an example. `excerptOf` gives the case's checked excerpt for a clause the
 * engine found no root for (it has no aligned span to copy).
 */
export async function loadExample(id: TryExample["id"], excerptOf: (from: ClauseRef) => string | null): Promise<{ clause: string; document: string }> {
  const ex = TRY_EXAMPLES.find((x) => x.id === id)!;
  const xml = (await import("../data/sources/kr-law-21337.xml?raw")).default;
  const document = asPlainText(lawGoKrUnits(xml));
  const traced = KR.clauses.find((c) => c.from.anchor === ex.anchor);
  const clause = traced?.texts?.from ?? (traced ? excerptOf(traced.from) : null) ?? "";
  return { clause, document };
}
