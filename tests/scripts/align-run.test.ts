import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadSources, sha256 } from "../../scripts/align/sources";
import type { Case } from "../../src/contract";
import { type Expected, runTrace, sameResult, verifiedPath } from "../../scripts/align/run";
import type { LoadedSource } from "../../scripts/align/sources";

// The trace runner on synthetic units, and the link to a checked path (Requirement 3.2).

const src = (id: string, documentId: string, versionId: string, units: [string, string][]): [string, LoadedSource] => [
  id,
  {
    entry: { id, documentId, versionId, format: "law-go-kr-xml", raw: `${id}.xml`, url: "https://example.invalid/", fetchedAt: "2026-12-01", sha256: "0" },
    units: units.map(([anchor, text]) => ({ anchor, title: "", text })),
  },
];
const sources = new Map([
  src("bill", "2205453", "original", [["제15조", "정부는 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관해 필요한 사항을 반영하여야 한다."], ["제34조", "연구개발 인력은 서면합의로 근로시간 기준을 달리 정할 수 있다."]]),
  src("law", "법률 제21337호", "promulgated", [["제15조", "국가는 입주 기업을 지원할 수 있다."], ["제18조", "정부는 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관하여 필요한 사항을 반영하여야 한다."]]),
]);

const evidence = (evidenceId: string, documentId: string, versionId: string, anchor: string, state = "matched_official") => ({
  evidenceId, documentId, versionId, anchor, excerpt: "…",
  check: { state, url: null, checkedBy: "A", checkedAt: "2026-11-30", confirmedBy: "B", confirmedAt: "2026-12-01", confirmedUrl: null },
});
const kase = (state = "matched_official", review = "confirmed") =>
  ({
    evidence: [evidence("e15", "2205453", "original", "제15조(반도체산업 산업기반시설에 대한 지원) ①", state), evidence("e18", "법률 제21337호", "promulgated", "제18조 ①")],
    paths: [{ pathId: "kr-15-18", kind: "carried", reviewState: review, from: { type: "clause", evidenceId: "e15" }, to: { type: "clause", evidenceId: "e18" }, evidenceRefs: [] }],
  }) as unknown as Case;

const trace = (anchor: string): Expected["traces"][number] => ({ caseId: "kr", from: { source: "bill", anchor }, search: ["law"], expect: { result: "no_root" } });

describe("runTrace", () => {
  it("finds the moved clause and links the checked path between the same anchors", () => {
    const r = runTrace(trace("제15조"), sources, kase());
    expect(r.result).toBe("root_found");
    expect(r.to).toEqual({ documentId: "법률 제21337호", versionId: "promulgated", anchor: "제18조" });
    expect(r.verifiedPathId).toBe("kr-15-18");
    expect(sameResult(r, { result: "root_found", anchor: "제18조" })).toBe(true);
  });

  it("leaves the pair unchecked when the evidence did not pass or the path is not confirmed", () => {
    expect(runTrace(trace("제15조"), sources, kase("partial")).verifiedPathId).toBeNull();
    expect(runTrace(trace("제15조"), sources, kase("matched_official", "unverified")).verifiedPathId).toBeNull();
    expect(runTrace(trace("제15조"), sources, null).verifiedPathId).toBeNull();
  });

  it("reports no root and no link for a clause with no root", () => {
    const r = runTrace(trace("제34조"), sources, kase());
    expect(r).toMatchObject({ result: "no_root", to: null, verifiedPathId: null, segments: [] });
  });

  it("fails loudly on an unknown source or anchor", () => {
    expect(() => runTrace(trace("제99조"), sources, null)).toThrow(/no unit 제99조/);
    expect(() => runTrace({ ...trace("제15조"), search: ["nope"] }, sources, null)).toThrow(/not in the manifest/);
  });
});

describe("verifiedPath across a division prefix", () => {
  it("links a unit anchor Div. N SEC. 503 to evidence written SEC. 503. TITLE.", () => {
    const c = kase();
    Object.assign(c.evidence[1]!, { documentId: "P.L. 116-94", versionId: "enacted", anchor: "SEC. 503. REPEAL OF EXCISE TAX." });
    const from = { documentId: "2205453", versionId: "original", anchor: "제15조" };
    expect(verifiedPath(c, from, { documentId: "P.L. 116-94", versionId: "enacted", anchor: "Div. N SEC. 503" })).toBe("kr-15-18");
    expect(verifiedPath(c, from, { documentId: "P.L. 116-94", versionId: "enacted", anchor: "Div. N SEC. 50" })).toBeNull();
  });
});

describe("verifiedPath", () => {
  it("does not match 제1조 against 제15조 or 제18조의2 against 제18조", () => {
    const c = kase();
    expect(verifiedPath(c, { documentId: "2205453", versionId: "original", anchor: "제1조" }, { documentId: "법률 제21337호", versionId: "promulgated", anchor: "제18조" })).toBeNull();
    (c.evidence[1] as { anchor: string }).anchor = "제18조의2 ①";
    expect(verifiedPath(c, { documentId: "2205453", versionId: "original", anchor: "제15조" }, { documentId: "법률 제21337호", versionId: "promulgated", anchor: "제18조" })).toBeNull();
  });
});

describe("loadSources", () => {
  it("reads a pinned file and fails when one byte changes", () => {
    const dir = mkdtempSync(join(tmpdir(), "align-src-"));
    const xml = "<법령><조문단위><조문번호>1</조문번호><조문여부>조문</조문여부><조문내용>제1조(목적) 목적이다.</조문내용></조문단위></법령>";
    writeFileSync(join(dir, "law.xml"), xml);
    const entry = { id: "law", documentId: "x", versionId: "y", format: "law-go-kr-xml", raw: "law.xml", url: "https://example.invalid/", fetchedAt: "2026-12-01", sha256: sha256(xml) };
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ note: "", sources: [entry] }));
    expect(loadSources(dir).get("law")?.units.map((u) => u.anchor)).toEqual(["제1조"]);
    writeFileSync(join(dir, "law.xml"), xml.replace("목적이다", "목적이야"));
    expect(() => loadSources(dir)).toThrow(/does not match the manifest/);
  });
});

describe("expected.json", () => {
  it("lists the four claims of Requirement 4.3", () => {
    const e = JSON.parse(readFileSync("data/alignment/expected.json", "utf8")) as Expected;
    expect(e.traces.map((t) => `${t.from.anchor}>${t.search[0]}:${t.expect.result}:${t.expect.anchor ?? ""}`)).toEqual([
      "제15조>kr-law-21337:root_found:제18조",
      "제34조>kr-law-21337:no_root:",
      "SEC. 2>us-hr748-enr:no_root:",
      "SEC. 2>us-plaw-116-94:root_found:Div. N SEC. 503",
    ]);
  });
});
