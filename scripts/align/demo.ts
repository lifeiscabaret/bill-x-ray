import { readFileSync } from "node:fs";
import { argValue, type Expected, readCase, runTrace, sameResult } from "./run";
import { loadSources } from "./sources";

// Reproduce the team's alignment claims offline with one command (spec sequence-alignment,
// Requirement 4). Prints no score. Exits 1 when a result differs from data/alignment/expected.json.
// Usage: npm run align:demo [-- --sources <dir>]

const edge = (s: string, n = 6) => {
  const w = s.replace(/\s+/g, " ").trim().split(" ");
  return w.length <= 2 * n ? w.join(" ") : `${w.slice(0, n).join(" ")} … ${w.slice(-n).join(" ")}`;
};

const sources = loadSources(argValue("--sources", "data/sources"));
const expected = JSON.parse(readFileSync("data/alignment/expected.json", "utf8")) as Expected;
let failed = 0;
for (const t of expected.traces) {
  const r = runTrace(t, sources, readCase(t.caseId));
  const ok = sameResult(r, t.expect);
  if (!ok) failed++;
  const where = r.searched.map((s) => `${s.documentId} ${s.versionId} (${s.units} units)`).join(", ");
  console.log(`\n${ok ? "PASS" : "FAIL"}  ${r.from.documentId} ${r.from.versionId} ${r.from.anchor}  searched ${where}`);
  if (r.result === "no_root") console.log("      no root found in these units");
  else {
    console.log(`      root: ${r.to!.documentId} ${r.to!.versionId} ${r.to!.anchor}${r.verifiedPathId ? `  (checked: ${r.verifiedPathId})` : "  (engine candidate, not checked by a person)"}`);
    console.log(`      from: ${edge(r.texts!.from)}`);
    console.log(`      to:   ${edge(r.texts!.to)}`);
    const changed = r.segments.filter((s) => s[0] === "changed").length;
    console.log(`      ${changed === 0 ? "no word changed inside the span" : `${changed} changed stretch(es) inside the span`}`);
  }
  if (!ok) console.log(`      expected ${t.expect.result}${t.expect.anchor ? ` ${t.expect.anchor}` : ""}`);
}
console.log(`\n${expected.traces.length - failed} of ${expected.traces.length} as expected`);
process.exit(failed ? 1 : 0);
