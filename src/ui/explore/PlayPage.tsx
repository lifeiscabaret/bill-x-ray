// The instrument (#/play), 2026-12-04 sixth pass. The front door is the question, a Start button in
// the middle, and the gene board alive underneath: every article of the bill and of the final law
// drifts a little, takes a poke or a drag as a push, passes the ripple to its neighbours and springs
// back where it belongs, until Start opens the board itself for the session (sessionStorage), so a
// trip to the Lab returns to the board, not to the cover. Start does not open on an empty board: the
// session's first reading is Art. 15, already landed, so the pair, the wording the law changed, the
// official text and the card are there the moment the cover leaves. Pressing an article no longer
// throws a card over the board: an X-ray beam sweeps the row the answer must be in, the article it
// finds raises its ring, the thread draws, and the reading settles in the dock under the board with
// the verdict, the wording, the official text, and only that bar's "Open the card" opens the stamped
// specimen card. Counts only, never a score
// (D-012); Confirmed only where two roles checked (D-027). On the English screen the official Korean
// sits under a KOR switch. A phone held upright gets the same board, not a request to turn it: the
// board keeps its one coordinates and scrolls sideways inside its own frame, and the reading lands
// under it, so the X-ray and the threads stay on the articles they belong to.
import { type CSSProperties, type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { ALIGNMENTS, type FromBand, type Genome, mainGenome, mutationOf, sourceUrlOf, traceFor } from "./data";
import { CopyCitation, siteAddress } from "./Cite";
import { GeneIntro, wantsIntro } from "./GeneIntro";
import { Kor } from "./Kor";
import { Logo } from "./Logo";
import { artName, docName } from "./names";
import { ROOT_IDS } from "./RootPage";
import { hrefOf } from "./router";
import { nameOf, showsTranslations, translationOf } from "./translations";
import { Translation } from "./Translated";
import "./play.css";

const W = 1000;
/** The label gutter at the left of the board. */
const X0 = 62;
/** Full-height board, and a shorter one for a phone held sideways. */
interface Board {
  H: number;
  LAW: readonly [number, number];
  BASE: number;
  MIN: number;
  MAX: number;
}
const BOARD: Board = { H: 500, LAW: [76, 118], BASE: 446, MIN: 30, MAX: 270 };
const SHORT_BOARD: Board = { H: 300, LAW: [38, 70], BASE: 268, MIN: 18, MAX: 148 };

/** How the board answers a press: the article lifts, the beam sweeps its row, the answer lands. */
const RISE_MS = 180;
const LAND_MS = 420;
const SCAN_MS = { from: 620, to: 440 } as const;

const numOf = (anchor: string) => anchor.replace(/^제/, "").replace(/조$/, "");
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";

export type Pick = { side: "from" | "to"; anchor: string };

type Phase = "rise" | "scan" | "land" | "done";
type Scan = Pick & { phase: Phase };

/** Peaks grow with the square root of the article's length, so the longest (1,438 characters)
 *  does not flatten the shortest, and never fall below a pressable height. */
export function peakLayout(bands: FromBand[], board: Board = BOARD): { anchor: string; x: number; h: number; w: number }[] {
  const w = W / Math.max(bands.length, 1);
  const top = Math.sqrt(Math.max(...bands.map((b) => b.chars), 1));
  return bands.map((b, i) => ({ anchor: b.anchor, x: (i + 0.5) * w, w, h: board.MIN + (board.MAX - board.MIN) * (Math.sqrt(Math.max(b.chars, 1)) / top) }));
}

/** A smooth bell, as a sequencer draws one base. */
function peakPath(x: number, h: number, w: number, base: number): string {
  const half = w * 0.92;
  const sigma = w * 0.27;
  const pts: string[] = [];
  for (let i = 0; i <= 28; i++) {
    const dx = -half + (2 * half * i) / 28;
    pts.push(`${(x + dx).toFixed(2)},${(base - h * Math.exp(-(dx * dx) / (2 * sigma * sigma))).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
}

/** The changed stretches of a traced clause (only traced clauses have them). */
function mutationsOf(caseId: string, anchor: string): { from: string; to: string }[] {
  const c = ALIGNMENTS.find((x) => x.caseId === caseId)?.clauses.find((x) => x.from.anchor === anchor && x.result === "root_found");
  return (c?.segments ?? []).filter((s) => mutationOf(s) !== null).map((s) => ({ from: s[1].trim(), to: (s[0] === "changed" ? s[2] : s[1]).trim() }));
}

/** The official row the case holds for an article of one version, and the page it came from. */
function recordOf(model: ScanModel | null, ref: Genome["from"], anchor: string): { excerpt: string; url: string | null } {
  const rows = model?.case.evidence.filter((e) => e.documentId === ref.documentId && e.versionId === ref.versionId) ?? [];
  const starts = (a: string) => a === anchor || (a.startsWith(anchor) && !/^[0-9의]/.test(a.slice(anchor.length)));
  const row = rows.find((e) => starts(e.anchor));
  return { excerpt: row?.excerpt ?? "", url: sourceUrlOf(model, ref) };
}

/** Everything one pressed article says, shared by the bar under the board and the card it opens. */
function readPick(g: Genome, pick: Pick) {
  const fromBand = pick.side === "from" ? g.fromBands.find((x) => x.anchor === pick.anchor) : undefined;
  const toBand = pick.side === "to" ? g.toBands.find((x) => x.anchor === pick.anchor) : undefined;
  const band = fromBand ?? toBand;
  if (!band) return null;
  const source = toBand?.fate === "linked" ? g.fromBands.find((x) => x.to === toBand.anchor) : undefined;
  const pair = fromBand ?? source;
  const checked = !!pair?.checked;
  const to = fromBand?.to ? g.toBands.find((x) => x.anchor === fromBand.to) : undefined;
  const title = to?.title ?? (toBand?.title || fromBand?.title || "");
  const line = pair
    ? pair.fate === "none"
      ? t("explore.play.none", { anchor: artName(pair.anchor) })
      : pair.fate === "kept"
        ? t("explore.play.kept", { anchor: artName(pair.anchor) })
        : t("explore.play.moved", { from: artName(pair.anchor), to: artName(pair.to) })
    : t("explore.play.only", { anchor: artName(pick.anchor) });
  const word = !pair ? t("explore.play.stampNew") : pair.fate === "none" ? t("explore.play.stampNone") : pair.fate === "kept" ? t("explore.play.stampSame") : t("explore.play.stampMoved");
  const top = pair
    ? pair.fate === "none"
      ? t("explore.play.stampBill", { from: artName(pair.anchor) })
      : `${t("explore.play.stampBill", { from: artName(pair.anchor) })} → ${t("explore.play.stampLaw", { to: artName(pair.to) })}`
    : t("explore.play.stampLaw", { to: artName(toBand!.anchor) });
  return { fromBand, toBand, band, pair, checked, title, line, word, top, trace: pair ? traceFor(g.caseId, pair.anchor) : null, ref: pick.side === "from" ? g.from : g.to };
}

/**
 * The citation a reporter pastes: the official law's name, what this article did and how sure the
 * record is, the article's title, and the official pages of the bill and of the law.
 */
function citationOf(g: Genome, pick: Pick, model: ScanModel | null, read: NonNullable<ReturnType<typeof readPick>>): string {
  const docOf = (ref: Genome["from"]) => model?.case.documents.find((d) => d.documentId === ref.documentId && d.versionId === ref.versionId);
  const law = docOf(g.to);
  const bill = docOf(g.from);
  const official = (title: string | undefined) => (!title ? "" : showsTranslations() && nameOf(title) !== title ? `${nameOf(title)} (${title})` : title);
  const status = read.checked ? "checked" : "candidate";
  const onLaw = pick.side === "to" || !!read.pair?.to;
  const titleAnchor = pick.side === "to" ? pick.anchor : (read.pair?.to ?? pick.anchor);
  const lines = [
    t("explore.cite.law", { name: official(law?.title), doc: docName(g.to.documentId) }),
    t("explore.cite.result", { pair: read.top, word: read.word, status: t(`explore.status.${status}`), note: t(read.checked ? "explore.play.checkedNote" : "explore.play.candidateNote") }),
  ];
  if (read.title) {
    const where = onLaw ? t("explore.play.stampLaw", { to: artName(titleAnchor) }) : t("explore.play.stampBill", { from: artName(titleAnchor) });
    lines.push(t("explore.cite.article", { anchor: where, title: nameOf(read.title) }));
  }
  const billUrl = sourceUrlOf(model, g.from);
  const lawUrl = sourceUrlOf(model, g.to);
  if (billUrl) lines.push(t("explore.cite.billUrl", { name: official(bill?.title), url: billUrl }));
  if (lawUrl) lines.push(t("explore.cite.lawUrl", { url: lawUrl }));
  lines.push(t("explore.cite.via", { url: siteAddress("#/play") }));
  return lines.join("\n");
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
function BigPair({ g, pick }: { g: Genome; pick: Pick }) {
  if (pick.side === "to") {
    const to = g.toBands.find((x) => x.anchor === pick.anchor)!;
    const src = to.fate === "linked" ? g.fromBands.find((x) => x.to === to.anchor) : undefined;
    if (!src) {
      return (
        <p className="play__big" aria-hidden="true">
          <span className="play__op play__op--new">+</span>
          <span className="play__num play__num--law">{numOf(pick.anchor)}</span>
        </p>
      );
    }
    return (
      <p className="play__big" aria-hidden="true">
        <span className="play__num play__num--bill">{numOf(src.anchor)}</span>
        <span className={`play__op play__op--${src.fate}`}>{src.fate === "kept" ? "=" : "→"}</span>
        <span className="play__num play__num--law">{numOf(to.anchor)}</span>
      </p>
    );
  }
  const b = g.fromBands.find((x) => x.anchor === pick.anchor)!;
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

/**
 * The verdict for one article, as a rubber stamp: a double ring, the two article numbers round the
 * top, the status round the bottom, and the verdict on a band across the middle. The ink filter
 * roughens the edges and leaves a few dry spots, as a real stamp does. Confirmed is pressed in red
 * with a solid inner ring; Engine candidate in graphite with a dashed one, so the eye can tell
 * what a person checked from what the engine proposed.
 */
function Stamp({ top, status, word, checked }: { top: string; status: string; word: string; checked: boolean }) {
  return (
    <div className={`stamp${checked ? " is-checked" : " is-candidate"}`} aria-hidden="true">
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
              {top}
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
            {word}
          </text>
        </g>
      </svg>
    </div>
  );
}

/** The article the board opens on: the one the demo is about, whose words went to Art. 18. */
const FIRST_FROM = "제15조";

/** Art. 15 of the bill, or the first article whose words moved if the case has no Art. 15. */
function firstPickOf(g: Genome | null): Pick | null {
  if (!g) return null;
  const named = g.fromBands.find((b) => b.anchor === FIRST_FROM);
  if (named) return { side: "from", anchor: named.anchor };
  const moved = g.fromBands.find((b) => b.fate === "moved" && b.checked) ?? g.fromBands.find((b) => b.fate === "moved") ?? g.fromBands[0];
  return moved ? { side: "from", anchor: moved.anchor } : null;
}

const STORE_KEY = "billxray.play.v2";

interface Saved {
  read: string[];
  last: Pick | null;
  entered: boolean;
}

function loadSaved(): Saved {
  try {
    const raw = typeof window === "undefined" ? null : window.sessionStorage.getItem(STORE_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    const read = Array.isArray(saved?.read) ? saved.read.filter((s): s is string => typeof s === "string") : [];
    const p = saved?.last;
    const last = p && (p.side === "from" || p.side === "to") && typeof p.anchor === "string" ? p : null;
    return { read, last, entered: !!saved?.entered };
  } catch {
    return { read: [], last: null, entered: false };
  }
}

/** A phone held sideways gets the same board, drawn shorter. */
function useShortBoard(): boolean {
  const query = "(max-height: 560px)";
  const [short, setShort] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = () => setShort(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return short;
}

/** Where each article sits on the board, for the field that moves it. */
interface FieldPos {
  x: number;
  y: number;
  i: number;
}
interface FieldNode extends FieldPos {
  el: SVGGElement;
  /** Magnification under the lens, eased toward its target each frame. */
  s: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  seed: number;
}

/**
 * The board is a strand, not a poster. Before Start it is alive: every box and peak drifts on its
 * own, a poke pushes the articles around the pointer, a drag carries one, the push runs along the
 * row as a ripple, and a spring pulls each one back to where it belongs. Positions are written
 * straight to the nodes, never through React, and nothing moves under reduced motion.
 */
function useGeneField(svgRef: React.RefObject<SVGSVGElement | null>, home: Map<string, FieldPos>, live: boolean) {
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || home.size === 0) return;
    const nodes: FieldNode[] = [];
    for (const el of svg.querySelectorAll<SVGGElement>("[data-field]")) {
      const at = el.dataset.key ? home.get(el.dataset.key) : undefined;
      if (at) nodes.push({ el, ...at, s: 1, px: 0, py: 0, vx: 0, vy: 0, ax: 0, ay: 0, seed: (at.i * 0.7 + el.dataset.key!.length * 0.31) % 6.283 });
    }
    if (nodes.length === 0) return;

    // Start was pressed, or motion is off: every article glides home once, then is left alone.
    if (!live || !motionFull()) {
      for (const n of nodes) {
        n.el.style.transition = live ? "transform 520ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "";
        n.el.style.transform = "translate(0px, 0px)";
      }
      const id = window.setTimeout(() => {
        for (const n of nodes) {
          n.el.style.transition = "";
          n.el.style.transform = "";
        }
      }, 640);
      return () => window.clearTimeout(id);
    }

    const lawRow = nodes.filter((n) => n.el.closest(".play__final"));
    const billRow = nodes.filter((n) => n.el.closest(".play__peaks"));
    const R = 130;
    let pointer: { x: number; y: number } | null = null;
    // The push belongs to a moving hand: it fades a fifth of a second after the pointer stops, and
    // the strand springs back. A resting cursor leaves the articles where they belong.
    let power = 0;
    let grabbed: FieldNode | null = null;
    let origin = { x: 0, y: 0 };
    let held = { x: 0, y: 0 };
    let raf = 0;
    let last = performance.now();

    const toView = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const box = svg.viewBox?.baseVal;
      const w = box && box.width ? box.width : X0 + W;
      const h = box && box.height ? box.height : BOARD.H;
      return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
    };

    const push = (p: { x: number; y: number }, power: number) => {
      for (const n of nodes) {
        const dx = n.x + n.px - p.x;
        const dy = n.y + n.py - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > R) continue;
        const f = (1 - d / R) ** 2 * power;
        n.vx += (dx / d) * f;
        n.vy += (dy / d) * f;
      }
    };

    const down = (e: PointerEvent) => {
      const p = toView(e);
      if (!p) return;
      pointer = p;
      let near: FieldNode | null = null;
      let best = 74;
      for (const n of nodes) {
        const d = Math.hypot(n.x + n.px - p.x, n.y + n.py - p.y);
        if (d < best) {
          best = d;
          near = n;
        }
      }
      if (near) {
        grabbed = near;
        origin = p;
        held = { x: near.px, y: near.py };
        near.vx = 0;
        near.vy = 0;
        try {
          svg.setPointerCapture(e.pointerId);
        } catch {
          // Not every browser grants capture; the drag still works while the pointer stays on the board.
        }
      } else {
        push(p, 4.6);
      }
    };

    const move = (e: PointerEvent) => {
      const p = toView(e);
      if (!p) return;
      pointer = p;
      power = Math.min(power + 0.55, 2.4);
      if (!grabbed) return;
      const nx = clamp(held.x + p.x - origin.x, -70, 70);
      const ny = clamp(held.y + p.y - origin.y, -70, 70);
      grabbed.vx = (nx - grabbed.px) * 0.5;
      grabbed.vy = (ny - grabbed.py) * 0.5;
      grabbed.px = nx;
      grabbed.py = ny;
    };

    const up = (e: PointerEvent) => {
      grabbed = null;
      if (e.pointerType !== "mouse") pointer = null;
    };

    const leave = () => {
      if (!grabbed) pointer = null;
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.667, 2.4);
      last = now;
      for (const n of nodes) {
        n.ax = 0;
        n.ay = 0;
      }
      // A push travels along a row: neighbours pull each other back into line, one step behind.
      for (const row of [lawRow, billRow]) {
        for (let i = 1; i < row.length; i++) {
          const a = row[i - 1]!;
          const b = row[i]!;
          const dx = b.px - a.px;
          const dy = b.py - a.py;
          a.ax += dx * 0.014;
          a.ay += dy * 0.014;
          b.ax -= dx * 0.014;
          b.ay -= dy * 0.014;
        }
      }
      if (pointer && power > 0.02) {
        for (const n of nodes) {
          if (n === grabbed) continue;
          const dx = n.x + n.px - pointer.x;
          const dy = n.y + n.py - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d >= R) continue;
          const f = (1 - d / R) ** 2 * power;
          n.ax += (dx / d) * f;
          n.ay += (dy / d) * f;
        }
        power *= 0.9;
      }
      const k = 0.05;
      const c = 0.1;
      // The lens: under a resting or moving pointer the articles nearest it grow, as under a
      // microscope's eyepiece, and shrink back when it leaves.
      const LENS = 150;
      for (const n of nodes) {
        let target = 1;
        if (pointer) {
          const d = Math.hypot(n.x + n.px - pointer.x, n.y + n.py - pointer.y);
          if (d < LENS) target = 1 + 0.32 * (1 - d / LENS) ** 2;
        }
        n.s += (target - n.s) * Math.min(0.18 * dt, 1);
      }
      for (const n of nodes) {
        if (n === grabbed) {
          n.vx = 0;
          n.vy = 0;
        } else {
          const tx = Math.sin(now * 0.00042 + n.seed) * 2.6;
          const ty = Math.cos(now * 0.0003 + n.seed * 1.7) * 2.1;
          n.vx += (-k * (n.px - tx) - c * n.vx + n.ax) * dt;
          n.vy += (-k * (n.py - ty) - c * n.vy + n.ay) * dt;
          n.px = clamp(n.px + n.vx * dt, -70, 70);
          n.py = clamp(n.py + n.vy * dt, -70, 70);
        }
        n.el.style.transform = `translate(${n.px.toFixed(2)}px, ${n.py.toFixed(2)}px) scale(${n.s.toFixed(3)})`;
      }
      raf = requestAnimationFrame(frame);
    };

    svg.addEventListener("pointerdown", down);
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerup", up);
    svg.addEventListener("pointercancel", up);
    svg.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      svg.removeEventListener("pointerdown", down);
      svg.removeEventListener("pointermove", move);
      svg.removeEventListener("pointerup", up);
      svg.removeEventListener("pointercancel", up);
      svg.removeEventListener("pointerleave", leave);
    };
  }, [svgRef, home, live]);
}

/** The pair in the summary bar: the bill's number, the law's number, and the mark between them.
 *  Until the beam lands, the number it is still looking for counts through the articles. */
function PairChip({ g, scan, spin }: { g: Genome; scan: Scan; spin: string }) {
  const landed = scan.phase === "land" || scan.phase === "done";
  if (scan.side === "to") {
    const source = g.fromBands.find((f) => f.to === scan.anchor);
    if (!source) {
      return (
        <span className="pscan__pair" aria-hidden="true">
          <span className="pscan__op pscan__op--new">+</span>
          <b className={`pscan__num pscan__num--law${landed ? " is-landed" : ""}`}>{landed ? numOf(scan.anchor) : spin}</b>
        </span>
      );
    }
    return (
      <span className="pscan__pair" aria-hidden="true">
        {landed ? <b className="pscan__num">{numOf(source.anchor)}</b> : <b className="pscan__num pscan__num--wait">{spin}</b>}
        <span className={`pscan__op pscan__op--${source.fate}`}>{source.fate === "kept" ? "=" : "→"}</span>
        <b className="pscan__num pscan__num--law">{numOf(scan.anchor)}</b>
      </span>
    );
  }
  const b = g.fromBands.find((x) => x.anchor === scan.anchor);
  if (!b) return null;
  return (
    <span className="pscan__pair" aria-hidden="true">
      <b className="pscan__num">{numOf(b.anchor)}</b>
      {b.fate === "none" ? (
        <span className="pscan__op pscan__op--none" />
      ) : (
        <>
          <span className={`pscan__op pscan__op--${b.fate}`}>{b.fate === "kept" ? "=" : "→"}</span>
          <b className={`pscan__num pscan__num--law${landed ? " is-landed" : " pscan__num--wait"}`}>{landed ? numOf(b.to ?? b.anchor) : spin}</b>
        </>
      )}
    </span>
  );
}

/**
 * The wording change the bar names: how many the record holds, and the shortest of them that is
 * more than a particle, so the line shows a change a reader can see rather than "관해 → 관하여".
 */
function wordingOf(g: Genome, pair: NonNullable<ReturnType<typeof readPick>>["pair"]) {
  if (!pair) return null;
  const edits = mutationsOf(g.caseId, pair.anchor);
  if (edits.length === 0) return null;
  const shown = (edits.filter((e) => e.to.length >= 6).length > 0 ? edits.filter((e) => e.to.length >= 6) : edits).reduce(
    (a, b) => (b.to.length < a.to.length ? b : a),
  );
  return { n: edits.length, from: shown.from, to: shown.to };
}

/** One changed stretch as a proof reads: the bill's words struck, the law's come in. */
function Words({ from, to }: { from: string; to: string }) {
  const nothing = t("explore.ladder.nothing");
  const enFrom = translationOf(from);
  const enTo = translationOf(to);
  const shown = showsTranslations() && enFrom && enTo;
  return (
    <span className="pscan__words" lang={shown ? undefined : "ko"}>
      <del>{shown ? enFrom : from || nothing}</del>
      <span className="pscan__arrow" aria-hidden="true">
        →
      </span>
      <ins>{shown ? enTo : to || nothing}</ins>
    </span>
  );
}

/**
 * The bar under the board, where the X-ray lands: the two numbers, the verdict in one line, the
 * wording the law changed, who checked it, the official text and the single door to the stamped
 * card. It sits in the dock under the board and never covers it.
 */
function ScanBar({
  g,
  scan,
  spin,
  model,
  moreRef,
  onMore,
  onClose,
}: {
  g: Genome;
  scan: Scan;
  spin: string;
  model: ScanModel | null;
  moreRef: React.RefObject<HTMLButtonElement | null>;
  onMore: () => void;
  onClose: () => void;
}) {
  const read = readPick(g, scan);
  const landed = scan.phase === "land" || scan.phase === "done";
  const words = read ? wordingOf(g, read.pair) : null;
  // The official page behind the reading: the final law once the words landed in it, the bill's own
  // page when they did not (there is no law article to open).
  const official = read ? sourceUrlOf(model, read.pair?.to ? g.to : read.ref) : null;
  return (
    <div className={`pscan pscan--${scan.side}${landed ? " is-landed" : ""}`} role="status">
      <PairChip g={g} scan={scan} spin={spin} />
      <div className="pscan__say">
        {read && landed ? (
          <>
            <strong className="pscan__line">{read.line}</strong>
            <span className="pscan__meta">
              {read.title ? <span className="pscan__title">{nameOf(read.title)}</span> : null}
              {words ? (
                <>
                  <span className="pscan__edits">{t("explore.play.wordEdits", { n: words.n })}</span>
                  <Words from={words.from} to={words.to} />
                </>
              ) : null}
            </span>
          </>
        ) : (
          <span className="pscan__reading">{t("explore.play.reading")}</span>
        )}
      </div>
      {read && landed ? (
        <span className={`play__status play__status--${read.checked ? "checked" : "candidate"} pscan__status`}>
          <span className="play__seal" aria-hidden="true" />
          {t(read.checked ? "explore.status.checked" : "explore.status.candidate")}
        </span>
      ) : null}
      {landed && official ? (
        <a className="pscan__text" href={official} target="_blank" rel="noreferrer">
          {t("explore.play.source")}
          <span className="pscan__out" aria-hidden="true">
            ↗
          </span>
        </a>
      ) : null}
      {landed ? (
        <button type="button" className="pscan__more" ref={moreRef} onClick={onMore}>
          {t("explore.play.more")}
        </button>
      ) : null}
      <button type="button" className="pscan__x" onClick={onClose} aria-label={t("explore.play.close")}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/** The specimen card: one article, its stamp, its words, and where to look closer. */
function Detail({
  g,
  pick,
  model,
  onClose,
  onStep,
  closeRef,
}: {
  g: Genome;
  pick: Pick;
  model: ScanModel | null;
  onClose: () => void;
  onStep: (by: -1 | 1) => void;
  closeRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const read = readPick(g, pick);
  if (!read) return null;
  const { pair, checked, title, line, word, top, trace, band, ref } = read;
  const mutations = pair ? mutationsOf(g.caseId, pair.anchor) : [];
  const { excerpt, url } = recordOf(model, ref, band.anchor);
  return (
    <div className="pdetail" role="dialog" aria-modal="true" aria-labelledby="pdetail-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="pdetail__panel">
        <header className="pdetail__top">
          <p className="pdetail__kicker">{pick.side === "from" ? t("explore.play.stampBill", { from: artName(pick.anchor) }) : t("explore.play.stampLaw", { to: artName(pick.anchor) })}</p>
          <button type="button" className="pdetail__close" ref={closeRef} onClick={onClose} aria-label={t("explore.play.close")}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="pdetail__hero">
          <BigPair g={g} pick={pick} />
          <div className="pdetail__stamp">
            <Stamp top={top} status={t(checked ? "explore.status.checked" : "explore.status.candidate")} word={word} checked={checked} />
          </div>
        </div>

        <h2 className="pdetail__line" id="pdetail-title">
          {line}
        </h2>
        {title ? <Title of={title} className="pdetail__title" /> : null}

        <p className={`play__status play__status--${checked ? "checked" : "candidate"} pdetail__status`}>
          <span className="play__seal" aria-hidden="true" />
          {t(checked ? "explore.status.checked" : "explore.status.candidate")}
        </p>
        <p className="pdetail__note">{t(checked ? "explore.play.checkedNote" : "explore.play.candidateNote")}</p>

        {mutations.length > 0 ? (
          <section className="pdetail__sec">
            <h3 className="pdetail__h">{t("explore.play.mutationsLabel")}</h3>
            <ol className="ed ed--detail" aria-label={t("explore.play.mutationsLabel")}>
              {mutations.map((m, i) => (
                <li key={i}>
                  <Edit from={m.from} to={m.to} />
                </li>
              ))}
            </ol>
          </section>
        ) : pair ? (
          <p className="pdetail__empty">{t("explore.play.noWords")}</p>
        ) : (
          <p className="pdetail__empty">{t("explore.gene.newHint")}</p>
        )}

        {excerpt ? (
          <section className="pdetail__sec">
            <h3 className="pdetail__h">{t("explore.play.source")}</h3>
            <Translation of={excerpt} className="pdetail__translation" />
            <Kor block>
              <blockquote className="pdetail__quote" lang="ko">
                {excerpt}
              </blockquote>
            </Kor>
            {url ? (
              <a className="pdetail__ext" href={url} target="_blank" rel="noreferrer">
                {t("explore.check.open")} ↗
              </a>
            ) : null}
          </section>
        ) : null}

        <div className="pdetail__links">
          <CopyCitation text={citationOf(g, pick, model, read)} className="pdetail__cite" />
          {trace ? (
            <a className="pdetail__open" href={ROOT_IDS.includes(trace.id) ? hrefOf({ page: "root", id: trace.id }) : hrefOf({ page: "trace", id: trace.id })}>
              {t("explore.play.open")}
            </a>
          ) : (
            <a className="pdetail__open" href={hrefOf({ page: "genome", anchor: pick.side === "to" ? `to:${pick.anchor}` : pick.anchor })}>
              {t("explore.play.openMap")}
            </a>
          )}
          <a className="pdetail__try" href={hrefOf({ page: "try" })}>
            {t("explore.play.tryOwn")}
          </a>
        </div>

        <nav className="pdetail__walk" aria-label={t("explore.play.walk")}>
          <button type="button" onClick={() => onStep(-1)} aria-label={t("explore.play.prev")}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" onClick={() => onStep(1)} aria-label={t("explore.play.nextArticle")}>
            <span aria-hidden="true">→</span>
          </button>
        </nav>
      </aside>
    </div>
  );
}

export function PlayPage({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const g = useMemo(() => mainGenome(modelOf), [modelOf]);
  const short = useShortBoard();
  const board = short ? SHORT_BOARD : BOARD;
  const peaks = useMemo(() => (g ? peakLayout(g.fromBands, board) : []), [g, board]);
  const cell = W / Math.max(g?.toBands.length ?? 1, 1);
  const first = useMemo(() => firstPickOf(g), [g]);
  const [saved] = useState(loadSaved);
  const [entered, setEntered] = useState(saved.entered);
  // The first visit opens on the helix before the board (GeneIntro); later visits go straight in.
  const [intro, setIntro] = useState(wantsIntro);
  const endIntro = useCallback(() => setIntro(false), []);
  const helix = useMemo(() => {
    const clause = ALIGNMENTS.flatMap((f) => f.clauses).find((c) => c.from.anchor === "제15조" && c.result === "root_found");
    const same = clause?.segments.find((s) => s[0] === "same");
    return same ? [...same[1].replace(/[^가-힣]/g, "")].slice(0, 22) : [];
  }, []);
  const [read, setRead] = useState<Set<string>>(() => new Set(saved.read));
  const [last, setLast] = useState<Pick | null>(saved.last);
  // A board that was left with a reading comes back with it: the same pair, the same bar, the card
  // one press away again. A session that never made one has nothing to bring back.
  const [scan, setScan] = useState<Scan | null>(() => (saved.entered && saved.last ? { ...saved.last, phase: "done" } : null));
  const [spin, setSpin] = useState(1);
  const landed = scan?.phase === "land" || scan?.phase === "done";
  const [detail, setDetail] = useState(false);
  const [hover, setHover] = useState<Pick | null>(null);
  // The sideways hint stays mounted so the board does not jump when it fades, and goes quiet for
  // good once the board has been moved by hand.
  const [nudged, setNudged] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  // A reading started from the keyboard hands the keyboard on to the card's one button.
  const wantMore = useRef(false);
  const model = g ? modelOf(g.caseId) : null;
  const home = useMemo(() => {
    const m = new Map<string, FieldPos>();
    if (!g) return m;
    peaks.forEach((k, i) => m.set(`from:${k.anchor}`, { x: X0 + k.x, y: board.BASE - k.h * 0.55, i }));
    g.toBands.forEach((b, i) => m.set(`to:${b.anchor}`, { x: X0 + (i + 0.5) * cell, y: (board.LAW[0] + board.LAW[1]) / 2, i }));
    return m;
  }, [g, peaks, board, cell]);
  useGeneField(svgRef, home, !entered);

  useEffect(() => {
    document.body.classList.add("is-playing");
    return () => document.body.classList.remove("is-playing");
  }, []);

  // What was opened, and that Start was pressed, stay for the session (a trip to the Lab and back).
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify({ read: [...read], last, entered }));
    } catch {
      // A browser that refuses storage still gets the whole board; it just starts fresh.
    }
  }, [read, last, entered]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // Escape lets go of the reading, unless the card is open and takes the key for itself.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && scan && !detail) setScan(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [scan, detail]);

  // While the beam runs, the number it is looking for counts through the articles, then locks.
  useEffect(() => {
    if (!scan || scan.phase !== "scan" || !g) return;
    const total = Math.max(g.toBands.length, 1);
    const id = window.setInterval(() => setSpin((n) => (n % total) + 1), 55);
    return () => window.clearInterval(id);
  }, [scan, g]);

  const keyOf = (p: Pick) => `${p.side}:${p.anchor}`;
  const setPhase = (p: Pick, phase: Phase) =>
    setScan((s) => (s && s.side === p.side && s.anchor === p.anchor ? { ...s, phase } : s));

  const runScan = (side: Pick["side"], anchor: string, fromKeyboard = false) => {
    const p: Pick = { side, anchor };
    wantMore.current = fromKeyboard;
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
    setDetail(false);
    setLast(p);
    setRead((r) => new Set(r).add(keyOf(p)));
    if (!motionFull()) {
      setScan({ ...p, phase: "done" });
      return;
    }
    setSpin(1);
    setScan({ ...p, phase: "rise" });
    const scanMs = SCAN_MS[side];
    timers.current.push(window.setTimeout(() => setPhase(p, "scan"), RISE_MS));
    timers.current.push(window.setTimeout(() => setPhase(p, "land"), RISE_MS + scanMs));
    timers.current.push(window.setTimeout(() => setPhase(p, "done"), RISE_MS + scanMs + LAND_MS));
  };

  const clearScan = () => setScan(null);

  const closeDetail = () => {
    setDetail(false);
    requestAnimationFrame(() => moreRef.current?.focus());
  };

  const step = (by: -1 | 1) => {
    if (!scan || !g) return;
    const list = scan.side === "to" ? g.toBands : g.fromBands;
    const i = list.findIndex((b) => b.anchor === scan.anchor);
    const next = list[(i + by + list.length) % list.length]!;
    const p: Pick = { side: scan.side, anchor: next.anchor };
    setScan({ ...p, phase: "done" });
    setRead((r) => new Set(r).add(keyOf(p)));
    setLast(p);
  };

  // The card takes the keyboard while it is open: Escape hands the board back, the arrows walk it.
  useEffect(() => {
    if (!detail) return;
    document.body.classList.add("has-sheet");
    return () => document.body.classList.remove("has-sheet");
  }, [detail]);

  useEffect(() => {
    if (!detail) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") closeDetail();
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // `detail` and the reading it walks are the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, scan]);

  useEffect(() => {
    if (detail) closeRef.current?.focus();
  }, [detail]);

  useEffect(() => {
    if (detail || !landed || !wantMore.current) return;
    wantMore.current = false;
    moreRef.current?.focus();
  }, [detail, landed]);

  // A board wider than its frame (a phone held upright) follows the answer: the article the reading
  // landed on is brought to the middle of the frame. A screen that shows the whole board does not
  // scroll, and nothing moves.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !g || !landed || !scan) return;
    const overflow = frame.scrollWidth - frame.clientWidth;
    if (overflow <= 1) return;
    const toIndex = new Map(g.toBands.map((b, i) => [b.anchor, i]));
    const peakX = new Map(peaks.map((k) => [k.anchor, k.x]));
    let x: number | undefined;
    if (scan.side === "from") {
      const to = g.fromBands.find((b) => b.anchor === scan.anchor)?.to;
      x = to && toIndex.has(to) ? X0 + (toIndex.get(to)! + 0.5) * cell : peakX.has(scan.anchor) ? X0 + peakX.get(scan.anchor)! : undefined;
    } else {
      const source = g.fromBands.find((b) => b.to === scan.anchor);
      x = source && peakX.has(source.anchor) ? X0 + peakX.get(source.anchor)! : X0 + (toIndex.get(scan.anchor)! + 0.5) * cell;
    }
    if (x === undefined) return;
    const scale = frame.scrollWidth / (X0 + W);
    const left = clamp(x * scale - frame.clientWidth / 2, 0, overflow);
    frame.scrollTo({ left, behavior: motionFull() ? "smooth" : "auto" });
  }, [landed, scan, g, peaks, cell]);

  if (!g) return <p className="page">{t("explore.missing")}</p>;
  const peakOf = new Map(peaks.map((k) => [k.anchor, k]));
  const fromOf = new Map(g.fromBands.map((b) => [b.anchor, b]));
  const lawIndex = new Map(g.toBands.map((b, i) => [b.anchor, i]));
  const lawX = (anchor: string) => X0 + (lawIndex.get(anchor)! + 0.5) * cell;
  const fromRead = [...read].filter((r) => r.startsWith("from:")).length;
  const tallest = peaks.reduce((m, p, i) => (p.h > peaks[m]!.h ? i : m), 0);
  // A pointer on the board is a preview wherever it rests, including over a reading already landed.
  const active = entered ? (hover ?? scan) : null;

  // Start opens the board on Art. 15 already read: no empty "Press any peak" front, and no beam to
  // wait for, so the pair, the wording and both doors are on screen the moment the cover leaves.
  const enter = () => {
    setEntered(true);
    if (first && read.size === 0 && !last) {
      const p: Pick = first;
      wantMore.current = false;
      setLast(p);
      setRead((r) => new Set(r).add(keyOf(p)));
      setScan({ ...p, phase: "done" });
    }
    // The keyboard goes to the board without moving the page: the cover it replaces sat still.
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  };

  const line = (b: FromBand) => {
    const p = peakOf.get(b.anchor)!;
    const top = board.BASE - p.h;
    const x = X0 + p.x;
    if (!b.to) return "";
    const x2 = lawX(b.to);
    return `M${x},${top} C${x},${top - 70} ${x2},${board.LAW[1] + 84} ${x2},${board.LAW[1]}`;
  };
  const lineClass = (b: FromBand) => `play__line play__line--${b.fate}${b.checked ? " is-checked" : " is-candidate"}`;

  const onKeyPress = (side: Pick["side"], anchor: string) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      runScan(side, anchor, true);
    }
  };

  // What the current reading found, drawn only where it landed.
  const scannedFrom = scan?.side === "from" ? fromOf.get(scan.anchor) : undefined;
  const scannedSources = scan ? (scan.side === "from" ? (scannedFrom ? [scannedFrom] : []) : g.fromBands.filter((b) => b.to === scan.anchor)) : [];
  const scansBill = scan?.side === "to";
  const scanMs = scan ? SCAN_MS[scan.side] : 0;
  const sweepY = scansBill ? board.BASE - board.MAX - 16 : board.LAW[0] - 6;
  const sweepH = scansBill ? board.MAX + 52 : board.LAW[1] - board.LAW[0] + 12;
  const foundAnchor = !scan ? null : scan.side === "from" ? (scannedFrom?.to ?? null) : scan.anchor;
  const foundIndex = foundAnchor ? lawIndex.get(foundAnchor) : undefined;

  const tip = entered ? hover : null;
  const tipBand = tip ? (tip.side === "from" ? fromOf.get(tip.anchor) : g.toBands.find((b) => b.anchor === tip.anchor)) : null;
  const tipPos = (() => {
    if (!tip) return null;
    if (tip.side === "from") {
      const p = peakOf.get(tip.anchor)!;
      return { left: `${((X0 + p.x) / (X0 + W)) * 100}%`, top: `${((board.BASE - p.h - 16) / board.H) * 100}%` };
    }
    const i = lawIndex.get(tip.anchor)!;
    return { left: `${((X0 + (i + 0.5) * cell) / (X0 + W)) * 100}%`, top: `${((board.LAW[0] - 10) / board.H) * 100}%` };
  })();
  const tipFate = tipBand ? (tip!.side === "to" ? t((tipBand as (typeof g.toBands)[number]).fate === "new" ? "explore.gene.fate.new" : "explore.gene.fate.linked") : t(`explore.gene.fate.${(tipBand as FromBand).fate}`)) : "";
  const tipTitle = tipBand ? nameOf(tipBand.title) : "";

  return (
    <div className={`play${entered ? " is-entered" : " is-cover"}${scan ? ` is-${scan.phase}` : ""}${detail ? " is-detail" : ""}`}>
      <header className="play__top">
        <a className="play__brand" href={hrefOf({ page: "play" })}>
          <Logo sub={t("explore.play.by")} />
        </a>
        <a className="play__try" href={hrefOf({ page: "try" })}>
          {t("explore.play.tryOwn")}
        </a>
        <a className="play__lab" href={hrefOf({ page: "home" })}>
          {t("explore.play.lab")}
        </a>
      </header>

      <main className="play__main" ref={mainRef} tabIndex={-1}>
        <div className="play__intro">
          <p className="play__kicker">
            <span className="play__kicker-mark" aria-hidden="true" />
            {t("explore.play.kicker")}
          </p>
          <h1 className="play__hero">
            <span>{t("explore.play.heroA")} </span>
            <span className="play__hero-word">{t("explore.play.heroWord")}</span>
            <span>{t("explore.play.heroB")}</span>
          </h1>
          <p className="play__subtitle">{t("explore.play.subtitle")}</p>
          <p className="play__scale" aria-hidden="true">
            {g.counts.total} <span>→</span> {g.counts.toTotal}
          </p>
        </div>

        <div
          className="play__stage"
          ref={stageRef}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            glow.current?.style.setProperty("--x", `${e.clientX - r.left}px`);
            glow.current?.style.setProperty("--y", `${e.clientY - r.top}px`);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <div className="play__glow" ref={glow} aria-hidden="true" />
          <div
            className="play__frame"
            ref={frameRef}
            onScroll={(e) => {
              if (!nudged && e.currentTarget.scrollLeft > 8) setNudged(true);
            }}
          >
            <div className="play__board">
              <svg
            className="play__svg"
            ref={svgRef}
            viewBox={`0 0 ${X0 + W} ${board.H}`}
            role="group"
            aria-label={t("explore.play.stageLabel", { from: g.counts.total, to: g.counts.toTotal })}
          >
            <defs>
              <linearGradient id="bx-hover-law" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#10b981" />
                <stop offset="1" stopColor="#047857" />
              </linearGradient>
              <linearGradient id="bx-beam" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#10b981" stopOpacity="0" />
                <stop offset="0.72" stopColor="#34d399" stopOpacity="0.06" />
                <stop offset="0.94" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="1" stopColor="#047857" stopOpacity="0.5" />
              </linearGradient>
              <filter id="bx-beam-soft" x="-4%" y="-30%" width="108%" height="160%">
                <feGaussianBlur stdDeviation="3.5" />
              </filter>
              <linearGradient id="bx-beam-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.16" stopColor="#fff" stopOpacity="1" />
                <stop offset="0.84" stopColor="#fff" stopOpacity="1" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <mask id="bx-beam-mask" maskUnits="userSpaceOnUse" x={X0} y={sweepY} width={W} height={sweepH}>
                <rect x={X0} y={sweepY} width={W} height={sweepH} fill="url(#bx-beam-fade)" />
              </mask>
            </defs>

            <g className="play__axis" aria-hidden="true">
              <text className="play__rowlabel" x="0" y={board.LAW[0] + (board.LAW[1] - board.LAW[0]) / 2 + 3}>
                {t("explore.play.rowLaw", { n: g.counts.toTotal })}
              </text>
              <text className="play__rowlabel" x="0" y={board.BASE - 8}>
                {t("explore.play.rowBill", { n: g.counts.total })}
              </text>
            </g>

            <g className="play__final">
              {g.toBands.map((b, i) => {
                const lit = active?.side === "to" && active.anchor === b.anchor;
                const linked = active?.side === "from" && fromOf.get(active.anchor)?.to === b.anchor;
                const found = landed && foundAnchor === b.anchor;
                const probing = !scansBill && scan?.phase === "scan";
                return (
                  <g
                    key={b.anchor}
                    data-key={`to:${b.anchor}`}
                    data-field=""
                    className={`play__box play__box--${b.fate}${lit ? " is-hover" : ""}${linked ? " is-linked" : ""}${found ? " is-found" : ""}${probing ? " is-probed" : ""}`}
                    role={entered ? "button" : undefined}
                    tabIndex={entered ? 0 : undefined}
                    aria-label={entered ? t(b.fate === "new" ? "explore.gene.aria.toNew" : "explore.gene.aria.toLinked", {
                      anchor: artName(b.anchor),
                      title: nameOf(b.title),
                      from: b.from.map(artName).join(", "),
                    }) : undefined}
                    style={{ "--i": i, "--delay": `${(i * scanMs) / Math.max(g.toBands.length, 1)}ms` } as CSSProperties}
                    onPointerEnter={entered ? () => setHover({ side: "to", anchor: b.anchor }) : undefined}
                    onFocus={entered ? () => setHover({ side: "to", anchor: b.anchor }) : undefined}
                    onBlur={entered ? () => setHover(null) : undefined}
                    onClick={entered ? () => runScan("to", b.anchor) : undefined}
                    onKeyDown={entered ? onKeyPress("to", b.anchor) : undefined}
                  >
                    <rect x={X0 + i * cell + 1.5} y={board.LAW[0]} width={cell - 3} height={board.LAW[1] - board.LAW[0]} />
                    <text x={X0 + (i + 0.5) * cell} y={(board.LAW[0] + board.LAW[1]) / 2 + 3.5} textAnchor="middle" aria-hidden="true">
                      {numOf(b.anchor)}
                    </text>
                    {b.fate === "new" ? (
                      <text className="play__plus" x={X0 + (i + 0.5) * cell} y={board.LAW[1] + 13} textAnchor="middle" aria-hidden="true">
                        +
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>

            {/* The X-ray: a soft beam running along the row the answer must be in, held under reduced motion. */}
            {scan?.phase === "scan" && motionFull() ? (
              <g className={`play__beam play__beam--${scan.side}`} aria-hidden="true" mask="url(#bx-beam-mask)" style={{ "--dur": `${scanMs}ms` } as CSSProperties}>
                <rect className="play__beam-fill" x={X0} y={sweepY} width={W} height={sweepH} filter="url(#bx-beam-soft)" />
                <line className="play__beam-edge" x1={X0 + W} x2={X0 + W} y1={sweepY} y2={sweepY + sweepH} />
              </g>
            ) : null}

            {/* Threads: the ones already opened stay, the reading's own draws itself. */}
            <g className="play__lines" aria-hidden="true">
              {g.fromBands
                .filter((b) => b.to && read.has(`from:${b.anchor}`) && !(scannedSources.length > 0 && scannedSources[0]!.anchor === b.anchor))
                .map((b) => (
                  <path key={b.anchor} className={`${lineClass(b)} is-past`} d={line(b)} />
                ))}
              {tip && tip.side === "from" && fromOf.get(tip.anchor)?.to ? (
                <path className={`${lineClass(fromOf.get(tip.anchor)!)} is-hover`} d={line(fromOf.get(tip.anchor)!)} pathLength={1} />
              ) : null}
              {scan && landed
                ? scannedSources.map((b) =>
                    b.to ? <path key={`scan-${b.anchor}`} className={`${lineClass(b)} is-now`} d={line(b)} pathLength={1} /> : null,
                  )
                : null}
              {last && last.side === "from" && fromOf.get(last.anchor)?.to && !scan ? (
                <path className={`${lineClass(fromOf.get(last.anchor)!)} is-last`} d={line(fromOf.get(last.anchor)!)} />
              ) : null}
            </g>

            <g className="play__peaks">
              {peaks.map((k, i) => {
                const b = fromOf.get(k.anchor)!;
                const on = active?.side === "from" && active.anchor === k.anchor;
                const done = read.has(`from:${k.anchor}`);
                const found = landed && !scansBill && scannedSources[0]?.anchor === k.anchor;
                const probing = scan?.phase === "scan" && scansBill;
                return (
                  <g
                    key={k.anchor}
                    data-key={`from:${k.anchor}`}
                    data-field=""
                    className={`play__peak play__peak--${b.fate}${on ? " is-hover" : ""}${done ? " is-read" : ""}${found ? " is-found" : ""}${last?.side === "from" && last.anchor === k.anchor ? " is-last" : ""}${b.checked ? " is-checked" : " is-candidate"}${probing ? " is-probed" : ""}`}
                    role={entered ? "button" : undefined}
                    tabIndex={entered ? 0 : undefined}
                    aria-label={entered ? t("explore.play.keyLabel", { anchor: artName(b.anchor), title: nameOf(b.title) }) : undefined}
                    style={{ "--i": i, "--delay": `${(i * scanMs) / Math.max(peaks.length, 1)}ms` } as CSSProperties}
                    onPointerEnter={entered ? () => setHover({ side: "from", anchor: k.anchor }) : undefined}
                    onFocus={entered ? () => setHover({ side: "from", anchor: k.anchor }) : undefined}
                    onBlur={entered ? () => setHover(null) : undefined}
                    onClick={entered ? () => runScan("from", k.anchor) : undefined}
                    onKeyDown={entered ? onKeyPress("from", k.anchor) : undefined}
                  >
                    <rect className="play__hit" x={X0 + k.x - k.w / 2} y={board.BASE - board.MAX - 14} width={k.w} height={board.MAX + 44} />
                    <path d={peakPath(X0 + k.x, k.h, k.w, board.BASE)} />
                    <text x={X0 + k.x} y={board.BASE + 22} textAnchor="middle" aria-hidden="true">
                      {numOf(k.anchor)}
                    </text>
                    {entered && read.size === 0 && !scan && i === tallest ? <circle className="play__beckon" cx={X0 + k.x} cy={board.BASE - k.h + 8} r="5" /> : null}
                  </g>
                );
              })}
            </g>

            {/* What the beam found, ringed where it sits. */}
            {landed && foundIndex !== undefined ? (
              <rect
                className="play__ring"
                x={X0 + foundIndex * cell - 1}
                y={board.LAW[0] - 3.5}
                width={cell + 2}
                height={board.LAW[1] - board.LAW[0] + 7}
                rx={6}
                aria-hidden="true"
              />
            ) : null}

            <line className="play__baseline" x1={X0} x2={X0 + W} y1={board.BASE} y2={board.BASE} />
          </svg>

          {tip && tipBand && tipPos ? (
            <div className="play__tip" style={tipPos} aria-hidden="true">
              <b>{artName(tipBand.anchor)}</b>
              <span className="play__tip-title">{tipTitle}</span>
              <span className="play__tip-fate">{tipFate}</span>
            </div>
          ) : null}
            </div>
          </div>

          {!entered ? (
            <div className="play__cover">
              <button type="button" className="play__start" onClick={enter}>
                <span className="play__startlabel">{t("explore.play.start")}</span>
              </button>
              <p className="play__hint">{t("explore.play.hint")}</p>
            </div>
          ) : null}

          {/* The dock under the board: the reading lands here, never over the board it just read. */}
          <div className="play__dock">
            {scan ? (
              <ScanBar
                g={g}
                scan={scan}
                spin={String(spin).padStart(2, "0")}
                model={model}
                moreRef={moreRef}
                onMore={() => setDetail(true)}
                onClose={clearScan}
              />
            ) : null}
            <p className={`play__swipe${nudged ? " is-gone" : ""}`}>
              <span aria-hidden="true">↔</span> {t("explore.play.swipe", { n: g.counts.total })}
            </p>
            {entered && !scan && read.size === 0 ? <p className="play__dockhint">{t("explore.play.next")}</p> : null}
          </div>
        </div>

        <footer className="play__foot">
          <ul className="play__legend" aria-label={t("explore.legend.toggle")}>
            <li className="play__lg play__lg--moved">{t("explore.gene.fate.moved")}</li>
            <li className="play__lg play__lg--kept">{t("explore.gene.fate.kept")}</li>
            <li className="play__lg play__lg--none">{t("explore.gene.fate.none")}</li>
            <li className="play__lg play__lg--new">{t("explore.gene.fate.new")}</li>
          </ul>
          <p className="play__count">{t("explore.play.count", { n: fromRead, total: g.counts.total })}</p>
        </footer>
      </main>

      {detail && scan ? (
        <Detail key={keyOf(scan)} g={g} pick={scan} model={model} onClose={closeDetail} onStep={step} closeRef={closeRef} />
      ) : null}
      {intro && !entered ? <GeneIntro syllables={helix} onDone={endIntro} /> : null}
    </div>
  );
}
