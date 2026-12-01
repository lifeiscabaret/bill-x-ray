import { describe, expect, it } from "vitest";
import { govinfoUnits, lawGoKrUnits, likmsViewerUnits, unescapeHtml, type ViewerLine } from "../../scripts/align/units";

// Synthetic documents in the three official formats. No real case text is needed here.
// GovInfo escapes its notes as &lt;&lt;NOTE: …&gt;&gt; inside <pre>.

describe("govinfoUnits", () => {
  const html = `<html><body><pre>
SECTION 1. SHORT TITLE.

    This Act may be cited as the \`\`Sample Act''.

SEC. 2. TABLE OF CONTENTS.

Sec. 1. Short title.
DIVISION A--FIRST MATTER
Sec. 101. Funds.

DIVISION A--FIRST MATTER

Sec. 101. None of the funds made available &amp; spent may be used.

    DIVISION &lt;&lt;NOTE: Second Matter
    Act.&gt;&gt; B--SECOND MATTER

SEC. 503. REPEAL OF EXCISE TAX ON HIGH COST EMPLOYER-SPONSORED
              HEALTH COVERAGE.

    (a) In General.--Chapter 43 [[Page 133 STAT. 3119]] is amended by striking section 4980I.
</pre></body></html>`;
  const units = govinfoUnits(html);

  it("splits sections, keeps divisions in the anchor and ignores the table of contents", () => {
    expect(units.map((u) => u.anchor)).toEqual(["SECTION 1", "SEC. 2", "Div. A Sec. 101", "Div. B SEC. 503"]);
  });

  it("keeps the wrapped upper-case title out of the text", () => {
    const u = units[3];
    expect(u.title).toBe("REPEAL OF EXCISE TAX ON HIGH COST EMPLOYER-SPONSORED HEALTH COVERAGE");
    expect(u.text.startsWith("(a) In General.")).toBe(true);
    expect(u.text).not.toContain("REPEAL");
  });

  it("drops page markers and notes and unescapes entities", () => {
    expect(units[3].text).not.toContain("[[Page");
    expect(units[2].text).toContain("available & spent");
  });
});

describe("lawGoKrUnits", () => {
  const xml = `<법령><조문>
<조문단위 조문키="0001000"><조문번호>1</조문번호><조문여부>전문</조문여부><조문내용><![CDATA[제1장 총칙]]></조문내용></조문단위>
<조문단위 조문키="0018000"><조문번호>18</조문번호><조문여부>조문</조문여부><조문제목><![CDATA[반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충]]></조문제목>
<조문내용><![CDATA[제18조(반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충)]]></조문내용>
<항><항번호>①</항번호><항내용><![CDATA[① 정부는 전력망ㆍ용수망을 반영하여야 한다.]]></항내용>
<호><호내용><![CDATA[1. 전력 &amp; 용수]]></호내용></호></항></조문단위>
<조문단위 조문키="0018002"><조문번호>18</조문번호><조문가지번호>2</조문가지번호><조문여부>조문</조문여부><조문제목>특례</조문제목><조문내용>제18조의2(특례) 본문이다.</조문내용></조문단위>
</조문></법령>`;

  it("reads articles only, with branch numbers, and keeps the heading out of the text", () => {
    const u = lawGoKrUnits(xml);
    expect(u.map((x) => x.anchor)).toEqual(["제18조", "제18조의2"]);
    expect(u[0].title).toBe("반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충");
    expect(u[0].text).toBe("① 정부는 전력망ㆍ용수망을 반영하여야 한다.\n1. 전력 & 용수");
    expect(u[1].text).toBe("본문이다.");
  });
});

describe("likmsViewerUnits", () => {
  const line = (text: string, top: number, left = 80): ViewerLine => ({ text, rect: [{ left, top }] });
  const pages: ViewerLine[][] = [
    [line("제안이유 … (안 제15조).", 700), line("제1조(목적) 이 법은 목적", 600), line("으로 한다.", 580), line("- 1 -", 50, 280)],
    [
      line("제2장 지원", 700),
      line("제2조(정의) 이 법에서", 680),
      line("제2조(정의)에 따른 사항은 다음과 같다.", 660),
      line("제3조(반도체 소재ㆍ부품 및 공급망", 640),
      line("내재화 촉진) ① 정부는 지원한다.", 620),
      line("부 칙", 600),
      line("제1조(시행일) 공포한 날부터 시행한다.", 580),
    ],
  ];
  const u = likmsViewerUnits(pages);

  it("starts at 제1조(, stops at 부칙 and skips chapter headings and page numbers", () => {
    expect(u.map((x) => x.anchor)).toEqual(["제1조", "제2조", "제3조"]);
    expect(u[0].text).toBe("이 법은 목적으로 한다.");
  });

  it("does not open an article for a wrapped reference with a repeated number", () => {
    expect(u[1].text).toBe("이 법에서제2조(정의)에 따른 사항은 다음과 같다.");
  });

  it("joins a title that wraps onto the next line", () => {
    expect(u[2].title).toBe("반도체 소재ㆍ부품 및 공급망내재화 촉진");
    expect(u[2].text).toBe("① 정부는 지원한다.");
  });
});

describe("unescapeHtml", () => {
  it("decodes named and numeric entities", () => {
    expect(unescapeHtml("&lt;a&gt; &#167; &#xA7; &amp;")).toBe("<a> § § &");
  });
});
