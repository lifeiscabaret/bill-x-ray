import type { CandidateOrigin, ExtractInput, Extractor, RawCandidate } from "./types";

/**
 * An extractor that replays output recorded earlier, for example by the offline model run in
 * scripts/ (D-025) or by a test. It never calls a model. Its proposals still go through the
 * guard, so recorded output that drifted from the text is dropped, not shown.
 */
export function recordedExtractor(
  name: string,
  origin: CandidateOrigin,
  byInputId: Readonly<Record<string, readonly RawCandidate[]>>,
): Extractor {
  return {
    name,
    origin,
    extract: async (input: ExtractInput) => (byInputId[input.inputId] ?? []).map((r) => ({
      ...r,
      fields: {
        billNumbers: [...r.fields.billNumbers],
        lawNames: [...r.fields.lawNames],
        deadline: r.fields.deadline,
        action: r.fields.action,
      },
    })),
  };
}
