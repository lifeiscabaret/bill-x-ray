import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type AlignmentFile, argValue, type Expected, readCase, runMap, runTrace } from "./run";
import { loadSources } from "./sources";

// Write data/alignment/<caseId>.json for each sample from the pinned official texts
// (spec sequence-alignment, task 3.1). No score reaches the files (D-012).
// Usage: npm run align:build [-- --sources <dir>]

const sources = loadSources(argValue("--sources", "data/sources"));
const expected = JSON.parse(readFileSync("data/alignment/expected.json", "utf8")) as Expected;
const byCase = new Map<string, AlignmentFile>();
const file = (caseId: string, tokens: string) => {
  let f = byCase.get(caseId);
  if (!f) {
    f = {
      caseId,
      engine: { name: "smith-waterman", version: "1", tokens },
      note: "Engine candidates from local sequence alignment. A pair reads as checked only when verifiedPathId names a path that passed the two-role recheck.",
      clauses: [],
      maps: [],
    };
    byCase.set(caseId, f);
  }
  return f;
};
const tokensOf = (caseId: string) => (caseId.startsWith("kr-") ? "ko-char" : "en-word");

for (const t of expected.traces) file(t.caseId, tokensOf(t.caseId)).clauses.push(runTrace(t, sources, readCase(t.caseId)));
for (const m of expected.maps) file(m.caseId, tokensOf(m.caseId)).maps.push(runMap(m, sources, readCase(m.caseId)));

for (const [caseId, f] of byCase) {
  writeFileSync(join("data", "alignment", `${caseId}.json`), JSON.stringify(f, null, 1) + "\n");
  console.log(`data/alignment/${caseId}.json: ${f.clauses.length} clause(s), ${f.maps.length} map(s)`);
}
