// The instrument (#/play), 2026-12-03 fourth pass. The board is the front door: the 41 articles of
// the original bill as peaks under the 44 articles of the final law, both drawn at once and both
// pressable. There is no demo to sit through: point at a peak and its thread comes alive, press it
// and the article opens on a specimen card where the rubber stamp, the verdict, the word-by-word
// edits and the official text belong to that article alone. What the reader has opened stays for
// the session (sessionStorage), so a trip to the Lab and back returns to the same board, not to a
// fresh cover. Counts only, never a score (D-012); Confirmed only where two roles checked (D-027).
// On the English screen the official Korean sits under a KOR switch.
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { ALIGNMENTS, type FromBand, type Genome, mainGenome, mutationOf, sourceUrlOf, traceFor } from "./data";
import { Kor } from "./Kor";
import { Logo } from "./Logo";
import { artName } from "./names";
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

const numOf = (anchor: string) => anchor.replace(/^제/, "").replace(/조$/, "");

export type Pick = { side: "from" | "to"; anchor: string };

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

const STORE_KEY = "billxray.play.v2";

interface Saved {
  read: string[];
  last: Pick | null;
}

function loadSaved(): Saved {
  try {
    const raw = typeof window === "undefined" ? null : window.sessionStorage.getItem(STORE_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    const read = Array.isArray(saved?.read) ? saved.read.filter((s): s is string => typeof s === "string") : [];
    const p = saved?.last;
    const last = p && (p.side === "from" || p.side === "to") && typeof p.anchor === "string" ? p : null;
    return { read, last };
  } catch {
    return { read: [], last: null };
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
  const fromBand = pick.side === "from" ? g.fromBands.find((x) => x.anchor === pick.anchor) : undefined;
  const toBand = pick.side === "to" ? g.toBands.find((x) => x.anchor === pick.anchor) : undefined;
  const band = fromBand ?? toBand;
  if (!band) return null;
  const ref = pick.side === "from" ? g.from : g.to;
  const source = toBand?.fate === "linked" ? g.fromBands.find((x) => x.to === toBand.anchor) : undefined;
  const pair = fromBand ?? source;
  const checked = !!pair?.checked;
  const status = t(checked ? "explore.status.checked" : "explore.status.candidate");
  const to = fromBand?.to ? g.toBands.find((x) => x.anchor === fromBand.to) : undefined;
  const title = to?.title ?? (toBand?.title || fromBand?.title || "");
  const mutations = pair ? mutationsOf(g.caseId, pair.anchor) : [];
  const { excerpt, url } = recordOf(model, ref, band.anchor);
  const trace = pair ? traceFor(g.caseId, pair.anchor) : null;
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
            <Stamp top={top} status={status} word={word} checked={checked} />
          </div>
        </div>

        <h2 className="pdetail__line" id="pdetail-title">
          {line}
        </h2>
        {title ? <Title of={title} className="pdetail__title" /> : null}

        <p className={`play__status play__status--${checked ? "checked" : "candidate"} pdetail__status`}>
          <span className="play__seal" aria-hidden="true" />
          {status}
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
          {trace ? (
            <a className="pdetail__open" href={ROOT_IDS.includes(trace.id) ? hrefOf({ page: "root", id: trace.id }) : hrefOf({ page: "trace", id: trace.id })}>
              {t("explore.play.open")}
            </a>
          ) : (
            <a className="pdetail__open" href={hrefOf({ page: "genome", anchor: pick.side === "to" ? `to:${pick.anchor}` : pick.anchor })}>
              {t("explore.play.openMap")}
            </a>
          )}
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
  const [saved] = useState(loadSaved);
  const [read, setRead] = useState<Set<string>>(() => new Set(saved.read));
  const [last, setLast] = useState<Pick | null>(saved.last);
  const [open, setOpen] = useState<Pick | null>(null);
  const [hover, setHover] = useState<Pick | null>(null);
  const glow = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const model = g ? modelOf(g.caseId) : null;

  useEffect(() => {
    document.body.classList.add("is-playing");
    return () => document.body.classList.remove("is-playing");
  }, []);

  // What was opened stays for the session (a trip to the Lab and back).
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify({ read: [...read], last }));
    } catch {
      // A browser that refuses storage still gets the whole board; it just starts fresh.
    }
  }, [read, last]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("has-sheet");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("has-sheet");
    };
    // `open` and the board it reads are the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!g) return <p className="page">{t("explore.missing")}</p>;
  const peakOf = new Map(peaks.map((k) => [k.anchor, k]));
  const fromOf = new Map(g.fromBands.map((b) => [b.anchor, b]));
  const lawIndex = new Map(g.toBands.map((b, i) => [b.anchor, i]));
  const cell = W / Math.max(g.toBands.length, 1);
  const lawX = (anchor: string) => X0 + (lawIndex.get(anchor)! + 0.5) * cell;
  const fromRead = [...read].filter((r) => r.startsWith("from:")).length;
  const ordered = open?.side === "to" ? g.toBands : g.fromBands;
  const tallest = peaks.reduce((m, p, i) => (p.h > peaks[m]!.h ? i : m), 0);

  const keyOf = (p: Pick) => `${p.side}:${p.anchor}`;
  const line = (b: FromBand) => {
    const p = peakOf.get(b.anchor)!;
    const top = board.BASE - p.h;
    const x = X0 + p.x;
    if (!b.to) return "";
    const x2 = lawX(b.to);
    return `M${x},${top} C${x},${top - 70} ${x2},${board.LAW[1] + 84} ${x2},${board.LAW[1]}`;
  };
  const lineClass = (b: FromBand) => `play__line play__line--${b.fate}${b.checked ? " is-checked" : " is-candidate"}`;

  const pickArticle = (side: Pick["side"], anchor: string) => {
    const p = { side, anchor };
    setOpen(p);
    setLast(p);
    setRead((r) => new Set(r).add(keyOf(p)));
  };
  const close = () => {
    const was = open;
    setOpen(null);
    if (was) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-key="${keyOf(was)}"]`)?.focus());
  };
  const step = (by: -1 | 1) => {
    if (!open) return;
    const i = ordered.findIndex((b) => b.anchor === open.anchor);
    const next = ordered[(i + by + ordered.length) % ordered.length]!;
    setOpen({ side: open.side, anchor: next.anchor });
    setRead((r) => new Set(r).add(keyOf({ side: open.side, anchor: next.anchor })));
    setLast({ side: open.side, anchor: next.anchor });
  };
  const onKey = (side: Pick["side"], anchor: string) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pickArticle(side, anchor);
    }
  };

  const tip = hover;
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
    <div className={`play${open ? " is-detail" : ""}`}>
      <header className="play__top">
        <a className="play__brand" href={hrefOf({ page: "play" })}>
          <Logo sub={t("explore.play.by")} />
        </a>
        <a className="play__lab" href={hrefOf({ page: "home" })}>
          {t("explore.play.lab")}
        </a>
      </header>

      <main className="play__main">
        <div className="play__intro">
          <h1 className="play__hero">
            <span>{t("explore.play.heroA")} </span>
            <span className="play__hero-word">{t("explore.play.heroWord")}</span>
            <span>{t("explore.play.heroB")}</span>
          </h1>
          <p className="play__scale" aria-hidden="true">
            {g.counts.total} <span>→</span> {g.counts.toTotal}
          </p>
        </div>

        <div
          className="play__stage"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            glow.current?.style.setProperty("--x", `${e.clientX - r.left}px`);
            glow.current?.style.setProperty("--y", `${e.clientY - r.top}px`);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <div className="play__glow" ref={glow} aria-hidden="true" />
          <svg
            className="play__svg"
            viewBox={`0 0 ${X0 + W} ${board.H}`}
            role="group"
            aria-label={t("explore.play.stageLabel", { from: g.counts.total, to: g.counts.toTotal })}
          >
            <defs>
              <linearGradient id="bx-hover-law" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#10b981" />
                <stop offset="1" stopColor="#047857" />
              </linearGradient>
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
                const lit = hover?.side === "to" && hover.anchor === b.anchor;
                const linked = hover?.side === "from" && fromOf.get(hover.anchor)?.to === b.anchor;
                return (
                  <g
                    key={b.anchor}
                    data-key={`to:${b.anchor}`}
                    className={`play__box play__box--${b.fate}${lit ? " is-hover" : ""}${linked ? " is-linked" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={t(b.fate === "new" ? "explore.gene.aria.toNew" : "explore.gene.aria.toLinked", {
                      anchor: artName(b.anchor),
                      title: nameOf(b.title),
                      from: b.from.map(artName).join(", "),
                    })}
                    style={{ "--i": i } as CSSProperties}
                    onPointerEnter={() => setHover({ side: "to", anchor: b.anchor })}
                    onFocus={() => setHover({ side: "to", anchor: b.anchor })}
                    onBlur={() => setHover(null)}
                    onClick={() => pickArticle("to", b.anchor)}
                    onKeyDown={onKey("to", b.anchor)}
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

            {/* Threads: the ones already opened stay, the one under the pointer draws itself. */}
            <g className="play__lines" aria-hidden="true">
              {g.fromBands
                .filter((b) => b.to && read.has(`from:${b.anchor}`) && !(hover?.side === "from" && hover.anchor === b.anchor))
                .map((b) => (
                  <path key={b.anchor} className={`${lineClass(b)} is-past`} d={line(b)} />
                ))}
              {hover?.side === "from" && fromOf.get(hover.anchor)?.to ? (
                <path className={`${lineClass(fromOf.get(hover.anchor)!)} is-hover`} d={line(fromOf.get(hover.anchor)!)} pathLength={1} />
              ) : null}
              {last && last.side === "from" && fromOf.get(last.anchor)?.to && !open ? (
                <path className={`${lineClass(fromOf.get(last.anchor)!)} is-last`} d={line(fromOf.get(last.anchor)!)} />
              ) : null}
            </g>

            <g className="play__peaks">
              {peaks.map((k, i) => {
                const b = fromOf.get(k.anchor)!;
                const on = hover?.side === "from" && hover.anchor === k.anchor;
                const done = read.has(`from:${k.anchor}`);
                return (
                  <g
                    key={k.anchor}
                    data-key={`from:${k.anchor}`}
                    className={`play__peak play__peak--${b.fate}${on ? " is-hover" : ""}${done ? " is-read" : ""}${last?.side === "from" && last.anchor === k.anchor ? " is-last" : ""}${b.checked ? " is-checked" : " is-candidate"}`}
                    role="button"
                    tabIndex={0}
                    aria-label={t("explore.play.keyLabel", { anchor: artName(b.anchor), title: nameOf(b.title) })}
                    style={{ "--i": i } as CSSProperties}
                    onPointerEnter={() => setHover({ side: "from", anchor: k.anchor })}
                    onFocus={() => setHover({ side: "from", anchor: k.anchor })}
                    onBlur={() => setHover(null)}
                    onClick={() => pickArticle("from", k.anchor)}
                    onKeyDown={onKey("from", k.anchor)}
                  >
                    <rect className="play__hit" x={X0 + k.x - k.w / 2} y={board.BASE - board.MAX - 14} width={k.w} height={board.MAX + 44} />
                    <path d={peakPath(X0 + k.x, k.h, k.w, board.BASE)} />
                    <text x={X0 + k.x} y={board.BASE + 22} textAnchor="middle" aria-hidden="true">
                      {numOf(k.anchor)}
                    </text>
                    {read.size === 0 && !open && i === tallest ? (
                      <circle className="play__beckon" cx={X0 + k.x} cy={board.BASE - k.h + 8} r="5" />
                    ) : null}
                  </g>
                );
              })}
            </g>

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

      {open ? (
        <Detail
          key={keyOf(open)}
          g={g}
          pick={open}
          model={model}
          onClose={close}
          onStep={step}
          closeRef={closeRef}
        />
      ) : null}
      <p className="play__rotate">{t("explore.play.rotate")}</p>
      <a className="play__rotate-lab" href={hrefOf({ page: "home" })}>
        {t("explore.play.rotateLab")}
      </a>
    </div>
  );
}
