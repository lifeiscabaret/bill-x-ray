// AI extraction step (D-025). Pure TypeScript: no DOM, no Node, no network.
// An extractor proposes candidates from article text. A candidate is never evidence and never
// confirms a link; the evidence gate in src/contract/ decides that from official sources.

export type CandidateOrigin = "ai" | "rule";

/** Article text handed to an extractor. */
export interface ExtractInput {
  inputId: string; // stable key, e.g. a hash of the text or an article id
  text: string; // the article text as received; never changed by the extractor
  language: "ko" | "en";
}

/** What an extractor may claim about one quoted span. Every string must occur in `rawQuote`. */
export interface CandidateFields {
  billNumbers: string[]; // e.g. "H.R. 748", "의안번호 2205453", "법률 제21337호", as written
  lawNames: string[]; // e.g. "반도체특별법", "CARES Act", as written
  deadline: string | null; // e.g. "12월", "by December 31", as written
  action: string | null; // e.g. "처리", "pass", as written
}

/** An extractor's raw proposal, before the guard. */
export interface RawCandidate {
  rawQuote: string; // claimed to be a verbatim substring of ExtractInput.text
  start?: number; // optional claimed offset of rawQuote in the text
  fields: CandidateFields;
}

/** A proposal that passed the guard. */
export interface Candidate {
  candidateId: string; // `${inputId}#${start}-${end}`
  inputId: string;
  origin: CandidateOrigin;
  extractor: string; // extractor name, or the model id for origin "ai"
  rawQuote: string;
  start: number;
  end: number; // exclusive
  fields: CandidateFields;
}

export const DROP_REASONS = [
  "quote_empty",
  "quote_too_long",
  "quote_not_verbatim",
  "offset_mismatch",
  "field_not_in_quote",
  "no_reference",
] as const;
export type DropReason = (typeof DROP_REASONS)[number];

export interface DroppedCandidate {
  raw: RawCandidate;
  reason: DropReason;
  detail: string | null; // the field value that failed, when there is one
}

export interface GuardResult {
  accepted: Candidate[];
  dropped: DroppedCandidate[];
}

/** One extractor. A model-backed extractor lives in scripts/ and is injected; src/ never calls a model. */
export interface Extractor {
  readonly name: string;
  readonly origin: CandidateOrigin;
  extract(input: ExtractInput): Promise<RawCandidate[]>;
}

/** Longest quote a candidate may carry, matching the 300-character limit for official text (D-016). */
export const MAX_QUOTE_LENGTH = 300;
