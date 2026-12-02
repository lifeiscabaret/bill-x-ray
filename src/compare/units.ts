// Split official documents into units (anchor, title, text) for the alignment engine
// (spec sequence-alignment, task 2). Pure string functions; no file or network access.
// The unit text never holds the number or the title, so the engine cannot use them
// (Requirement 1.2).

export interface SourceUnit {
  anchor: string;
  title: string;
  text: string;
}

export type SourceFormat = "govinfo-html" | "law-go-kr-xml" | "likms-viewer-text";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

export function unescapeHtml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

// ---- GovInfo bill and public law HTML -------------------------------------------------

/**
 * Sections of a GovInfo `.htm` bill or public law. Divisions are kept in the anchor
 * ("Div. N SEC. 503") because a public law restarts its section numbers in each division.
 */
export function govinfoUnits(html: string): SourceUnit[] {
  const text = unescapeHtml(html.replace(/<[^>]+>/g, ""))
    .replace(/<<NOTE:[^>]*>>/g, "")
    .replace(/\[\[Page [^\]]*\]\]/g, "")
    .replace(/\r\n?/g, "\n")
    // A division heading can wrap around a removed note: "DIVISION <<NOTE: …>> F--".
    .replace(/DIVISION\s+([A-Z]{1,3})--/g, "\nDIVISION $1--");
  const out: SourceUnit[] = [];
  let division: string | null = null;
  const listed = new Set<string>();
  let current: { anchor: string; title: string; lines: string[] } | null = null;
  // Appropriations divisions write "Sec. 101." with no title; elsewhere "SEC. 503. TITLE."
  const heading = /^\s*(SEC\.|SECTION|Sec\.)\s+(\d+[A-Z]?)\.\s+(.*)$/;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const div = /^\s*DIVISION\s+([A-Z]{1,3})--/.exec(line);
    // A division line inside a table of contents only lists it; the second time a letter
    // appears is the division itself.
    if (div && current?.title === "TABLE OF CONTENTS" && !listed.has(div[1])) {
      listed.add(div[1]);
      continue;
    }
    if (div) {
      if (current) { out.push(done(current)); current = null; }
      division = div[1];
      continue;
    }
    const h = heading.exec(line);
    const inContents = current?.title === "TABLE OF CONTENTS";
    if (h && h[1] === "Sec." && !inContents) {
      if (current) out.push(done(current));
      const anchor = `Sec. ${h[2]}`;
      current = { anchor: division ? `Div. ${division} ${anchor}` : anchor, title: "", lines: [h[3]] };
      continue;
    }
    if (h && h[1] !== "Sec.") {
      if (current) out.push(done(current));
      // The title is upper case and ends with a period; it may wrap onto following lines.
      let title = h[3].trim();
      while (!/\.$/.test(title) && i + 1 < lines.length && lines[i + 1].trim() && !/[a-z]/.test(lines[i + 1])) {
        title += " " + lines[++i].trim();
      }
      const anchor = `${h[1] === "SECTION" ? "SECTION" : "SEC."} ${h[2]}`;
      current = { anchor: division ? `Div. ${division} ${anchor}` : anchor, title: title.replace(/\.$/, ""), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) out.push(done(current));
  return out;
}

function done(u: { anchor: string; title: string; lines: string[] }): SourceUnit {
  return { anchor: u.anchor, title: u.title, text: u.lines.join("\n").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim() };
}

// ---- law.go.kr DRF XML ------------------------------------------------------------------

