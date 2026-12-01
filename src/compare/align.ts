import { diffArrays } from "diff";

// Clause tracing by local sequence alignment (spec sequence-alignment, D-027). Pure: no DOM,
// no Node, nothing from src/contract/. The score stays inside this module (D-012): no
// exported value carries it.

export type TokenScheme = "ko-char" | "en-word";

export interface Token {
  /** Normalized token text. */
  t: string;
  /** Offsets into the original text, end exclusive. */
  start: number;
  end: number;
}

export interface Unit {
  anchor: string;
  text: string;
}

/**
 * `same`: identical on both sides. `changed`: words differ. `space`: only whitespace differs, which
 * comes from line breaks in a source viewer, not from the law; the screen shows it as same.
 */
export type AlignSegment = ["same", string] | ["changed", string, string] | ["space", string, string];

export interface AlignLimits {
  /** Source tokens × all unit tokens. Above it the engine refuses (design §5). */
  maxCells?: number;
}

export type RootResult =
  | { ok: false; reason: "too_costly" }
  | { ok: true; result: "no_root"; scheme: TokenScheme }
  | {
      ok: true;
      result: "root_found";
      scheme: TokenScheme;
      /** Position of the root in the units given. */
      index: number;
      anchor: string;
      /** Character offsets in the original texts, end exclusive. */
      spans: { from: [number, number]; to: [number, number] };
      /** null when the word comparison refused the span pair. */
      segments: AlignSegment[] | null;
    };

export const MAX_CELLS = 120_000_000;
const MATCH = 2;
const MISMATCH = -1;
const GAP = -1;
// shortcut: set from two cases (design §4), not measured on labelled pairs.
const ROOT_COVER = 0.35;
const SEGMENT_EDITS = 5_000;
const SEGMENT_MS = 500;

const SYLLABLE = /[\uAC00-\uD7A3]/;
const CIRCLED = /[\u2460-\u2473]/;
const SPACE = /\s/;
const MIDDLE_DOTS = new Set(["\u00B7", "\u30FB"]);

export function schemeOf(text: string): TokenScheme {
  return SYLLABLE.test(text) ? "ko-char" : "en-word";
}

/** Tokens with their offsets in `text` (design §2). */
export function tokenize(text: string, scheme: TokenScheme = schemeOf(text)): Token[] {
  const out: Token[] = [];
  if (scheme === "en-word") {
    // A paragraph marker such as "(a)" or "(12)" is one token, so a span keeps its brackets.
    for (const m of text.matchAll(/\([A-Za-z0-9]{1,4}\)|[A-Za-z0-9]+/g)) {
      out.push({ t: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length });
    }
    return out;
  }
  let i = 0;
  for (const ch of text) {
    const start = i;
    i += ch.length;
    if (SPACE.test(ch) || CIRCLED.test(ch)) continue;
    out.push({ t: MIDDLE_DOTS.has(ch) ? "\u318D" : ch, start, end: i });
  }
  return out;
}

interface Local {
  score: number;
  a: [number, number]; // token range in a, end exclusive
  b: [number, number];
}

/** Smith-Waterman with linear gaps, two rows, start tracking (design §3). */
function localAlign(a: Int32Array, b: Int32Array): Local | null {
  const m = b.length;
  let prev = new Int32Array(m + 1);
  let cur = new Int32Array(m + 1);
  let prevSi = new Int32Array(m + 1);
  let prevSj = new Int32Array(m + 1);
  let curSi = new Int32Array(m + 1);
  let curSj = new Int32Array(m + 1);
  let best = 0;
  let bi = 0, bj = 0, bsi = 0, bsj = 0;
  for (let i = 1; i <= a.length; i++) {
    const ai = a[i - 1];
    cur[0] = 0;
    for (let j = 1; j <= m; j++) {
      const p = prev[j - 1];
      let v = p + (ai === b[j - 1] ? MATCH : MISMATCH);
      let si = p > 0 ? prevSi[j - 1] : i - 1;
      let sj = p > 0 ? prevSj[j - 1] : j - 1;
      const up = prev[j] + GAP;
      if (up > v) { v = up; si = prevSi[j]; sj = prevSj[j]; }
      const left = cur[j - 1] + GAP;
      if (left > v) { v = left; si = curSi[j - 1]; sj = curSj[j - 1]; }
      if (v <= 0) { cur[j] = 0; continue; }
      cur[j] = v; curSi[j] = si; curSj[j] = sj;
      if (v > best) { best = v; bi = i; bj = j; bsi = si; bsj = sj; }
    }
    [prev, cur] = [cur, prev];
    [prevSi, curSi] = [curSi, prevSi];
    [prevSj, curSj] = [curSj, prevSj];
  }
  return best > 0 ? { score: best, a: [bsi, bi], b: [bsj, bj] } : null;
}

