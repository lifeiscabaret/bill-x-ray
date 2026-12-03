// The instrument (#/play), 2026-12-03 redesign, third pass. One question and one Start button.
// Start reads the first clause the way a lab reads a sample: a few lines of what it is doing, then
// one answer stamped on the page. Everything else waits below, one section at a time: the words
// that changed, every article of the bill as a key (the original bill as a row of peaks under the
// 44 articles of the final law; pressing one plays where its words went), who checked it, and
// where to look closer. Counts only, never a score (D-012); Confirmed only where two roles checked
// (D-027). On the English screen the official Korean sits under a KOR switch.
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { ALIGNMENTS, type FromBand, type Genome, mainGenome, mutationOf, passesOf, TRACES, traceFor } from "./data";
import { Kor } from "./Kor";
import { Logo } from "./Logo";
import { artName } from "./names";
import { Record, ROOT_IDS } from "./RootPage";
import { hrefOf } from "./router";
import { nameOf, showsTranslations, translationOf } from "./translations";
import "./play.css";

const W = 1000;
const H = 350;
const LAW = [6, 42] as const;
const BASE = 312;
const PEAK_MIN = 26;
const PEAK_MAX = 168;
const FIRST = "제15조";
const PHRASE_MS = 850;

const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, motionFull() ? ms : 0));
const secNo = (n: number) => String(n).padStart(2, "0");
const numOf = (anchor: string) => anchor.replace(/^제/, "").replace(/조$/, "");

/** Peaks grow with the square root of the article's length, so the longest (1,438 characters)
 *  does not flatten the shortest, and never fall below a pressable height. */
export function peakLayout(bands: FromBand[]): { anchor: string; x: number; h: number; w: number }[] {
  const w = W / Math.max(bands.length, 1);
  const top = Math.sqrt(Math.max(...bands.map((b) => b.chars), 1));
  return bands.map((b, i) => ({ anchor: b.anchor, x: (i + 0.5) * w, w, h: PEAK_MIN + (PEAK_MAX - PEAK_MIN) * (Math.sqrt(Math.max(b.chars, 1)) / top) }));
}

