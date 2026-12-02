import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findRoot } from "../../src/compare/align";
import { BROWSER_CELLS } from "../../src/compare/align.worker";
import { clauseBody, lawGoKrUnits, pastedUnits } from "../../src/compare/units";
import { asPlainText, loadExample } from "../../src/tryExamples";
import kr from "../../data/alignment/kr-semiconductor-special-act.json";

// Pasted plain text for "Try your own text" (spec sequence-alignment, task 6). Synthetic text
// for the splitter rules; the official source for the round trip and the examples.

describe("pastedUnits", () => {
  it("splits Korean articles by heading, keeps number and title out of the text, and stops at 부칙", () => {
    const text = [
      "제1장 총칙",
      "제1조(목적) 이 법은 목적을 정한다.",
      "제2조(정의) 이 법에서 쓰는 말은 다음과 같다.",
      "제2조제1호에 따른 말은 앞의 조에 속한다.",
      "제2조의2(특례) 특례를 둔다.",
      "제3조 제목 없이 시작하는 조문.",
      "부칙",
      "제1조(시행일) 이 법은 공포한 날부터 시행한다.",
    ].join("\n");
    const { shape, units } = pastedUnits(text);
    expect(shape).toBe("ko-article");
    expect(units.map((u) => u.anchor)).toEqual(["제1조", "제2조", "제2조의2", "제3조"]);
    expect(units[1]).toEqual({ anchor: "제2조", title: "정의", text: "이 법에서 쓰는 말은 다음과 같다.\n제2조제1호에 따른 말은 앞의 조에 속한다." });
    expect(units[3]!.title).toBe("");
    for (const u of units) expect(u.text).not.toMatch(/^제\d+조/);
  });

  it("splits U.S. sections, with an upper-case rest of the line as the title", () => {
    const { shape, units } = pastedUnits("SEC. 1. SHORT TITLE.\nThis Act may be cited as the Example Act.\nSEC. 2. REPEAL.\n(a) In General.--Section 9 is repealed.\nSec. 3. Amounts are made available.");
    expect(shape).toBe("us-section");
    expect(units.map((u) => [u.anchor, u.title])).toEqual([["SEC. 1", "SHORT TITLE"], ["SEC. 2", "REPEAL"], ["Sec. 3", ""]]);
    expect(units[2]!.text).toBe("Amounts are made available.");
  });

  it("falls back to one unit per paragraph when there are no headings", () => {
    const { shape, units } = pastedUnits("First paragraph\nstill first.\n\n\nSecond one.\n \nThird.");
    expect(shape).toBe("paragraph");
    expect(units.map((u) => u.anchor)).toEqual(["¶1", "¶2", "¶3"]);
    expect(units[0]!.text).toBe("First paragraph\nstill first.");
  });

  it("reads a clause without the heading at its start", () => {
    expect(clauseBody("제15조(산업기반시설) ① 정부는 지원한다.")).toBe("① 정부는 지원한다.");
    expect(clauseBody("제2조의2 특례를 둔다.")).toBe("특례를 둔다.");
    expect(clauseBody("SEC. 2. REPEAL OF EXCISE TAX.\n(a) In General.--Section 9 is repealed.")).toBe("(a) In General.--Section 9 is repealed.");
    expect(clauseBody("  plain words  ")).toBe("plain words");
  });
});

describe("examples on the real sources", () => {
  const xml = readFileSync("data/sources/kr-law-21337.xml", "utf8");
  const official = lawGoKrUnits(xml);

  it("the final law written as plain text splits back into the same 44 articles", () => {
    const back = pastedUnits(asPlainText(official));
    expect(back.shape).toBe("ko-article");
    expect(back.units).toHaveLength(44);
    expect(back.units.map((u) => [u.anchor, u.title])).toEqual(official.map((u) => [u.anchor, u.title]));
    back.units.forEach((u, i) => expect(u.text.replace(/\s+/g, " ")).toBe(official[i]!.text.replace(/\s+/g, " ")));
  });

  it("the examples load and give in the browser limit what the build recorded", async () => {
    const moved = await loadExample("moved", () => null);
    const units = pastedUnits(moved.document).units;
    const r = findRoot(clauseBody(moved.clause), units, { maxCells: BROWSER_CELLS });
    const recorded = kr.clauses.find((c) => c.from.anchor === "제15조")!;
    expect(r.ok && r.result === "root_found" && r.anchor).toBe(recorded.to!.anchor);

    // The case's checked excerpt of the original 제34조, as the screen passes it.
    const caseFile = JSON.parse(readFileSync("data/cases/kr-semiconductor-special-act.json", "utf8")) as { evidence: { documentId: string; versionId: string; anchor: string; excerpt: string }[] };
    const excerptOf = (from: { documentId: string; versionId: string; anchor: string }) =>
      caseFile.evidence.find((e) => e.documentId === from.documentId && e.versionId === from.versionId && e.anchor.startsWith(from.anchor))?.excerpt ?? null;
    const absent = await loadExample("absent", excerptOf);
    expect(absent.clause).toContain("근로시간");
    const r2 = findRoot(clauseBody(absent.clause), pastedUnits(absent.document).units, { maxCells: BROWSER_CELLS });
    expect(r2.ok && r2.result).toBe("no_root");
  });
});
