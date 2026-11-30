import {
  MAX_QUOTE_LENGTH,
  type Candidate,
  type CandidateFields,
  type CandidateOrigin,
  type DroppedCandidate,
  type ExtractInput,
  type GuardResult,
  type RawCandidate,
} from "./types";

/** Every claimed field value, in a fixed order, for the grounding check. */
function fieldValues(fields: CandidateFields): string[] {
  const values = [...fields.billNumbers, ...fields.lawNames];
  if (fields.deadline !== null) values.push(fields.deadline);
  if (fields.action !== null) values.push(fields.action);
  return values;
}

function copyFields(fields: CandidateFields): CandidateFields {
  return {
    billNumbers: [...fields.billNumbers],
    lawNames: [...fields.lawNames],
    deadline: fields.deadline,
    action: fields.action,
  };
}

/**
 * Keep only proposals that are grounded in the input text. Deterministic: the same input and
 * proposals give the same result. A proposal is dropped, with a reason, when
 * - its quote is empty, longer than MAX_QUOTE_LENGTH or not a verbatim substring of the text;
 * - it claims an offset where the quote does not start;
 * - any claimed field value does not occur in the quote (an extractor may not add facts);
 * - it names neither a bill number nor a law name (nothing an official record could check).
 * Accepted candidates keep their quote exactly as it appears in the text.
 */
export function guardCandidates(
  input: ExtractInput,
  proposals: readonly RawCandidate[],
  origin: CandidateOrigin,
  extractor: string,
): GuardResult {
  const accepted: Candidate[] = [];
  const dropped: DroppedCandidate[] = [];
  const seen = new Set<string>();

  for (const raw of proposals) {
    const drop = (reason: DroppedCandidate["reason"], detail: string | null = null) =>
      dropped.push({ raw, reason, detail });
    const quote = raw.rawQuote;
    if (quote.trim().length === 0) {
      drop("quote_empty");
      continue;
    }
    if (quote.length > MAX_QUOTE_LENGTH) {
      drop("quote_too_long");
      continue;
    }
    let start: number;
    if (raw.start !== undefined) {
      if (!Number.isInteger(raw.start) || input.text.slice(raw.start, raw.start + quote.length) !== quote) {
        drop(input.text.includes(quote) ? "offset_mismatch" : "quote_not_verbatim");
        continue;
      }
      start = raw.start;
    } else {
      start = input.text.indexOf(quote);
      if (start < 0) {
        drop("quote_not_verbatim");
        continue;
      }
    }
    const missing = fieldValues(raw.fields).find((v) => v.trim().length === 0 || !quote.includes(v));
    if (missing !== undefined) {
      drop("field_not_in_quote", missing);
      continue;
    }
    if (raw.fields.billNumbers.length === 0 && raw.fields.lawNames.length === 0) {
      drop("no_reference");
      continue;
    }
    const end = start + quote.length;
    const candidateId = `${input.inputId}#${start}-${end}`;
    if (seen.has(candidateId)) continue; // the same span proposed twice counts once
    seen.add(candidateId);
    accepted.push({
      candidateId,
      inputId: input.inputId,
      origin,
      extractor,
      rawQuote: quote,
      start,
      end,
      fields: copyFields(raw.fields),
    });
  }
  accepted.sort((a, b) => a.start - b.start || a.end - b.end);
  return { accepted, dropped };
}

/** Run one extractor and guard its output. */
export async function runExtractor(
  extractor: { name: string; origin: CandidateOrigin; extract(input: ExtractInput): Promise<RawCandidate[]> },
  input: ExtractInput,
): Promise<GuardResult> {
  const proposals = await extractor.extract(input);
  return guardCandidates(input, proposals, extractor.origin, extractor.name);
}
