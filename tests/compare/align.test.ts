import { describe, expect, it } from "vitest";
import { findRoot, schemeOf, segmentsOf, tokenize, type Unit } from "../../src/compare/align";

// Short official sentences (statute text, not news) and synthetic filler.
const KR_15 =
  "① 정부는 반도체산업의 발전을 위한 산업기반시설의 원활한 공급을 위하여 전력망·용수망·도로망의 설치·확충에 관해 필요한 사항을 전력수급기본계획 및 국가수도기본계획에 각각 반영하여야 한다.";
const KR_18 =
  "① 정부는 반도체산업의 발전을 위한 산업기반시설의 원활한 공급을 위하여 전력망ㆍ용수망ㆍ도로망의 설치ㆍ확충에 관하여 필요한 사항을 「전기사업법」 제25조에 따른 전력수급기본계획 및 「수도법」 제4조에 따른 국가수도기본계획에 각각 반영하여야 한다.";
const KR_34 =
  "① 반도체산업에 종사하는 자로서 연구개발 업무에 종사하는 자는 당사자 간 서면합의로 근로시간, 휴게와 휴일에 관하여 별도의 기준을 적용할 수 있다.";
const KR_OTHER: Unit[] = [
  { anchor: "제1조", text: "이 법은 반도체산업의 경쟁력 강화를 목적으로 한다." },
  { anchor: "제34조", text: "산업통상부장관은 반도체 특성화대학을 지정할 수 있다." },
  { anchor: "제44조", text: "제41조제1항을 위반한 자에게는 1천만원 이하의 과태료를 부과한다." },
];
const US_A = "(a) In General.--Chapter 43 of the Internal Revenue Code of 1986 is amended by striking section 4980I.";

describe("tokenize", () => {
  it("picks the scheme from Hangul syllables", () => {
    expect(schemeOf(KR_15)).toBe("ko-char");
    expect(schemeOf(US_A)).toBe("en-word");
  });

  it("drops spaces and circled numbers and maps middle dots to U+318D, keeping offsets", () => {
    const text = "① 가·나 다";
    const toks = tokenize(text);
    expect(toks.map((t) => t.t).join("")).toBe("가ㆍ나다");
    for (const t of toks) expect(text.slice(t.start, t.end).length).toBeGreaterThan(0);
    expect(text.slice(toks[1].start, toks[1].end)).toBe("·");
  });

  it("lower-cases English words and keeps their offsets", () => {
    const toks = tokenize("SEC. 2 Repeal");
    expect(toks.map((t) => t.t)).toEqual(["sec", "2", "repeal"]);
    expect(toks[2]).toEqual({ t: "repeal", start: 7, end: 13 });
  });
});

describe("findRoot", () => {
  it("finds a moved and reworded Korean clause, not the unit with the same number", () => {
    const units = [...KR_OTHER.slice(0, 1), { anchor: "제18조", text: KR_18 }, ...KR_OTHER.slice(1)];
    const r = findRoot(KR_15, units);
    expect(r.ok && r.result).toBe("root_found");
    if (!r.ok || r.result !== "root_found") return;
    expect(r.anchor).toBe("제18조");
    expect(r.index).toBe(1);
  });

  it("does not pick a unit by its number: same number, other text gives no root", () => {
    const r = findRoot(KR_34, KR_OTHER);
    expect(r).toEqual({ ok: true, result: "no_root", scheme: "ko-char" });
  });

  it("finds an English clause that moved word for word into another law", () => {
    const units: Unit[] = [
      { anchor: "SEC. 1", text: "This Act may be cited as the Coronavirus Aid, Relief, and Economic Security Act." },
      { anchor: "SEC. 503", text: `SEC. 503. REPEAL OF EXCISE TAX. ${US_A} (c) Effective Date.` },
    ];
    const r = findRoot(US_A, units);
    expect(r.ok && r.result === "root_found" && r.anchor).toBe("SEC. 503");
    if (!r.ok || r.result !== "root_found") return;
    expect(units[1].text.slice(r.spans.to[0], r.spans.to[1])).toContain("striking section 4980I");
    expect(r.segments?.every((s) => s[0] === "same")).toBe(true);
  });

  it("returns spans that cut the original, un-normalized texts", () => {
    const r = findRoot(KR_15, [{ anchor: "제18조", text: KR_18 }]);
    if (!r.ok || r.result !== "root_found") throw new Error("expected a root");
    expect(KR_15.slice(r.spans.from[0], r.spans.from[1])).toMatch(/^정부는.*한다\.$/);
    expect(KR_18.slice(r.spans.to[0], r.spans.to[1])).toMatch(/^정부는.*한다\.$/);
    const changed = r.segments?.filter((s) => s[0] === "changed") ?? [];
    expect(changed.length).toBeGreaterThan(0);
  });

  it("refuses inputs over the cell limit instead of running", () => {
    expect(findRoot(KR_15, [{ anchor: "x", text: KR_18 }], { maxCells: 100 })).toEqual({ ok: false, reason: "too_costly" });
  });

  it("gives no root for an empty source or no units", () => {
    expect(findRoot("", [{ anchor: "x", text: KR_18 }])).toMatchObject({ result: "no_root" });
    expect(findRoot(KR_15, [])).toMatchObject({ result: "no_root" });
  });

  it("holds no score: no number fields other than index and offsets", () => {
    const r = findRoot(KR_15, [{ anchor: "제18조", text: KR_18 }]);
    const numbers: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (typeof v === "number") numbers.push(path);
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
    };
    walk(r, "r");
    expect(numbers.every((p) => p === "r.index" || /^r\.spans\.(from|to)\.[01]$/.test(p))).toBe(true);
  });
});

describe("segmentsOf", () => {
  it("marks a whitespace-only difference as space, not as a change", () => {
    const s = segmentsOf("반도체산업 의 발전", "반도체산업의 발전");
    expect(s?.some((x) => x[0] === "changed")).toBe(false);
    expect(s?.some((x) => x[0] === "space")).toBe(true);
  });

  it("rebuilds both texts", () => {
    const s = segmentsOf("설치에 관해 필요한", "설치에 관하여 필요한");
    expect(s).not.toBeNull();
    expect(s!.map((x) => x[1]).join("")).toBe("설치에 관해 필요한");
    expect(s!.map((x) => (x[0] === "same" ? x[1] : x[2])).join("")).toBe("설치에 관하여 필요한");
  });
});
