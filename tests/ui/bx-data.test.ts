import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../../src/i18n/t";
import { bxData } from "../../src/ui/explore/bxData";
import { ALIGNMENTS, mainGenome, modelFor, mutationOf } from "../../src/ui/explore/data";
import { TRANSLATIONS } from "../../src/ui/explore/translations";
import { bundledModules, loadSamples } from "../../src/ui/samples";

// The redesign's data fields, built from data/ (src/ui/explore/bxData.ts). The figures below are
// the ones the redesign was drawn from and the demo script says; a change in data/ fails here.

afterEach(() => setLanguage("en"));

const KR = "kr-semiconductor-special-act";
const samples = loadSamples(bundledModules, "2026-12-03");
const modelOf = (caseId: string) => modelFor(samples, caseId);
const D = bxData(modelOf)!;
const no = (anchor: string) => Number(/^제(\d+)조$/.exec(anchor)?.[1]);

describe("bxData", () => {
  it("states the figures the redesign and the demo script use", () => {
    expect(D.BILL).toEqual({ origNo: "2205453", finalNo: "21337", origCount: 41, finalCount: 44 });
    expect(D.COUNTS).toEqual({ original: 41, final: 44, rootFound: 37, moved: 32, same: 5, notFound: 4, onlyFinal: 7, confirmed: 5 });
    expect(D.ARTICLES.filter((a) => a.confirmed).map((a) => a.n)).toEqual([11, 15, 19, 27, 34]);
    expect(D.ARTICLES.filter((a) => a.result === "same").map((a) => a.n)).toEqual([1, 2, 3, 4, 17]);
    expect(D.ARTICLES.filter((a) => a.result === "notfound").map((a) => a.n)).toEqual([16, 18, 30, 34]);
    expect(D.ONLY_FINAL.map((o) => o.n)).toEqual([8, 19, 23, 27, 28, 36, 40]);
    for (const [n, result, to] of [[15, "moved", 18], [27, "moved", 31], [19, "moved", 11], [11, "moved", 35], [2, "same", 2], [30, "notfound", null], [34, "notfound", null]] as const)
      expect(D.byNum(n)).toMatchObject({ result, to });
    expect(D.ART15_ALIGN.map((r) => r.kind)).toEqual(["same", "sub", "same", "sub", "same", "sub", "same", "space", "same", "sub", "same", "space"]);
  });

  it("agrees, article by article, with the data layer the current screens read", () => {
    const g = mainGenome(modelOf)!;
    expect(D.ARTICLES).toHaveLength(g.fromBands.length);
    g.fromBands.forEach((b, i) => {
      const a = D.ARTICLES[i]!;
      expect(a.n).toBe(i + 1);
      expect(no(b.anchor)).toBe(a.n);
      expect([a.ko, a.len, a.confirmed]).toEqual([b.title, b.chars, b.checked]);
      expect(a.result).toBe(b.fate === "none" ? "notfound" : b.fate === "kept" ? "same" : "moved");
      expect(a.to).toBe(b.fate === "none" ? null : no(b.to!));
    });
    g.toBands.forEach((b, i) => {
      expect(no(b.anchor)).toBe(i + 1);
      expect(b.from.length).toBeLessThanOrEqual(1);
      expect(D.finalSource(i + 1)?.n ?? null).toBe(b.from[0] ? no(b.from[0]) : null);
      expect(D.onlyFinal(i + 1) !== null).toBe(b.fate === "new");
    });
    const c = g.counts;
    expect(D.COUNTS).toEqual({ original: c.total, final: c.toTotal, rootFound: c.found, moved: c.moved, same: c.kept, notFound: c.none, onlyFinal: c.added, confirmed: c.checked });
  });

  it("keeps every character of the aligned Art. 15 texts, in order, with no row the engine did not find", () => {
    const c = ALIGNMENTS.find((f) => f.caseId === KR)!.clauses.find((x) => x.from.anchor === "제15조")!;
    expect(D.ART15_ALIGN.map((r) => r.a).join("")).toBe(c.texts!.from);
    expect(D.ART15_ALIGN.map((r) => (r.kind === "same" ? r.a : r.b)).join("")).toBe(c.texts!.to);
    expect(D.ART15_ALIGN[0]!.a.startsWith("①")).toBe(false);
    // "Substituted" is true of every sub row; the two spacing rows are not substitutions.
    for (const s of c.segments) if (s[0] === "changed") expect(mutationOf(s)).toBe("substitution");
    for (const r of D.ART15_ALIGN) if (r.kind === "space") expect(r.a.replace(/\s/g, "")).toBe(r.b.replace(/\s/g, ""));
  });

  it("offers Confirmed and its records only where two roles checked, and none without the case", () => {
    expect(D.ART15_CHECKS.map((c) => c.documentId)).toEqual(["2205453", "법률 제21337호"]);
    for (const c of D.ART15_CHECKS) {
      expect(c.url).toMatch(/^https:\/\//);
      expect([c.a?.role, c.b?.role]).toEqual(["A", "B"]);
      for (const r of [c.a, c.b]) expect(r?.at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(D.ART34_CHECK).toMatchObject({ documentId: "법률 제21337호", scope: "whole_text", terms: ["근로시간"], termsEn: ["working hours"] });
    expect(D.ART34_CHECK!.url).toMatch(/^https:\/\//);
    expect([D.ART34_CHECK!.a?.role, D.ART34_CHECK!.b?.role]).toEqual(["A", "B"]);

    const none = bxData(() => null)!;
    expect(none.COUNTS.confirmed).toBe(0);
    expect(none.ARTICLES.some((a) => a.confirmed)).toBe(false);
    expect([none.ART15_CHECKS, none.ART34_CHECK, none.ART15_KO_P1, none.ART34_KO_FIRST]).toEqual([[], null, null, null]);
  });

  it("gives every title and wording edit its English, and quotes the checked excerpts word for word", () => {
    for (const a of D.ARTICLES) expect(a.en, a.ko).toBe(TRANSLATIONS.titles[a.ko]);
    for (const a of D.ARTICLES) expect(a.en, a.ko).toBeTruthy();
    for (const o of D.ONLY_FINAL) expect(o.en, o.ko).toBeTruthy();
    expect(Object.keys(D.FINAL_EN).map(Number)).toEqual(Array.from({ length: 44 }, (_, i) => i + 1));
    for (const r of D.ART15_ALIGN) if (r.kind === "sub") expect(r.en, r.a).toMatch(/\S → \S/);

    const ev = (id: string) => modelOf(KR)!.case.evidence.find((e) => e.evidenceId === id)!.excerpt;
    expect(D.ART15_KO_P1).toBe(ev("kr-semi-e15"));
    expect(D.ART34_KO_FIRST).toBe(ev("kr-semi-e34"));
    expect(D.ART15_EN_P1).toBe(TRANSLATIONS.texts[ev("kr-semi-e15")]);
    expect(D.ART15_EN_P1).toBeTruthy();
  });

  it("does not depend on the screen language: the renderer decides when English shows", () => {
    setLanguage("ko");
    expect(bxData(modelOf)!.ARTICLES.map((a) => a.en)).toEqual(D.ARTICLES.map((a) => a.en));
  });
});
