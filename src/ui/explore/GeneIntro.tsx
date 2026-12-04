// The first visit opens on the idea before the board: a DNA double helix in the middle of a
// blurred page. Its base pairs (A-T, C-G) turn into the syllables of the bill's 제15조, the same
// syllable on both strands where the two texts align, and the helix unwinds into two flat strands,
// the final law above and the bill below, which is how the board under it is drawn. About three
// seconds, once per browser; any click or key skips it, and it never runs with reduced motion.
// `?intro` in the address plays it again (for the demo recording).
import { useEffect, useRef, useState } from "react";
import { t } from "../../i18n/t";

const SEEN_KEY = "billxray.intro.v1";
const TOTAL = 3000;
const MORPH = [1150, 1750] as const;
const UNWIND = [1950, 2600] as const;
const OUT = 2550;
const RUNGS = 22;
const PAIRS = ["AT", "TA", "CG", "GC"];
const LAW = "#059669";
const BILL = "#34d399";
const INK = "rgba(63, 65, 82, 0.82)";

const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3);

/**
 * The margin each side of the helix, in CSS pixels. The end labels sit a few pixels past the
 * strand's tips, so the strand keeps a wider share of a phone's width for itself than of a desk's;
 * the canvas is exactly the viewport wide, and no base pair may sit on its edge (review of
 * 2026-12-04: at 390 px the right end read as cut).
 */
const side = (w: number) => Math.min(96, Math.max(30, w * 0.12));

/** Whether this visit should see the intro: first visit with full motion, or `?intro` asked for. */
export function wantsIntro(): boolean {
  if (typeof window === "undefined" || !motionFull()) return false;
  try {
    if (new URLSearchParams(window.location.search).has("intro")) return true;
    return window.localStorage.getItem(SEEN_KEY) !== "1";
  } catch {
    return false;
  }
}

function remember() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Storage refused: the intro may play again next time, which is harmless.
  }
}

export function GeneIntro({ syllables, onDone }: { syllables: string[]; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [out, setOut] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    const finish = () => {
      if (done.current) return;
      done.current = true;
      remember();
      setOut(true);
      window.setTimeout(onDone, 420);
    };
    const skip = () => finish();
    const outId = window.setTimeout(() => setOut(true), OUT);
    const endId = window.setTimeout(finish, TOTAL);
    document.addEventListener("keydown", skip);
    document.addEventListener("wheel", skip, { passive: true });

    const cv = canvas.current;
    const ctx = cv?.getContext?.("2d") ?? null;
    let raf = 0;
    if (cv && ctx) {
      const t0 = performance.now();
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.round(cv.clientWidth * dpr);
        cv.height = Math.round(cv.clientHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener("resize", resize);
      const sans = '600 15px "BX Pretendard", "Apple SD Gothic Neo", system-ui, sans-serif';
      const mono = '500 13px "BX Mono", ui-monospace, Menlo, monospace';
      const draw = (now: number) => {
        const ms = now - t0;
        const w = cv.clientWidth;
        const h = cv.clientHeight;
        ctx.clearRect(0, 0, w, h);
        const L = Math.min(w - side(w) * 2, 860);
        const x0 = (w - L) / 2;
        const cy = h * (w < 520 ? 0.4 : 0.42);
        const u = ease((ms - UNWIND[0]) / (UNWIND[1] - UNWIND[0]));
        const A = Math.min(46, h * 0.07) * (1 - u);
        const gap = Math.min(46, h * 0.07) * u;
        const spin = ms * 0.0042;
        // One rung per 38 px at most, so the syllables never touch on a phone.
        const rungs = Math.max(8, Math.min(RUNGS, Math.floor(L / 38)));
        const turns = rungs * 0.52;
        const yAt = (x: number, strand: 1 | -1) => {
          const p = spin + ((x - x0) / L) * turns;
          return cy + strand * Math.sin(p) * A - strand * gap;
        };
        const grow = ease(ms / 520);
        const xEnd = x0 + L * grow;

        // The two strands. The final law (deep green) ends on top, the bill (light green) below.
        for (const [strand, color] of [
          [-1, BILL],
          [1, LAW],
        ] as const) {
          ctx.beginPath();
          for (let x = x0; x <= xEnd; x += 4) {
            const y = yAt(x, strand);
            if (x === x0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.stroke();
        }

        // Rungs and their letters: base pairs first, then the clause's syllables.
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < rungs; i++) {
          const x = x0 + (i / (rungs - 1)) * L;
          if (x > xEnd) break;
          const ya = yAt(x, 1);
          const yb = yAt(x, -1);
          const fade = 1 - u;
          ctx.globalAlpha = 0.45 * fade;
          ctx.strokeStyle = "#a7abb9";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, ya);
          ctx.lineTo(x, yb);
          ctx.stroke();

          const flip = MORPH[0] + (i / rungs) * (MORPH[1] - MORPH[0]);
          const korean = ms >= flip && syllables[i];
          let top: string;
          let bottom: string;
          if (korean) {
            top = bottom = syllables[i]!;
          } else if (ms >= flip - 140) {
            top = "ACGT"[(Math.floor(ms / 45) + i) % 4]!;
            bottom = "TGCA"[(Math.floor(ms / 45) + i) % 4]!;
          } else {
            const pair = PAIRS[(i * 7 + 3) % 4]!;
            top = pair[0]!;
            bottom = pair[1]!;
          }
          const lift = korean ? 1 : 0.85;
          ctx.globalAlpha = (korean ? 1 : 0.8) * (1 - u * 0.85);
          ctx.font = korean ? sans : mono;
          ctx.fillStyle = korean ? LAW : INK;
          ctx.fillText(top, x, ya + (ya < yb ? -14 : 14) * lift);
          ctx.fillStyle = korean ? "#10b981" : INK;
          ctx.fillText(bottom, x, yb + (yb < ya ? -14 : 14) * lift);
          ctx.globalAlpha = 1;
        }
        if (ms < TOTAL + 200) raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.clearTimeout(outId);
        window.clearTimeout(endId);
        document.removeEventListener("keydown", skip);
        document.removeEventListener("wheel", skip);
      };
    }
    return () => {
      window.clearTimeout(outId);
      window.clearTimeout(endId);
      document.removeEventListener("keydown", skip);
      document.removeEventListener("wheel", skip);
    };
  }, [onDone, syllables]);

  const skipNow = () => {
    if (done.current) return;
    done.current = true;
    remember();
    setOut(true);
    window.setTimeout(onDone, 420);
  };

  return (
    <div className={`gintro${out ? " is-out" : ""}`} onPointerDown={skipNow} aria-hidden="true">
      <canvas className="gintro__helix" ref={canvas} />
      <div className="gintro__words">
        <p className="gintro__title">{t("explore.play.introTitle")}</p>
        <p className="gintro__sub">{t("explore.play.introSub")}</p>
      </div>
      <p className="gintro__skip">{t("explore.play.introSkip")}</p>
    </div>
  );
}
