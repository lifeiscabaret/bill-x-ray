import { describe, expect, it } from "vitest";
import type { Case } from "../../src/contract";
import type { AlignmentFile } from "../../scripts/align/run";
import {
  guardClaim, keptLawNames, locate, locateClaim, locateFinal, locateUnit, parseReply, PUBLISHED_NOTE, relocateRun, traceArticle, vote, voteFinal,
  type Claim, type NewsArticle, type PublishedRun, type TraceDeps,
} from "../../scripts/ai/trace-news";

// Synthetic article, units and case: no news text and no real case data. A fake model stands in
// for Bedrock, so no call leaves the machine.

const units = [
  { anchor: "제1조", title: "목적", text: "이 법은 산업 지원을 목적으로 한다." },
  { anchor: "제15조", title: "산업기반시설에 대한 지원", text: "정부는 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관해 필요한 사항을 반영하여야 한다." },
  { anchor: "제34조", title: "근로시간 등에 대한 특례", text: "연구개발 업무 종사자는 서면합의로 근로시간과 휴게에 관하여 별도의 기준을 적용할 수 있다." },
];
// The final law: 제18조 is the root of the original 제15조; 제23조 has no original article.
const finalUnits = [
  { anchor: "제1조", title: "목적", text: "이 법은 산업 지원을 목적으로 한다." },
  { anchor: "제18조", title: "산업기반시설의 설치ㆍ확충", text: "정부는 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관하여 필요한 사항을 반영하여야 한다." },
  { anchor: "제23조", title: "규제 개선의 신청 등", text: "입주 기업은 장관에게 규제 개선을 신청할 수 있다." },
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
const deps: TraceDeps = { units: (id) => (id === "final" ? finalUnits : units), alignment: () => alignment, caseFile: () => kase };
const ct = { caseId: "kr-semiconductor-special-act", originalSource: "x", finalSource: "final", lawLanguage: "ko" as const };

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

describe("locateUnit: an article whose title names the subject (D-034)", () => {
  // A long designation article and a short release article whose title adds one word: the
  // length scaling alone would pick the short one.
  const cluster = [
    { anchor: "제1조", title: "목적", text: "이 법은 단지의 조성을 목적으로 한다." },
    { anchor: "제19조", title: "단지의 지정", text: "장관은 신청을 받아 단지를 지정할 수 있다. ".repeat(12) },
    { anchor: "제21조", title: "단지 입주기관 지원", text: "국가는 단지 입주기관을 지원할 수 있다." },
    { anchor: "제23조", title: "단지의 지정 해제", text: "장관은 단지의 지정을 해제할 수 있다." },
  ];
  it("picks the title with every phrase word and the fewest words beyond it", () => {
    expect(cluster[locateUnit("단지 지정", cluster)]!.anchor).toBe("제19조");
    expect(cluster[locateUnit("단지 지정 해제", cluster)]!.anchor).toBe("제23조");
  });
  it("falls back to the weighted body search when no title holds every word", () => {
    // No title holds 신청; only the body of 제19조 holds both words.
    expect(cluster[locateUnit("신청 지정", cluster)]!.anchor).toBe("제19조");
  });
});

describe("locateFinal (D-031)", () => {
  it("finds an article that is only in the final law, with no original article behind it", () => {
    expect(locateFinal("규제 개선 신청", ct, deps)).toEqual({ anchor: "제23조", title: "규제 개선의 신청 등", from: [] });
    // The original bill holds nothing like it, so the original-bill search finds nothing to follow.
    expect(locate("규제 개선 신청", ct, deps).anchor).toBeNull();
  });
  it("names the original articles whose root the final article is", () => {
    expect(locateFinal("전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충", ct, deps)).toEqual({ anchor: "제18조", title: "산업기반시설의 설치ㆍ확충", from: ["제15조"] });
  });
  it("takes the article most phrases point at, the earlier one on a tie", () => {
    const at = (anchor: string | null) => ({ anchor, title: null, from: [] });
    expect(voteFinal([at("제23조"), at("제32조")]).anchor).toBe("제23조");
    expect(voteFinal([at(null), at("제32조"), at("제23조"), at("제23조")]).anchor).toBe("제23조");
    expect(voteFinal([at(null)]).anchor).toBeNull();
  });
});

describe("locateClaim", () => {
  it("searches the final law only for a claim that the final law holds the provision", () => {
    const included = locateClaim(["규제 개선 신청"], "included", ct, deps);
    expect(included).toMatchObject({ votes: [null], finalVotes: ["제23조"], final: { anchor: "제23조", from: [] } });
    const left = locateClaim(["연구개발 근로시간 특례"], "not_included", ct, deps);
    expect(left).toMatchObject({ votes: ["제34조"], located: { anchor: "제34조", verifiedPathId: "p-34" }, finalVotes: [], final: null });
  });
});

describe("relocateRun", () => {
  const recorded = (over: Partial<PublishedRun["articles"][number]["claims"][number]>) => ({
    quote: "규제 개선을 신청할 수 있게 했다.", quoteStart: 3, provision: "규제 개선을 신청", lawNames: [], claimByModel: "included" as const,
    statuteQueriesByModel: ["규제 개선 신청", "제23조 규제"], votes: ["제1조"], located: { anchor: "제1조", title: "목적", finalResult: "root_found" as const, finalAnchor: "제1조", verifiedPathId: null },
    finalVotes: [], final: null, ...over,
  });
  const run: PublishedRun = {
    note: "old note", runAt: "2026-12-01T18:10:10+09:00", promptVersion: "clause-v1", model: "fake", region: "r", calls: 1, tokens: { input: 1, output: 2 },
    articles: [{ ...article, ownOutlet: undefined, text: undefined, claims: [recorded({}), recorded({ claimByModel: "not_included", statuteQueriesByModel: ["연구개발 근로시간 특례"] })], dropped: [], error: null } as unknown as PublishedRun["articles"][number]],
  };
  it("writes the engine's matches anew from the recorded phrases and keeps everything the model said", () => {
    const out = relocateRun(run, deps, [ct]);
    const [a, b] = out.articles[0]!.claims;
    // "제23조 규제" cites an article number, so it is not used (usableQueries).
    expect(a).toMatchObject({ quote: "규제 개선을 신청할 수 있게 했다.", provision: "규제 개선을 신청", statuteQueriesByModel: ["규제 개선 신청", "제23조 규제"], votes: [null], finalVotes: ["제23조"], final: { anchor: "제23조", from: [] } });
    expect(a!.located.anchor).toBeNull();
    expect(b).toMatchObject({ votes: ["제34조"], located: { anchor: "제34조", verifiedPathId: "p-34" }, final: null });
    expect(out).toMatchObject({ note: PUBLISHED_NOTE, runAt: run.runAt, model: "fake", calls: 1, tokens: { input: 1, output: 2 } });
    expect(Object.keys(out)[0]).toBe("note");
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
