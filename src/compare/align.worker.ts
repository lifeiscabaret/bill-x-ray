/// <reference lib="webworker" />
import { findRoot, type RootResult, type Unit } from "./align";

// Runs the alignment off the page for texts a user pasted (spec sequence-alignment, task 5).
// The samples are never aligned here: they come precomputed in data/alignment/.

export const BROWSER_CELLS = 20_000_000;

export interface AlignRequest {
  id: number;
  source: string;
  units: Unit[];
}

export interface AlignResponse {
  id: number;
  result: RootResult;
}

/** The worker's whole job, kept pure so it can be tested without a Worker. */
export function handle(req: AlignRequest): AlignResponse {
  return { id: req.id, result: findRoot(req.source, req.units, { maxCells: BROWSER_CELLS }) };
}

// In a worker, answer each message; on import elsewhere (tests), do nothing.
const scope = globalThis as unknown as { onmessage?: unknown; postMessage?: (m: AlignResponse) => void; importScripts?: unknown };
if (typeof scope.importScripts === "function" && typeof scope.postMessage === "function") {
  const post = scope.postMessage.bind(globalThis);
  scope.onmessage = (e: MessageEvent<AlignRequest>) => post(handle(e.data));
}