/**
 * Same and changed stretches of two span texts (design §6). A word is a run of non-space
 * characters, so a Korean word such as 「전기사업법」 stays whole. The screen comparison
 * (`compareTexts`) splits Korean into syllables, which matched single syllables across
 * different words here (2026-12-01).
 */
export function segmentsOf(from: string, to: string): AlignSegment[] | null {
  const words = (s: string) => s.match(/\S+|\s+/g) ?? [];
  const changes = diffArrays(words(from), words(to), { maxEditLength: SEGMENT_EDITS, timeout: SEGMENT_MS });
  if (changes === undefined) return null;
  const out: AlignSegment[] = [];
  let del = "", ins = "";
  const flush = () => {
    if (del || ins) out.push(del.replace(/\s+/g, "") === ins.replace(/\s+/g, "") ? ["space", del, ins] : ["changed", del, ins]);
    del = ins = "";
  };
  for (const c of changes) {
    const text = c.value.join("");
    if (c.added) ins += text;
    else if (c.removed) del += text;
    // A lone space between two changes belongs to the change, so "a b" -> "c d" is one stretch.
    else if (/^\s+$/.test(text) && (del || ins)) { del += text; ins += text; }
    else { flush(); out.push(["same", text]); }
  }
  flush();
  return out;
}

/** The unit that shares the root of `source`, found by text alone (Requirement 1). */
export function findRoot(source: string, units: Unit[], limits: AlignLimits = {}): RootResult {
  const scheme = schemeOf(source);
  const src = tokenize(source, scheme);
  const unitTokens = units.map((u) => tokenize(u.text, scheme));
  const cells = src.length * unitTokens.reduce((n, t) => n + t.length, 0);
  if (cells > (limits.maxCells ?? MAX_CELLS)) return { ok: false, reason: "too_costly" };
  if (src.length === 0) return { ok: true, result: "no_root", scheme };

  const ids = new Map<string, number>();
  const idOf = (t: string) => {
    let v = ids.get(t);
    if (v === undefined) { v = ids.size + 1; ids.set(t, v); }
    return v;
  };
  const a = Int32Array.from(src, (t) => idOf(t.t));

  let best: Local | null = null;
  let bestIndex = -1;
  unitTokens.forEach((toks, k) => {
    const r = localAlign(a, Int32Array.from(toks, (t) => idOf(t.t)));
    if (r && (!best || r.score > best.score)) { best = r; bestIndex = k; }
  });
  const found = best as Local | null;
  if (!found || found.score < ROOT_COVER * MATCH * src.length) return { ok: true, result: "no_root", scheme };

  const tt = unitTokens[bestIndex];
  const from: [number, number] = [src[found.a[0]].start, src[found.a[1] - 1].end];
  const to: [number, number] = [tt[found.b[0]].start, tt[found.b[1] - 1].end];
  return {
    ok: true,
    result: "root_found",
    scheme,
    index: bestIndex,
    anchor: units[bestIndex].anchor,
    spans: { from, to },
    segments: segmentsOf(source.slice(from[0], from[1]), units[bestIndex].text.slice(to[0], to[1])),
  };
}
