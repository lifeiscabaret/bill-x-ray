import { describe, expect, it, vi } from "vitest";
import { BROWSER_CELLS, handle, type AlignRequest, type AlignResponse } from "../../src/compare/align.worker";
import { alignInWorker, type WorkerLike } from "../../src/compare/alignClient";

const units = [
  { anchor: "제1조", text: "이 법은 목적을 정한다." },
  { anchor: "제18조", text: "정부는 전력망ㆍ용수망의 설치ㆍ확충에 관하여 필요한 사항을 반영하여야 한다." },
];
const source = "정부는 전력망·용수망의 설치·확충에 관해 필요한 사항을 반영하여야 한다.";

describe("handle (the worker's job)", () => {
  it("answers with the request id and the root", () => {
    const r = handle({ id: 7, source, units });
    expect(r.id).toBe(7);
    expect(r.result.ok && r.result.result === "root_found" && r.result.anchor).toBe("제18조");
  });

  it("refuses an input above the browser limit instead of running", () => {
    const big = "가".repeat(5_000);
    expect(5_000 * 5_000).toBeGreaterThan(BROWSER_CELLS);
    expect(handle({ id: 1, source: big, units: [{ anchor: "x", text: big }] }).result).toEqual({ ok: false, reason: "too_costly" });
  });
});

/** A worker that runs `handle` on the next tick, or never answers. */
function fakeWorker(answer: boolean): { make: () => WorkerLike; terminated: () => boolean } {
  let stopped = false;
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(m: AlignRequest) {
      if (answer) setTimeout(() => w.onmessage?.({ data: handle(m) } as MessageEvent<AlignResponse>), 0);
    },
    terminate() { stopped = true; },
  };
  return { make: () => w, terminated: () => stopped };
}

describe("alignInWorker", () => {
  it("returns the worker's answer and stops the worker", async () => {
    const f = fakeWorker(true);
    const r = await alignInWorker(source, units, f.make);
    expect(r.ok && r.result === "root_found" && r.anchor).toBe("제18조");
    expect(f.terminated()).toBe(true);
  });

  it("gives up after the time limit and stops the worker", async () => {
    vi.useFakeTimers();
    const f = fakeWorker(false);
    const p = alignInWorker(source, units, f.make, 5_000);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await p).toEqual({ ok: false, reason: "timeout" });
    expect(f.terminated()).toBe(true);
    vi.useRealTimers();
  });

  it("says no_worker where no Worker exists", async () => {
    expect(await alignInWorker(source, units, () => null)).toEqual({ ok: false, reason: "no_worker" });
  });
});