/** A smooth bell, as a sequencer draws one base. */
function peakPath(x: number, h: number, w: number): string {
  const half = w * 0.92;
  const sigma = w * 0.27;
  const pts: string[] = [];
  for (let i = 0; i <= 28; i++) {
    const dx = -half + (2 * half * i) / 28;
    pts.push(`${(x + dx).toFixed(2)},${(BASE - h * Math.exp(-(dx * dx) / (2 * sigma * sigma))).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
}

type Phase = "idle" | "rise" | "scan" | "land" | "done";
interface Play {
  side: "from" | "to";
  anchor: string;
  phase: Phase;
}

/** The changed stretches of a traced clause (only traced clauses have them). */
function mutationsOf(caseId: string, anchor: string): { from: string; to: string }[] {
  const c = ALIGNMENTS.find((x) => x.caseId === caseId)?.clauses.find((x) => x.from.anchor === anchor && x.result === "root_found");
  return (c?.segments ?? []).filter((s) => mutationOf(s) !== null).map((s) => ({ from: s[1].trim(), to: (s[0] === "changed" ? s[2] : s[1]).trim() }));
}

/**
 * One changed stretch. On the English screen: the team's English, struck where the bill's words
 * go and plain where the law's come in, with the official Korean under KOR. On the Korean screen:
 * the official Korean, marked like a proof. "(nothing)" in place of a side is the page's own words.
 */
function Edit({ from, to }: { from: string; to: string }) {
  const nothing = t("explore.ladder.nothing");
  const side = (s: string) => (s ? translationOf(s) : nothing);
  const enFrom = side(from);
  const enTo = side(to);
  const korean = (
    <span className="ed__ko">
      <del lang={from ? "ko" : undefined}>{from || nothing}</del>
      <span className="ed__caret" aria-hidden="true">
        ‸
      </span>
      <ins lang={to ? "ko" : undefined}>{to || nothing}</ins>
    </span>
  );
  if (!showsTranslations() || !enFrom || !enTo) return korean;
  return (
    <>
      <span className="ed__en">
        <s className="ed__from">{enFrom}</s> <span className="ed__arrow" aria-hidden="true">→</span> <span className="ed__to">{enTo}</span>
      </span>
      <Kor block>{korean}</Kor>
    </>
  );
}

/** An article title in the reader's language (D-035); as written, marked Korean, when the table has none. */
function Title({ of, className = "play__title" }: { of: string; className?: string }) {
  const shown = nameOf(of);
  return (
    <span className={className} lang={shown === of ? "ko" : undefined}>
      {shown}
    </span>
  );
}

/** The two article numbers, printed large. Decoration for the eye; the caption carries the words. */
function BigPair({ g, play }: { g: Genome; play: Play }) {
  if (play.side === "to") {
    return (
      <p className="play__big" aria-hidden="true">
        <span className="play__op play__op--new">+</span>
        <span className="play__num play__num--law">{numOf(play.anchor)}</span>
      </p>
    );
  }
  const b = g.fromBands.find((x) => x.anchor === play.anchor)!;
  return (
    <p className="play__big" aria-hidden="true">
      <span className="play__num play__num--bill">{numOf(b.anchor)}</span>
      {b.fate === "none" ? (
        <span className="play__op play__op--none" />
      ) : (
        <>
          <span className={`play__op play__op--${b.fate}`}>{b.fate === "kept" ? "=" : "→"}</span>
          <span className="play__num play__num--law">{numOf(b.to ?? b.anchor)}</span>
        </>
      )}
    </p>
  );
}

const MONO = '500 12px "BX Mono", ui-monospace, Menlo, monospace';
const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789ACGT";
/** Where the reading locks: the share of the reading spent searching before the answer is found. */
const LOCK = 0.5;
const INK = "rgb(63,65,82)";
const SKY = "rgb(5,150,105)";
const GREEN = "rgb(16,185,129)";

interface Cell {
  x: number;
  y: number;
  /** Distance from the readout, on an ellipse a little wider than tall. */
  d: number;
  seed: number;
  ch: string;
  next: number;
  /** Until when this cell glows as a probe of the search, and in which colour. */
  probe: number;
}

/**
 * While the first clause is read: a grid of machine letters spreads outward from the readout and
 * flickers, a few cells light up as the search probes them, and when the answer is found the cells
 * around the readout settle green. Decoration only; it is never drawn when motion is reduced, and
 * the readout above it carries the words.
 */
function DataField({ ms, at }: { ms: number; at: () => { x: number; y: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext?.("2d");
    if (!cv || !ctx) return;
    const hash = (n: number) => {
      const s = Math.sin(n * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    const CW = 13;
    const CH = 20;
    let cells: Cell[] = [];
    let far = 1;
    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(innerWidth * dpr);
      cv.height = Math.round(innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const c0 = at();
      const cols = Math.ceil(innerWidth / CW);
      const rows = Math.ceil(innerHeight / CH);
      cells = [];
      far = 1;
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const x = q * CW + CW / 2;
          const y = r * CH + CH / 2;
          const dx = x - c0.x;
          const dy = y - c0.y;
          // Keep the readout and its phrase clear.
          if (Math.abs(dx) < 300 && dy > -110 && dy < 130) continue;
          const d = Math.hypot(dx, dy / 0.7);
          const seed = hash(r * 977 + q * 13 + 1);
          // Sparser toward the edges, and in slow drifting bands, so it reads as data, not a texture.
          const band = 0.5 + 0.5 * Math.sin(q * 0.21 + r * 0.05);
          if (seed > 0.18 + 0.42 * band) continue;
          far = Math.max(far, d);
          cells.push({ x, y, d, seed, ch: NOISE[Math.floor(seed * 997) % NOISE.length]!, next: 0, probe: 0 });
        }
      }
    };
    layout();
    window.addEventListener("resize", layout);
    if (document.fonts?.load) void document.fonts.load(MONO);
    const t0 = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const p = Math.min((now - t0) / ms, 1);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.font = MONO;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const front = Math.min(p / 0.3, 1) * far;
      const settle = p < LOCK ? 0 : Math.min((p - LOCK) / 0.08, 1);
      const out = p > 0.84 ? 1 - (p - 0.84) / 0.16 : 1;
      for (const c of cells) {
        if (c.d > front) continue;
        if (now > c.next) {
          c.ch = NOISE[Math.floor(Math.random() * NOISE.length)]!;
          c.next = now + 50 + Math.random() * (p < LOCK ? 260 : 1400);
          if (p < LOCK && Math.random() < 0.012) c.probe = now + 260 + Math.random() * 240;
        }
        const edge = Math.max(0, 1 - (front - c.d) / 90);
        let alpha = (0.1 + 0.14 * c.seed) * (1 - (c.d / far) * 0.55);
        let ink = INK;
        if (c.probe > now) {
          ink = SKY;
          alpha = 0.85;
        } else if (edge > 0.05) {
          ink = SKY;
          alpha += 0.5 * edge;
        }
        if (settle > 0) {
          if (c.d < 360) {
            ink = GREEN;
            alpha = (0.25 + 0.5 * (1 - c.d / 360)) * settle + alpha * (1 - settle);
          } else alpha *= 1 - settle * 0.6;
        }
        ctx.globalAlpha = Math.min(alpha, 1) * out;
        ctx.fillStyle = ink;
        ctx.fillText(c.ch, c.x, c.y);
      }
      if (p < 1) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", layout);
    };
    // Runs once per reading.
  }, []);
  return <canvas className="play__field" ref={ref} aria-hidden="true" />;
}

/** The article numbers the reading runs through, two digits, until it locks on the answer. */
function Counter({ total, hit, locked }: { total: number; hit: number; locked: boolean }) {
  const [n, setN] = useState(1);
  useEffect(() => {
    if (locked || !motionFull()) return;
    const id = window.setInterval(() => setN((x) => (x % total) + 1), 34);
    return () => window.clearInterval(id);
  }, [locked, total]);
  return <span className={`hero__try${locked ? " is-hit" : ""}`}>{String(locked ? hit : n).padStart(2, "0")}</span>;
}

/**
 * The answer for the first clause, as a rubber stamp: a double ring, the two article numbers
 * round the top, the status round the bottom, and the verdict on a band across the middle. The
 * ink filter roughens the edges and leaves a few dry spots, as a real stamp does. Confirmed has a
 * solid inner ring; Engine candidate a dashed one.
 */
function Stamp({ g }: { g: Genome }) {
  const b = g.fromBands.find((x) => x.anchor === FIRST)!;
  const status = t(b.checked ? "explore.status.checked" : "explore.status.candidate");
  return (
    <div className={`stamp${b.checked ? " is-checked" : " is-candidate"}`} aria-hidden="true">
      <svg className="stamp__svg" viewBox="0 0 260 260">
        <defs>
          <filter id="bx-stamp-ink" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="4" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -10 0 0 0 6.6" result="dry" />
            <feComposite in="rough" in2="dry" operator="in" />
          </filter>
          <path id="bx-stamp-top" d="M 34,130 A 96,96 0 0 1 226,130" />
          <path id="bx-stamp-bottom" d="M 28,130 A 102,102 0 0 0 232,130" />
        </defs>
        <g className="stamp__ink" filter="url(#bx-stamp-ink)">
          <circle className="stamp__ring stamp__ring--outer" cx="130" cy="130" r="124" />
          <circle className="stamp__ring" cx="130" cy="130" r="115" />
          <circle className="stamp__ring stamp__ring--inner" cx="130" cy="130" r="80" />
          <text className="stamp__arc stamp__top">
            <textPath href="#bx-stamp-top" startOffset="50%" textAnchor="middle">
              {t("explore.play.stampBill", { from: artName(b.anchor) })} → {t("explore.play.stampLaw", { to: artName(b.to) })}
            </textPath>
          </text>
          <text className="stamp__arc stamp__bottom">
            <textPath href="#bx-stamp-bottom" startOffset="50%" textAnchor="middle">
              {status} · {t("explore.brand")}
            </textPath>
          </text>
          <text className="stamp__star" x="28" y="136" textAnchor="middle">★</text>
          <text className="stamp__star" x="232" y="136" textAnchor="middle">★</text>
          <rect className="stamp__band" x="42" y="107" width="176" height="46" />
          <text className="stamp__word" x="130" y="142" textAnchor="middle">
            {t("explore.play.stampMoved")}
          </text>
        </g>
      </svg>
    </div>
  );
}

function Result({ g, play }: { g: Genome; play: Play }) {
  if (play.phase !== "done") return <p className="play__caption play__caption--wait">{t("explore.play.reading")}</p>;
  if (play.side === "to") {
    const b = g.toBands.find((x) => x.anchor === play.anchor)!;
    return (
      <div className="play__result">
        <BigPair g={g} play={play} />
        <div className="play__said">
          <p className="play__caption">
            <strong>{t("explore.play.only", { anchor: artName(b.anchor) })}</strong> <Title of={b.title} />
          </p>
        </div>
      </div>
    );
  }
  const b = g.fromBands.find((x) => x.anchor === play.anchor)!;
  const to = b.to ? g.toBands.find((x) => x.anchor === b.to) : null;
  const trace = traceFor(g.caseId, b.anchor);
  const line =
    b.fate === "none"
      ? t("explore.play.none", { anchor: artName(b.anchor) })
      : b.fate === "kept"
        ? t("explore.play.kept", { anchor: artName(b.anchor) })
        : b.anchor === FIRST
          ? t("explore.play.first", { from: artName(b.anchor), to: artName(b.to) })
          : t("explore.play.moved", { from: artName(b.anchor), to: artName(b.to) });
  return (
    <div className="play__result">
      <BigPair g={g} play={play} />
      <div className="play__said">
        <p className="play__caption">
          <strong>{line}</strong> <Title of={to?.title ?? b.title} />
        </p>
        <div className="play__verdict">
          <p className={`play__status play__status--${b.checked ? "checked" : "candidate"}`}>
            <span className="play__seal" aria-hidden="true" />
            {t(b.checked ? "explore.status.checked" : "explore.status.candidate")}
          </p>
          {trace ? (
            <a className="play__open" href={ROOT_IDS.includes(trace.id) ? hrefOf({ page: "root", id: trace.id }) : hrefOf({ page: "trace", id: trace.id })}>
              {t("explore.play.open")}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type Stage = "idle" | "loading" | "stamp";

export function PlayPage({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const g = useMemo(() => mainGenome(modelOf), [modelOf]);
  const peaks = useMemo(() => (g ? peakLayout(g.fromBands) : []), [g]);
  const [stage, setStage] = useState<Stage>("idle");
  // One thing to press at a time: Start first; the keys open only after the stamp.
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState(0);
  const [play, setPlay] = useState<Play | null>(null);
  const [read, setRead] = useState<Set<string>>(() => new Set());
  const [scanMs, setScanMs] = useState(1000);
  const readout = useRef<HTMLParagraphElement>(null);
  const busy = useRef(false);
  const started = stage === "stamp";

  useEffect(() => {
    document.body.classList.add("is-playing");
    return () => document.body.classList.remove("is-playing");
  }, []);

  if (!g) return <p className="page">{t("explore.missing")}</p>;
  const first = g.fromBands.find((x) => x.anchor === FIRST)!;
  const firstTrace = traceFor(g.caseId, FIRST);
  const peakOf = new Map(peaks.map((k) => [k.anchor, k]));
  const fromOf = new Map(g.fromBands.map((b) => [b.anchor, b]));
  const cell = W / Math.max(g.toBands.length, 1);
  const lawIndex = new Map(g.toBands.map((b, i) => [b.anchor, i]));
  const lawX = (anchor: string) => (lawIndex.get(anchor)! + 0.5) * cell;
  const firstHit = first.to ? lawIndex.get(first.to)! : -1;
  const phrases = [
    t("explore.play.load1", { from: artName(FIRST) }),
    t("explore.play.load2", { n: g.counts.toTotal }),
    t("explore.play.load3"),
    t("explore.play.load4"),
  ];

  const run = async (side: "from" | "to", anchor: string) => {
    if (busy.current) return;
    busy.current = true;
    setPlay({ side, anchor, phase: "rise" });
    await wait(side === "from" ? 300 : 100);
    const ms = side === "from" ? 900 : 300;
    setScanMs(ms);
    setPlay({ side, anchor, phase: "scan" });
    await wait(ms);
    setPlay({ side, anchor, phase: "land" });
    await wait(650);
    setPlay({ side, anchor, phase: "done" });
    setRead((r) => new Set(r).add(`${side}:${anchor}`));
    busy.current = false;
  };

  // The field spreads from the readout; before it is laid out, from the middle of the window.
  const centerOf = () => {
    const r = readout.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 + 20 } : { x: innerWidth / 2, y: innerHeight / 2 };
  };

  const start = async () => {
    setStage("loading");
    for (let i = 0; i < phrases.length; i++) {
      setPhrase(i);
      await wait(PHRASE_MS);
    }
    setStage("stamp");
    setRead((x) => new Set(x).add(`from:${FIRST}`));
  };

  // How far the highlighter runs along the final law: to the landing box, or all the way.
  const scanTo = (() => {
    if (!play) return 0;
    if (play.side === "to") return (lawIndex.get(play.anchor)! + 1) * cell;
    const b = fromOf.get(play.anchor)!;
    return b.to ? (lawIndex.get(b.to)! + 1) * cell : W;
  })();

  const line = (b: FromBand) => {
    const p = peakOf.get(b.anchor)!;
    const top = BASE - p.h;
    if (!b.to) return `M${p.x},${top} L${p.x},${LAW[1] + 70}`;
    const x2 = lawX(b.to);
    return `M${p.x},${top} C${p.x},${top - 70} ${x2},${LAW[1] + 80} ${x2},${LAW[1]}`;
  };

  const mutations = mutationsOf(g.caseId, FIRST);
  const current = play?.side === "from" ? fromOf.get(play.anchor) : null;
  const landed = play?.phase === "land" || play?.phase === "done";
  const onKey = (side: "from" | "to", anchor: string) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      void run(side, anchor);
    }
  };
  const fromRead = [...read].filter((r) => r.startsWith("from:")).length;
  const lineClass = (b: FromBand) => `play__line play__line--${b.fate}${b.checked ? " is-checked" : " is-candidate"}`;
  const q15 = TRACES.find((x) => x.id === ROOT_IDS[0]);
  const c15 = q15 ? passesOf(q15)[0] : undefined;
  const back = () => {
    setOpen(true);
    setStage("idle");
    setPlay({ side: "from", anchor: FIRST, phase: "done" });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className={`play play--${stage}${play ? ` is-${play.phase}` : ""}`}>
      <header className="play__top">
        <a className="play__brand" href={hrefOf({ page: "play" })}>
          <Logo sub={t("explore.play.by")} />
        </a>
        <a className="play__lab" href={hrefOf({ page: "home" })}>
          {t("explore.play.lab")}
        </a>
      </header>

      {stage === "idle" ? (
        <section className="main" aria-live="polite">
          <div className="main__top">
            <div className="main__ask">
              {play ? (
                <Result key={`${play.side}:${play.anchor}:${play.phase === "done"}`} g={g} play={play} />
              ) : (
                <>
                  <h1 className="hero__title">
                    <span>{t("explore.play.headA")}</span> <span className="hero__title-2">{t("explore.play.headB")}</span>
                  </h1>
                  <p className="hero__lede">{t("explore.play.lede")}</p>
                </>
              )}
            </div>
            <p className="main__count" aria-hidden="true">
              <span className="main__n">
                <b className="play__num play__num--bill">{g.counts.total}</b>
                <small>{t("explore.play.billCount")}</small>
              </span>
              <span className="main__arrow">→</span>
              <span className="main__n">
                <b className="play__num play__num--law">{g.counts.toTotal}</b>
                <small>{t("explore.play.lawCount")}</small>
              </span>
            </p>
          </div>

          <div className={`play__stage${open ? " is-open" : " is-waiting"}`}>
            <p className="play__strandname play__strandname--law">
              <i aria-hidden="true" /> {t("explore.play.finalStrand", { n: g.counts.toTotal })}
            </p>
            <svg className="play__svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t("explore.play.stageLabel", { from: g.counts.total, to: g.counts.toTotal })}>
              <g className="play__final">
                {play && play.phase !== "rise" ? (
                  <rect key={`${play.side}:${play.anchor}`} className="play__scan" x={0} y={LAW[0] - 4} width={scanTo} height={LAW[1] - LAW[0] + 8} style={{ "--dur": `${scanMs}ms` } as CSSProperties} />
                ) : null}
                {g.toBands.map((b, i) => {
                  const lit = landed ? (play!.side === "to" ? play!.anchor === b.anchor : current?.to === b.anchor) : false;
                  const linked = g.fromBands.some((f) => f.to === b.anchor && read.has(`from:${f.anchor}`));
                  const pressable = open && b.fate === "new";
                  return (
                    <g
                      key={b.anchor}
                      className={`play__box play__box--${b.fate}${lit ? " is-lit" : ""}${linked ? " is-linked" : ""}`}
                      role={pressable ? "button" : undefined}
                      tabIndex={pressable ? 0 : undefined}
                      aria-label={b.fate === "new" ? t("explore.gene.aria.toNew", { anchor: artName(b.anchor), title: nameOf(b.title) }) : undefined}
                      onClick={pressable ? () => void run("to", b.anchor) : undefined}
                      onKeyDown={pressable ? onKey("to", b.anchor) : undefined}
                    >
                      <rect x={i * cell + 1.5} y={LAW[0]} width={cell - 3} height={LAW[1] - LAW[0]} />
                      <text x={(i + 0.5) * cell} y={(LAW[0] + LAW[1]) / 2 + 3.5} textAnchor="middle" aria-hidden="true">
                        {numOf(b.anchor)}
                      </text>
                      {b.fate === "new" ? (
                        <text className="play__plus" x={(i + 0.5) * cell} y={LAW[1] + 14} textAnchor="middle" aria-hidden="true">
                          +
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>

              {/* Lines already played stay, so the map builds up as one plays. */}
              <g className="play__lines" aria-hidden="true">
                {g.fromBands
                  .filter((b) => read.has(`from:${b.anchor}`) && !(play?.side === "from" && play.anchor === b.anchor))
                  .map((b) => (
                    <path key={b.anchor} className={`${lineClass(b)} is-past`} d={line(b)} />
                  ))}
                {current && landed ? <path className={`${lineClass(current)} is-now`} d={line(current)} pathLength={1} /> : null}
                {current && current.fate === "none" && play?.phase === "done" ? (
                  <g className="play__nomatch">
                    <circle cx={peakOf.get(current.anchor)!.x} cy={LAW[1] + 62} r="7" />
                    <text x={peakOf.get(current.anchor)!.x + (peakOf.get(current.anchor)!.x > W * 0.8 ? -14 : 14)} y={LAW[1] + 66} textAnchor={peakOf.get(current.anchor)!.x > W * 0.8 ? "end" : "start"}>
                      {t("explore.play.noMatch", { n: g.counts.toTotal })}
                    </text>
                  </g>
                ) : null}
              </g>

              <g className="play__peaks">
                <line className="play__baseline" x1="0" x2={W} y1={BASE} y2={BASE} />
                {peaks.map((k) => {
                  const b = fromOf.get(k.anchor)!;
                  const on = play?.side === "from" && play.anchor === k.anchor;
                  const done = read.has(`from:${k.anchor}`);
                  return (
                    <g
                      key={k.anchor}
                      data-anchor={k.anchor}
                      className={`play__peak play__peak--${b.fate}${on ? " is-on" : ""}${done ? " is-read" : ""}${b.checked ? " is-checked" : " is-candidate"}`}
                      role={open ? "button" : undefined}
                      tabIndex={open ? 0 : undefined}
                      aria-label={open ? t("explore.play.keyLabel", { anchor: artName(b.anchor), title: nameOf(b.title) }) : undefined}
                      onClick={open ? () => void run("from", k.anchor) : undefined}
                      onKeyDown={open ? onKey("from", k.anchor) : undefined}
                    >
                      <rect className="play__hit" x={k.x - k.w / 2} y={BASE - PEAK_MAX - 12} width={k.w} height={PEAK_MAX + 40} />
                      <path d={peakPath(k.x, k.h, k.w)} />
                      <text x={k.x} y={BASE + 22} textAnchor="middle" aria-hidden="true">
                        {numOf(k.anchor)}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
            {open ? null : (
              <button type="button" className="play__start" onClick={() => void start()} aria-label={t("explore.play.start")}>
                <span className="play__startlabel">{t("explore.play.start")}</span>
              </button>
            )}
            <p className="play__strandname play__strandname--bill">
              <i aria-hidden="true" /> {t("explore.play.originalStrand", { n: g.counts.total })}
            </p>
          </div>

          <footer className="play__bottom">
            {read.size > 0 ? (
              <ul className="play__legend" aria-label={t("explore.legend.toggle")}>
                <li className="play__lg play__lg--moved">{t("explore.gene.fate.moved")}</li>
                <li className="play__lg play__lg--kept">{t("explore.gene.fate.kept")}</li>
                <li className="play__lg play__lg--none">{t("explore.gene.fate.none")}</li>
                <li className="play__lg play__lg--new">{t("explore.gene.fate.new")}</li>
              </ul>
            ) : (
              <p className="play__prompt">{t(open ? "explore.play.next" : "explore.play.hint")}</p>
            )}
            <p className="play__count">{t("explore.play.count", { n: fromRead, total: g.counts.total })}</p>
          </footer>
        </section>
      ) : null}

      <section className="hero" aria-live="polite" hidden={stage === "idle"}>
        {stage === "loading" ? (
          <div className="hero__reading">
            <p className="hero__scan" ref={readout} aria-hidden="true">
              <span className="hero__from">{numOf(FIRST)}</span>
              <span className="hero__arrow">→</span>
              <Counter total={g.counts.toTotal} hit={firstHit + 1} locked={phrase >= 2} />
            </p>
            <p className="hero__phrase" key={phrase}>
              {phrases[phrase]}
            </p>
          </div>
        ) : null}

        {stage === "stamp" ? (
          <div className="hero__answer">
            <p className="hero__kicker">{t("explore.headline")}</p>
            <Stamp g={g} />
            <h2 className="hero__line">{t("explore.play.first", { from: artName(FIRST), to: artName(first.to) })}</h2>
            <Title of={g.toBands.find((x) => x.anchor === first.to)?.title ?? first.title} className="hero__sub" />
            <div className="hero__links">
              {firstTrace ? (
                <a className="hero__open" href={hrefOf({ page: "root", id: firstTrace.id })}>
                  {t("explore.play.open")}
                </a>
              ) : null}
              <button type="button" className="hero__scroll" onClick={back}>
                {t("explore.play.back")}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {stage === "loading" && motionFull() ? <DataField ms={PHRASE_MS * phrases.length} at={centerOf} /> : null}

      {started ? (
        <>
          <section className="sec" id="play-edits">
            <header className="sec__head">
              <span className="sec__no">{secNo(1)}</span>
              <div>
                <h2 className="sec__title">{t("explore.play.sec1")}</h2>
                <p className="sec__desc">{t("explore.play.mutationsSum", { n: mutations.length })}</p>
              </div>
            </header>
            <ol className="ed" aria-label={t("explore.play.mutationsLabel")}>
              {mutations.map((m, i) => (
                <li key={i}>
                  <Edit from={m.from} to={m.to} />
                </li>
              ))}
            </ol>
          </section>

          {q15 && c15 ? (
            <section className="sec sec--who">
              <header className="sec__head">
                <span className="sec__no">{secNo(2)}</span>
                <div>
                  <h2 className="sec__title">{t("explore.play.sec3")}</h2>
                  <p className="sec__desc">{t("explore.play.sec3Desc")}</p>
                </div>
              </header>
              <Record q={q15} c={c15} model={modelOf(q15.caseId)} />
            </section>
          ) : null}

          {showsTranslations() ? <p className="play__note">{t("explore.translated")}</p> : null}
        </>
      ) : null}
      <p className="play__rotate">{t("explore.play.rotate")}</p>
    </div>
  );
}
