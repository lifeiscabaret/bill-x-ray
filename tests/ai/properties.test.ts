import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { extractByRules, guardCandidates, type ExtractInput, type RawCandidate } from "../../src/ai";

const RUNS = { numRuns: 200 };

// Text built from fragments that the rules react to, plus arbitrary filler.
const fragment = fc.oneof(
  fc.constantFrom(
    "반도체특별법", "예금자보호법", "의안 2205453", "법률 제21337호", "H.R. 748", "P.L. 116-94",
    "CARES Act", "12월 안에", "연내", "by the end of the year", "처리하겠다", "통과", "pass",
    ". ", "\n", " ", "「특별법」",
  ),
  fc.string({ maxLength: 12 }),
);
const text = fc.array(fragment, { maxLength: 30 }).map((parts) => parts.join(""));
const input = text.map((t): ExtractInput => ({ inputId: "p", language: "ko", text: t }));

const proposal = (t: string) =>
  fc.record({
    rawQuote: fc.oneof(
      fc.tuple(fc.nat(t.length), fc.nat(t.length)).map(([a, b]) => t.slice(Math.min(a, b), Math.max(a, b))),
      fc.string({ maxLength: 20 }),
    ),
    start: fc.option(fc.nat(Math.max(t.length, 1)), { nil: undefined }),
    fields: fc.record({
      billNumbers: fc.array(fc.string({ maxLength: 8 }), { maxLength: 2 }),
      lawNames: fc.array(fc.string({ maxLength: 8 }), { maxLength: 2 }),
      deadline: fc.option(fc.string({ maxLength: 6 }), { nil: null }),
      action: fc.option(fc.string({ maxLength: 6 }), { nil: null }),
    }),
  }) as fc.Arbitrary<RawCandidate>;

const withProposals = input.chain((i) => fc.tuple(fc.constant(i), fc.array(proposal(i.text), { maxLength: 6 })));

describe("AI guard properties", () => {
  it("every accepted candidate is a verbatim span of the input and every field is in its quote", () => {
    fc.assert(
      fc.property(withProposals, ([i, ps]) => {
        for (const c of guardCandidates(i, ps, "ai", "m").accepted) {
          expect(i.text.slice(c.start, c.end)).toBe(c.rawQuote);
          for (const v of [...c.fields.billNumbers, ...c.fields.lawNames, c.fields.deadline, c.fields.action]) {
            if (v !== null) expect(c.rawQuote.includes(v)).toBe(true);
          }
          expect(c.fields.billNumbers.length + c.fields.lawNames.length).toBeGreaterThan(0);
        }
      }),
      RUNS,
    );
  });

  it("each proposal is either accepted or dropped with a reason, never both", () => {
    fc.assert(
      fc.property(withProposals, ([i, ps]) => {
        const r = guardCandidates(i, ps, "ai", "m");
        const distinctAccepted = new Set(r.accepted.map((c) => c.candidateId)).size;
        expect(distinctAccepted).toBe(r.accepted.length);
        expect(r.accepted.length + r.dropped.length).toBeLessThanOrEqual(ps.length);
      }),
      RUNS,
    );
  });

  it("is deterministic", () => {
    fc.assert(
      fc.property(withProposals, ([i, ps]) => {
        expect(guardCandidates(i, ps, "ai", "m")).toEqual(guardCandidates(i, ps, "ai", "m"));
      }),
      RUNS,
    );
  });

  it("the rule extractor's output always passes the guard, deterministically", () => {
    fc.assert(
      fc.property(input, (i) => {
        const a = extractByRules(i);
        expect(extractByRules(i)).toEqual(a);
        const r = guardCandidates(i, a, "rule", "rule-v1");
        expect(r.dropped).toEqual([]);
      }),
      RUNS,
    );
  });

  it("removing the quoted sentence from the text removes the candidate", () => {
    fc.assert(
      fc.property(input, (i) => {
        for (const c of extractByRules(i)) {
          const without = i.text.split(c.rawQuote).join("");
          const r = guardCandidates({ ...i, text: without }, [{ ...c, start: undefined }], "rule", "rule-v1");
          expect(r.accepted).toEqual([]);
        }
      }),
      RUNS,
    );
  });
});
