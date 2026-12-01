import { describe, expect, it } from "vitest";
import type { Case } from "../../src/contract";
import type { AlignmentFile } from "../../scripts/align/run";
import { guardClaim, keptLawNames, locate, parseReply, traceArticle, vote, type Claim, type NewsArticle, type TraceDeps } from "../../scripts/ai/trace-news";

// Synthetic article, units and case: no news text and no real case data. A fake model stands in
// for Bedrock, so no call leaves the machine.

const units = [
  { anchor: "제1조", title: "목적", text: "이 법은 산업 지원을 목적으로 한다." },
  { anchor: "제15조", title: "산업기반시설에 대한 지원", text: "정부는 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관해 필요한 사항을 반영하여야 한다." },
  { anchor: "제34조", title: "근로시간 등에 대한 특례", text: "연구개발 업무 종사자는 서면합의로 근로시간과 휴게에 관하여 별도의 기준을 적용할 수 있다." },
];
const alignment = {
  caseId: "kr", engine: { name: "smith-waterman", version: "1", tokens: "ko-char" }, note: "", clauses: [],
  maps: [{
    from: { documentId: "B", versionId: "original" }, searched: { documentId: "L", versionId: "promulgated", units: 44 },
    rows: [
      { anchor: "제1조", title: "목적", result: "root_found", to: "제1조", toTitle: "목적" },
      { anchor: "제15조", title: "", result: "root_found", to: "제18조", toTitle: "" },
      { anchor: "제34조", title: "", result: "no_root", to: null, toTitle: null },
    ],
  }],
} as unknown as AlignmentFile;
const ev = (evidenceId: string, documentId: string, versionId: string, anchor: string) => ({
  evidenceId, documentId, versionId, anchor, excerpt: "…",
  check: { state: "matched_official", url: null, checkedBy: "A", checkedAt: "2026-12-01", confirmedBy: "B", confirmedAt: "2026-12-01", confirmedUrl: null },
});
const kase = {
  evidence: [ev("e15", "B", "original", "제15조(지원)"), ev("e18", "L", "promulgated", "제18조(설치ㆍ확충)"), ev("e34", "B", "original", "제34조(특례)")],
  paths: [
    { pathId: "p-15-18", kind: "carried", reviewState: "confirmed", from: { type: "clause", evidenceId: "e15" }, to: { type: "clause", evidenceId: "e18" }, evidenceRefs: [] },
    { pathId: "p-34", kind: "not_included", reviewState: "confirmed", from: { type: "clause", evidenceId: "e34" }, to: { type: "version", documentId: "L", versionId: "promulgated" }, evidenceRefs: [] },
  ],
} as unknown as Case;
const deps: TraceDeps = { units: () => units, alignment: () => alignment, caseFile: () => kase };
const ct = { caseId: "kr-semiconductor-special-act", originalSource: "x", lawLanguage: "ko" as const };

const text = "가상의 특별법이 통과됐다. 근무시간 예외 조항은 빠졌다. 전력망과 용수망 지원은 들어갔다.";
const article: NewsArticle = {
  inputId: "a1", caseId: "kr-semiconductor-special-act", language: "ko", ownOutlet: true, publisher: "서울경제",
  title: "가상 기사", url: "https://www.sedaily.com/article/0", date: "2026-01-29", text,
};
const claim = (over: Partial<Claim>): Claim => ({ rawQuote: "근무시간 예외 조항은 빠졌다.", lawNames: [], provision: "근무시간 예외 조항", claim: "not_included", statuteQueries: ["연구개발 근로시간 특례"], ...over });

describe("parseReply", () => {
  it("reads a JSON array inside other text and counts bad items", () => {
    const r = parseReply(`Here: [${JSON.stringify(claim({}))}, {"rawQuote": 3}]`);
    expect(r.claims).toHaveLength(1);
    expect(r.error).toBe("invalid_items:1");
    expect(parseReply("no array").error).toBe("no_json_array");
  });
});

describe("guardClaim", () => {
  it("keeps a claim whose quote, provision and law names are in the article", () => {
    expect(guardClaim(text, claim({}))).toBeNull();
  });
  it.each([
    ["quote_not_verbatim", { rawQuote: "근무시간 예외 조항은 제외됐다." }],
    ["provision_not_in_quote", { provision: "주 52시간" }],
    ["query_empty", { statuteQueries: [" "] }],
    ["query_empty", { statuteQueries: ["제34조 근로시간", "Sec. 2 tax"] }],
  ] as [string, Partial<Claim>][])("drops %s", (reason, over) => {
    expect(guardClaim(text, claim(over))).toBe(reason);
  });

  it("keeps the claim but removes law names that are not in the quote", () => {
    const c = claim({ lawNames: ["반도체특별법"] });
    expect(guardClaim(text, c)).toBeNull();
    expect(keptLawNames(c)).toEqual([]);
  });
});

describe("vote", () => {
  const at = (anchor: string | null) => ({ anchor, title: null, finalResult: null, finalAnchor: null, verifiedPathId: anchor ? `p-${anchor}` : null });
  it("takes the article most phrases point at, the earlier one on a tie, and none when none", () => {
    expect(vote([at("제5조"), at("제15조"), at("제15조")]).anchor).toBe("제15조");
    expect(vote([at(null), at("제5조"), at("제15조")]).anchor).toBe("제5조");
    expect(vote([at(null)]).anchor).toBeNull();
  });
});

describe("locate", () => {
  it("finds the article by the statute phrase and reads its checked absence", () => {
    expect(locate("연구개발 근로시간 특례", ct, deps)).toEqual({ anchor: "제34조", title: "근로시간 등에 대한 특례", finalResult: "no_root", finalAnchor: null, verifiedPathId: "p-34" });
  });
  it("finds a carried article and its checked path", () => {
    expect(locate("전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충", ct, deps)).toMatchObject({ anchor: "제15조", finalResult: "root_found", finalAnchor: "제18조", verifiedPathId: "p-15-18" });
  });
  it("finds nothing for a phrase the bill does not hold", () => {
    expect(locate("수소 충전소 보조금", ct, deps).anchor).toBeNull();
  });
});

describe("traceArticle", () => {
  it("runs the model once, guards its claims and locates the kept ones", async () => {
    let calls = 0;
    const client = { modelId: "fake", complete: async () => { calls++; return JSON.stringify([claim({}), claim({ rawQuote: "없는 문장." })]); } };
    const r = await traceArticle(article, client, deps);
    expect(calls).toBe(1);
    expect(r.claims).toHaveLength(1);
    expect(r.claims[0]).toMatchObject({ quote: "근무시간 예외 조항은 빠졌다.", claimByModel: "not_included", located: { anchor: "제34조", verifiedPathId: "p-34" } });
    expect(r.dropped).toEqual([{ reason: "quote_not_verbatim", provision: "근무시간 예외 조항" }]);
  });
  it("records a failed call without throwing", async () => {
    const client = { modelId: "fake", complete: async () => { throw new TypeError("boom"); } };
    expect((await traceArticle(article, client, deps)).error).toBe("model_call_failed:TypeError");
  });
});
