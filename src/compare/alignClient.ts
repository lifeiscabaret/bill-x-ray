import type { RootResult, Unit } from "./align";
import type { AlignRequest, AlignResponse } from "./align.worker";

// Page side of the alignment worker. One worker per call, stopped after the answer or after
// the time limit, so a long input never keeps the page busy (design §5).

export const WORKER_TIMEOUT_MS = 5_000;

export type WorkerResult = RootResult | { ok: false; reason: "timeout" | "no_worker" };

export interface WorkerLike {
  postMessage(m: AlignRequest): void;
  terminate(): void;
  onmessage: ((e: MessageEvent<AlignResponse>) => void) | null;
  onerror: ((e: unknown) => void) | null;
}

const makeWorker = (): WorkerLike | null =>
  typeof Worker === "undefined" ? null : (new Worker(new URL("./align.worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike);

let next = 1;

export function alignInWorker(source: string, units: Unit[], create: () => WorkerLike | null = makeWorker, timeoutMs = WORKER_TIMEOUT_MS): Promise<WorkerResult> {
  const w = create();
  if (!w) return Promise.resolve({ ok: false, reason: "no_worker" });
  const id = next++;
  return new Promise((resolve) => {
    const done = (r: WorkerResult) => {
      clearTimeout(timer);
      w.terminate();
      resolve(r);
    };
    const timer = setTimeout(() => done({ ok: false, reason: "timeout" }), timeoutMs);
    w.onmessage = (e) => {
      if (e.data.id === id) done(e.data.result);
    };
    w.onerror = () => done({ ok: false, reason: "no_worker" });
    w.postMessage({ id, source, units });
  });
}
