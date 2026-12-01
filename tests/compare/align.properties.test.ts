import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findRoot, tokenize, type Unit } from "../../src/compare/align";

// Properties 1 to 6 of the sequence-alignment design (§8).
const RUNS = { numRuns: 150 };
const koPiece = fc.constantFrom("반도체", "산업", "전력망", "용수망", "ㆍ", "·", " ", "  ", "의", "을", "한다.", "제18조", "①", "「법」", ",");
const enPiece = fc.constantFrom("tax", "repeal", "Section", "4980I", "coverage", "the", "of", " ", "  ", ".", ",", "--", "(a)");
const ko = fc.array(koPiece, { minLength: 4, maxLength: 30 }).map((a) => a.join(""));
const en = fc.array(enPiece, { minLength: 4, maxLength: 30 }).map((a) => a.join(""));
const text = fc.oneof(ko, en);
const filler = fc.array(fc.constantFrom("zz", "qq", "xx", "궤", "뷁", " "), { minLength: 1, maxLength: 12 }).map((a) => a.join(""));

const hasTokens = (s: string) => tokenize(s).length > 0;

describe("Property 1: a text aligned with itself is matched whole", () => {
  it("root found, span from first to last token", () => {
    fc.assert(
      fc.property(text, (s) => {
        fc.pre(hasTokens(s));
        const toks = tokenize(s);
        const r = findRoot(s, [{ anchor: "self", text: s }]);
        expect(r.ok && r.result).toBe("root_found");
        if (!r.ok || r.result !== "root_found") return;
        expect(r.spans.from).toEqual([toks[0].start, toks[toks.length - 1].end]);
        expect(r.spans.to).toEqual(r.spans.from);
      }),
      RUNS,
    );
  });
});

describe("Property 2: spans cut the original texts on token boundaries", () => {
  it("each span starts at a token start and ends at a token end", () => {
    fc.assert(
      fc.property(text, text, (a, b) => {
        const r = findRoot(a, [{ anchor: "b", text: b }]);
        if (!r.ok || r.result !== "root_found") return;
        const ta = tokenize(a, r.scheme), tb = tokenize(b, r.scheme);
        expect(ta.some((t) => t.start === r.spans.from[0])).toBe(true);
        expect(ta.some((t) => t.end === r.spans.from[1])).toBe(true);
        expect(tb.some((t) => t.start === r.spans.to[0])).toBe(true);
        expect(tb.some((t) => t.end === r.spans.to[1])).toBe(true);
      }),
      RUNS,
    );
  });
});

describe("Property 3: unrelated units around the root do not move it", () => {
  it("the root keeps its anchor when filler units are added before and after", () => {
    fc.assert(
      fc.property(text, fc.array(filler, { maxLength: 4 }), fc.array(filler, { maxLength: 4 }), (s, before, after) => {
        fc.pre(hasTokens(s));
        const units: Unit[] = [
          ...before.map((t, i) => ({ anchor: `b${i}`, text: t })),
          { anchor: "root", text: s },
          ...after.map((t, i) => ({ anchor: `a${i}`, text: t })),
        ];
        const r = findRoot(s, units);
        expect(r.ok && r.result === "root_found" && r.anchor).toBe("root");
      }),
      RUNS,
    );
  });
});

describe("Property 4: segments rebuild both span texts", () => {
  it("source side and target side join back to the spans", () => {
    fc.assert(
      fc.property(text, text, (a, b) => {
        const r = findRoot(a, [{ anchor: "b", text: b }]);
        if (!r.ok || r.result !== "root_found" || !r.segments) return;
        expect(r.segments.map((x) => x[1]).join("")).toBe(a.slice(r.spans.from[0], r.spans.from[1]));
        expect(r.segments.map((x) => (x[0] === "same" ? x[1] : x[2])).join("")).toBe(b.slice(r.spans.to[0], r.spans.to[1]));
      }),
      RUNS,
    );
  });
});

describe("Property 5: same input, same output", () => {
  it("two runs agree", () => {
    fc.assert(
      fc.property(text, fc.array(text, { maxLength: 4 }), (s, us) => {
        const units = us.map((t, i) => ({ anchor: `u${i}`, text: t }));
        expect(findRoot(s, units)).toEqual(findRoot(s, units));
      }),
      RUNS,
    );
  });
});

describe("Property 6: no score leaves the engine", () => {
  it("only index and span offsets are numbers", () => {
    fc.assert(
      fc.property(text, fc.array(text, { maxLength: 3 }), (s, us) => {
        const r = findRoot(s, us.map((t, i) => ({ anchor: `u${i}`, text: t })));
        const bad: string[] = [];
        const walk = (v: unknown, p: string) => {
          if (typeof v === "number" && p !== "r.index" && !/^r\.spans\.(from|to)\.[01]$/.test(p)) bad.push(p);
          else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${p}.${k}`);
        };
        walk(r, "r");
        expect(bad).toEqual([]);
      }),
      RUNS,
    );
  });
});