function cdata(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function tag(block: string, name: string): string | null {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(block);
  return m ? unescapeHtml(cdata(m[1])).trim() : null;
}

/** Articles of a law.go.kr DRF `lawService.do` XML response. */
export function lawGoKrUnits(xml: string): SourceUnit[] {
  const out: SourceUnit[] = [];
  for (const m of xml.matchAll(/<조문단위[^>]*>([\s\S]*?)<\/조문단위>/g)) {
    const block = m[1];
    if (tag(block, "조문여부") !== "조문") continue;
    const no = tag(block, "조문번호");
    const branch = tag(block, "조문가지번호");
    const title = tag(block, "조문제목") ?? "";
    const anchor = `제${no}조${branch ? `의${branch}` : ""}`;
    const head = (tag(block, "조문내용") ?? "").replace(/^제\d+조(의\d+)?\([^)]*\)\s*/, "");
    const parts = [head];
    for (const p of block.matchAll(/<(항내용|호내용|목내용)>([\s\S]*?)<\/\1>/g)) parts.push(unescapeHtml(cdata(p[2])).trim());
    out.push({ anchor, title, text: parts.filter(Boolean).join("\n") });
  }
  return out;
}

// ---- 의안정보시스템 viewer text -----------------------------------------------------------

export interface ViewerLine {
  text: string;
  rect: { left: number; top: number }[];
}

/**
 * Articles of a bill from the 의안정보시스템 PDF viewer's page text (an array of pages, each
 * an array of lines with their boxes). Lines are joined with no space: a viewer line break
 * may fall inside a word or between words, and no rule tells them apart (design §6).
 * The body runs from the first line that opens 제1조( to the 부칙 heading. An article starts
 * only where the next number follows the last one, so a wrapped reference such as
 * "제2조(정의)에 따른" at a line start is not taken for a new article.
 */
export function likmsViewerUnits(pages: ViewerLine[][]): SourceUnit[] {
  const lines: string[] = [];
  for (const page of pages) {
    const sorted = page.filter((l) => l.rect?.length).sort((a, b) => b.rect[0].top - a.rect[0].top || a.rect[0].left - b.rect[0].left);
    for (const l of sorted) if (!/^\s*-\s*\d+\s*-\s*$/.test(l.text)) lines.push(l.text);
  }
  const start = lines.findIndex((l) => /^제1조\(/.test(l));
  if (start < 0) return [];
  const out: SourceUnit[] = [];
  let cur: { anchor: string; title: string; text: string; no: number } | null = null;
  const body = lines.slice(start);
  for (let i = 0; i < body.length; i++) {
    let line = body[i];
    if (/^부\s*칙/.test(line.trim())) break;
    // A long title can wrap: "제31조(… 공급망" / "내재화 촉진에 관한 특례) ①".
    if (/^제\d+조(의\d+)?\([^)]*$/.test(line) && i + 1 < body.length && body[i + 1].includes(")")) line += body[++i];
    if (/^제\d+(장|절)\s/.test(line)) continue;
    const h = /^제(\d+)조(의(\d+))?\(([^)]*)\)\s*(.*)$/.exec(line);
    const no = h ? Number(h[1]) : NaN;
    if (h && (!cur || no === cur.no + 1 || (no === cur.no && h[3]))) {
      if (cur) out.push({ anchor: cur.anchor, title: cur.title, text: cur.text });
      cur = { anchor: `제${h[1]}조${h[3] ? `의${h[3]}` : ""}`, title: h[4], text: h[5], no };
      continue;
    }
    if (cur) cur.text += line;
  }
  if (cur) out.push({ anchor: cur.anchor, title: cur.title, text: cur.text });
  return out;
}

export function unitsOf(format: SourceFormat, raw: string): SourceUnit[] {
  if (format === "govinfo-html") return govinfoUnits(raw);
  if (format === "law-go-kr-xml") return lawGoKrUnits(raw);
  return likmsViewerUnits(JSON.parse(raw) as ViewerLine[][]);
}

// ---- Pasted plain text (the "Try your own text" screen) ---------------------------------

/** How a pasted document was split: by Korean article headings, U.S. section headings, or paragraphs. */
export type PastedShape = "ko-article" | "us-section" | "paragraph";

const KO_HEADING = /^\s*제(\d+)조(?:의(\d+))?(?=\s|\(|$)\s*(?:\(([^)]*)\))?\s*(.*)$/;
const US_HEADING = /^\s*(SEC\.|SECTION|Sec\.)\s+(\d+[A-Z]?)\.\s*(.*)$/;

