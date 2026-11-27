import { describe, expect, it } from "vitest";
import { guardCandidates, recordedExtractor, runExtractor, type ExtractInput, type RawCandidate } from "../../src/ai";

// Synthetic sentences only (structure.md: no news article text in fixtures).
const input: ExtractInput = {
  inputId: "synthetic-1",
  language: "ko",
  text: "위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다. 날씨는 맑았다.",
};
const quote = "위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다.";
const fields = { billNumbers: [], lawNames: ["반도체특별법"], deadline: "12월 안", action: "처리" };

describe("guardCandidates", () => {
  it("accepts a verbatim quote and records its exact offsets", () => {
    const r = guardCandidates(input, [{ rawQuote: quote, fields }], "ai", "fake-model");
    expect(r.dropped).toEqual([]);
    expect(r.accepted).toHaveLength(1);
    const c = r.accepted[0]!;
    expect(input.text.slice(c.start, c.end)).toBe(quote);
    expect(c.origin).toBe("ai");
    expect(c.candidateId).toBe(`synthetic-1#0-${quote.length}`);
  });

  it("drops a quote that is not in the text", () => {
    const r = guardCandidates(input, [{ rawQuote: "위원장은 반도체특별법을 반드시 처리한다.", fields }], "ai", "m");
    expect(r.accepted).toEqual([]);
    expect(r.dropped[0]!.reason).toBe("quote_not_verbatim");
  });

  it("drops a field the quote does not contain (an extractor may not add facts)", () => {
    const r = guardCandidates(input, [{ rawQuote: quote, fields: { ...fields, billNumbers: ["의안 2205453"] } }], "ai", "m");
    expect(r.accepted).toEqual([]);
    expect(r.dropped[0]).toMatchObject({ reason: "field_not_in_quote", detail: "의안 2205453" });
  });

  it("drops a wrong offset even when the quote occurs elsewhere", () => {
    const r = guardCandidates(input, [{ rawQuote: quote, start: 3, fields }], "ai", "m");
    expect(r.dropped[0]!.reason).toBe("offset_mismatch");
  });

  it("drops empty, overlong and reference-free proposals", () => {
    const proposals: RawCandidate[] = [
      { rawQuote: "  ", fields },
      { rawQuote: "가".repeat(301), fields },
      { rawQuote: "날씨는 맑았다.", fields: { billNumbers: [], lawNames: [], deadline: null, action: null } },
    ];
    const r = guardCandidates(input, proposals, "ai", "m");
    expect(r.accepted).toEqual([]);
    expect(r.dropped.map((d) => d.reason)).toEqual(["quote_empty", "quote_too_long", "no_reference"]);
  });

  it("counts the same span once", () => {
    const r = guardCandidates(input, [{ rawQuote: quote, fields }, { rawQuote: quote, start: 0, fields }], "ai", "m");
    expect(r.accepted).toHaveLength(1);
  });
});

describe("recordedExtractor", () => {
  it("replays recorded proposals through the guard", async () => {
    const ex = recordedExtractor("recorded-model", "ai", {
      "synthetic-1": [
        { rawQuote: quote, fields },
        { rawQuote: "위원장은 예금자보호법도 처리하겠다고 말했다.", fields: { ...fields, lawNames: ["예금자보호법"] } },
      ],
    });
    const r = await runExtractor(ex, input);
    expect(r.accepted.map((c) => c.rawQuote)).toEqual([quote]);
    expect(r.dropped.map((d) => d.reason)).toEqual(["quote_not_verbatim"]);
  });

  it("returns nothing for an input with no recording", async () => {
    const ex = recordedExtractor("recorded-model", "ai", {});
    expect((await runExtractor(ex, { ...input, inputId: "other" })).accepted).toEqual([]);
  });
});
