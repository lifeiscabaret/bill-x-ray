import type { CandidateFields, ExtractInput, Extractor, RawCandidate } from "./types";
import { MAX_QUOTE_LENGTH } from "./types";

// Deterministic rule-based extractor (D-025). It finds sentences that name a bill or a law
// together with a deadline or an action word, and quotes them verbatim. It is the fallback
// for input that has no recorded model output, and the baseline the model is measured against.

const BILL_NUMBER_PATTERNS: RegExp[] = [
  /\b(?:H\.\s?R\.|S\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.)\s?\d{1,5}\b/g, // H.R. 748, S. 1234
  /\b(?:P\.\s?L\.|Public Law)\s?\d{2,3}-\d{1,4}\b/g, // P.L. 116-94, Public Law 116-136
  /의안\s?(?:번호\s?)?(?:제\s?)?\d{7}(?:\s?호)?/g, // 의안 2205453, 의안번호 2205453
  /법률\s?제\s?\d{4,6}\s?호/g, // 법률 제21337호
];

const LAW_NAME_PATTERNS: RegExp[] = [
  /「[^」]{2,60}」/g, // 「반도체산업 경쟁력 강화 및 지원에 관한 특별법」
  // 반도체특별법, 예금자보호법; may be followed by a particle (반도체특별법을) but not by more of a word
  /[가-힣A-Za-z0-9·]{2,30}(?:특별법|법률안|법안|법)(?=[을를이가은는과와도의에로]|[^가-힣]|$)/g,
  /\b(?:[A-Z][A-Za-z.&'-]*\s){1,8}Act(?:\sof\s\d{4})?\b/g, // CARES Act, Middle Class Health Benefits Tax Repeal Act of 2019
];

const DEADLINE_PATTERNS: RegExp[] = [
  /\d{4}년\s?\d{1,2}월\s?\d{1,2}일(?:까지)?/g,
  /\d{4}년\s?\d{1,2}월(?:\s?(?:안|중|까지|내))?/g,
  /\d{1,2}월\s?(?:\d{1,2}일)?\s?(?:안|중|까지|내|말)?/g,
  /(?:연내|올해\s?안|이번\s?회기|정기국회\s?(?:안|내|중)?|내년\s?(?:상반기|하반기)?)/g,
  /\bby\s(?:the\s)?(?:end\sof\s)?(?:January|February|March|April|May|June|July|August|September|October|November|December|the\syear|this\syear)(?:\s\d{1,2})?(?:,\s\d{4})?/g,
  /\b(?:this|next)\s(?:year|month|session)\b/g,
];

const ACTION_PATTERNS: RegExp[] = [
  /(?:처리|통과|의결|상정|추진|제정|개정|폐지|시행)(?=하|되|할|한|을|를|키|시키|에|\s|\.|,|$)/g,
  /\b(?:pass|passed|enact|enacted|repeal|repealed|introduce|introduced|sign|signed)\b/g,
];

/** Split into sentences while keeping exact offsets into the original text. */
// A period after one of these does not end a sentence: "H.R. 748", "P.L. 116-94", "Sec. 503".
const ABBREVIATION_BEFORE = /(?:\b[A-Z]\.(?:[A-Z]\.){0,3}|\b(?:Sec|Secs|No|Nos|Div|Res|Pub|Stat|Mr|Mrs|Ms|Dr|Jr|Sr|St|vs|cf|e\.g|i\.e|U\.S\.C)\.)$/;

export function sentenceSpans(text: string): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = [];
  const boundary = /[.!?。！？]+(?=\s|$)|\n+/g;
  let start = 0;
  for (const m of text.matchAll(boundary)) {
    const end = m.index! + m[0].length;
    if (m[0] === "." && ABBREVIATION_BEFORE.test(text.slice(Math.max(start, end - 12), end))) continue;
    pushTrimmed(text, start, end, spans);
    start = end;
  }
  pushTrimmed(text, start, text.length, spans);
  return spans;
}

function pushTrimmed(text: string, start: number, end: number, out: Array<{ start: number; end: number }>) {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(text[s]!)) s++;
  while (e > s && /\s/.test(text[e - 1]!)) e--;
  if (e > s) out.push({ start: s, end: e });
}

/** Unique matches in order of first appearance, exactly as written. */
function matches(sentence: string, patterns: RegExp[]): string[] {
  const found: Array<{ at: number; value: string }> = [];
  for (const pattern of patterns) {
    for (const m of sentence.matchAll(new RegExp(pattern.source, pattern.flags))) {
      const value = m[0].trim();
      if (value.length > 0) found.push({ at: m.index!, value });
    }
  }
  found.sort((a, b) => a.at - b.at || b.value.length - a.value.length);
  const out: string[] = [];
  for (const { value } of found) {
    // keep the longer match when one contains the other ("반도체특별법" inside 「…특별법」)
    if (out.some((v) => v.includes(value))) continue;
    for (let i = out.length - 1; i >= 0; i--) if (value.includes(out[i]!)) out.splice(i, 1);
    out.push(value);
  }
  return out;
}

export function extractFields(sentence: string): CandidateFields {
  const billNumbers = matches(sentence, BILL_NUMBER_PATTERNS);
  // a bill number is not also a law name
  const lawNames = matches(sentence, LAW_NAME_PATTERNS).filter((n) => !billNumbers.some((b) => b.includes(n) || n.includes(b)));
  const deadline = matches(sentence, DEADLINE_PATTERNS)[0] ?? null;
  const action = matches(sentence, ACTION_PATTERNS)[0] ?? null;
  return { billNumbers, lawNames, deadline, action };
}

export function extractByRules(input: ExtractInput): RawCandidate[] {
  const out: RawCandidate[] = [];
  for (const { start, end } of sentenceSpans(input.text)) {
    const sentence = input.text.slice(start, end);
    if (sentence.length > MAX_QUOTE_LENGTH) continue;
    const fields = extractFields(sentence);
    const named = fields.billNumbers.length > 0 || fields.lawNames.length > 0;
    const promised = fields.deadline !== null || fields.action !== null;
    if (named && promised) out.push({ rawQuote: sentence, start, fields });
  }
  return out;
}

export const ruleExtractor: Extractor = {
  name: "rule-v1",
  origin: "rule",
  extract: async (input) => extractByRules(input),
};
