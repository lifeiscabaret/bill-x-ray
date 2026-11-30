import { describe, expect, it } from "vitest";
import { extractByRules, extractFields, runExtractor, ruleExtractor, sentenceSpans } from "../../src/ai";

// Synthetic sentences only (structure.md: no news article text in fixtures).

describe("extractFields", () => {
  it("finds a Korean law name, a deadline and an action word as written", () => {
    expect(extractFields("위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다.")).toEqual({
      billNumbers: [],
      lawNames: ["반도체특별법"],
      deadline: "12월 안",
      action: "처리",
    });
  });

  it("finds Korean bill and act numbers", () => {
    const f = extractFields("의안 2205453은 대안에 반영됐고 법률 제21337호로 공포됐다.");
    expect(f.billNumbers).toEqual(["의안 2205453", "법률 제21337호"]);
  });

  it("keeps a bracketed full title instead of the short name inside it", () => {
    const f = extractFields("「반도체산업 경쟁력 강화 및 지원에 관한 특별법」을 연내 통과시키겠다.");
    expect(f.lawNames).toEqual(["「반도체산업 경쟁력 강화 및 지원에 관한 특별법」"]);
    expect(f.deadline).toBe("연내");
    expect(f.action).toBe("통과");
  });

  it("finds English bill numbers, an act name and a deadline", () => {
    const f = extractFields("The sponsor said H.R. 748 would pass by the end of the year as the CARES Act.");
    expect(f.billNumbers).toEqual(["H.R. 748"]);
    expect(f.lawNames.some((n) => n.endsWith("CARES Act"))).toBe(true);
    expect(f.deadline).toBe("by the end of the year");
    expect(f.action).toBe("pass");
  });

  it("finds a public law number", () => {
    expect(extractFields("The tax was repealed in P.L. 116-94.").billNumbers).toEqual(["P.L. 116-94"]);
  });
});

describe("extractByRules", () => {
  const text = "날씨는 맑았다. 위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다.\n예금자보호법 이야기도 나왔다.";

  it("quotes only sentences that name a bill or law and carry a deadline or action", () => {
    const out = extractByRules({ inputId: "s", language: "ko", text });
    expect(out.map((c) => c.rawQuote)).toEqual(["위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다."]);
  });

  it("gives offsets that point at the quote", () => {
    for (const c of extractByRules({ inputId: "s", language: "ko", text })) {
      expect(text.slice(c.start!, c.start! + c.rawQuote.length)).toBe(c.rawQuote);
    }
  });

  it("passes its own output through the guard with nothing dropped", async () => {
    const r = await runExtractor(ruleExtractor, { inputId: "s", language: "ko", text });
    expect(r.dropped).toEqual([]);
    expect(r.accepted[0]!.origin).toBe("rule");
    expect(r.accepted[0]!.extractor).toBe("rule-v1");
  });
});

describe("sentenceSpans", () => {
  it("does not end a sentence at the period of a bill or law abbreviation", () => {
    const text = "The sponsor said H.R. 748 would pass. Sec. 503 of P.L. 116-94 repealed it. Next.";
    const parts = sentenceSpans(text).map(({ start, end }) => text.slice(start, end));
    expect(parts).toEqual(["The sponsor said H.R. 748 would pass.", "Sec. 503 of P.L. 116-94 repealed it.", "Next."]);
  });

  it("quotes a whole English sentence that holds a bill number", () => {
    const out = extractByRules({ inputId: "e", language: "en", text: "Today the sponsor said H.R. 748 would pass by the end of the year." });
    expect(out.map((c) => c.rawQuote)).toEqual(["Today the sponsor said H.R. 748 would pass by the end of the year."]);
    expect(out[0]!.fields.billNumbers).toEqual(["H.R. 748"]);
  });

  it("trims whitespace and keeps offsets into the original text", () => {
    const text = "  첫 문장이다.   둘째 문장이다!\n\n셋째";
    const parts = sentenceSpans(text).map(({ start, end }) => text.slice(start, end));
    expect(parts).toEqual(["첫 문장이다.", "둘째 문장이다!", "셋째"]);
  });
});