/**
 * Units of a document a person pasted as plain text, for example a law copied from
 * law.go.kr or a bill copied from congress.gov. Korean articles start at a line that opens
 * 제N조 followed by a space or a title in brackets, and only where the number goes up (or
 * repeats with 의N), so a cross-reference such as "제2조제1호에 따른" at a line start is not
 * a new article; chapter and section headings (제1장, 제2절) are skipped, and 부칙 ends the
 * body. U.S. sections start at "SEC. N." or "Sec. N."; an upper-case rest of the line is the
 * title. Without headings, each paragraph (a block between blank lines) is one unit, named
 * by its position. As with the official formats, the unit text never holds the number or the
 * title (Requirement 1.2).
 */
export function pastedUnits(raw: string): { shape: PastedShape; units: SourceUnit[] } {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const ko = koArticles(lines);
  if (ko.length) return { shape: "ko-article", units: ko };
  const us = usSections(lines);
  if (us.length) return { shape: "us-section", units: us };
  const units = raw
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .map((text, i) => ({ anchor: `¶${i + 1}`, title: "", text }));
  return { shape: "paragraph", units };
}

function koArticles(lines: string[]): SourceUnit[] {
  const out: SourceUnit[] = [];
  let cur: { anchor: string; title: string; text: string[]; no: number; sub: number } | null = null;
  for (const line of lines) {
    if (/^\s*부\s*칙/.test(line) && cur) break;
    if (/^\s*제\d+(장|절|관)\s/.test(line)) continue;
    const h = KO_HEADING.exec(line);
    const no = h ? Number(h[1]) : NaN;
    const sub = h?.[2] ? Number(h[2]) : 0;
    if (h && (!cur || no > cur.no || (no === cur.no && sub > cur.sub))) {
      if (cur) out.push(closeKo(cur));
      cur = { anchor: `제${h[1]}조${h[2] ? `의${h[2]}` : ""}`, title: (h[3] ?? "").trim(), text: [h[4] ?? ""], no, sub };
      continue;
    }
    if (cur) cur.text.push(line);
  }
  if (cur) out.push(closeKo(cur));
  return out;
}

const closeKo = (u: { anchor: string; title: string; text: string[] }): SourceUnit => ({
  anchor: u.anchor,
  title: u.title,
  text: u.text.map((l) => l.trim()).filter(Boolean).join("\n"),
});

function usSections(lines: string[]): SourceUnit[] {
  const out: SourceUnit[] = [];
  let cur: { anchor: string; title: string; lines: string[] } | null = null;
  for (const line of lines) {
    const h = US_HEADING.exec(line);
    if (h) {
      if (cur) out.push(done(cur));
      const rest = h[3].trim();
      const isTitle = rest !== "" && !/[a-z]/.test(rest);
      cur = { anchor: `${h[1] === "SECTION" ? "SECTION" : h[1]} ${h[2]}`, title: isTitle ? rest.replace(/\.$/, "") : "", lines: isTitle ? [] : [rest] };
      continue;
    }
    if (cur) cur.lines.push(line);
  }
  if (cur) out.push(done(cur));
  return out;
}

/**
 * The body of a clause a person pasted, without a heading at its start (제15조(…), SEC. 2. …):
 * the engine reads the words of the clause, never its number or title.
 */
export function clauseBody(raw: string): string {
  const text = raw.replace(/\r\n?/g, "\n").trim();
  const ko = /^제\d+조(?:의\d+)?\s*(?:\([^)]*\))?\s*/.exec(text);
  if (ko) return text.slice(ko[0].length).trim();
  const us = /^(?:SEC\.|SECTION|Sec\.)\s+\d+[A-Z]?\.\s*(?:[^a-z\n]*?\.\s*)?/.exec(text);
  if (us) return text.slice(us[0].length).trim();
  return text;
}
