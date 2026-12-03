// The instrument (prototype, 2026-12-02): one Start button, then the original bill as keys.
// Pressing a key plays what the engine found for that article: the scan beam crosses the
// final law and stops where the same words continue, or crosses it and finds nothing. Counts
// only, never a score (D-012); Confirmed only where two roles checked (D-027).
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { ALIGNMENTS, type FromBand, type Genome, mainGenome, mutationOf, traceFor, type ToBand } from "./data";
import { artName } from "./names";
import { hrefOf } from "./router";
import { nameOf, showsTranslations, translationOf } from "./translations";
import "./play.css";

const W = 1000;
const H = 470;
const TOP = [34, 62] as const;
const KEYS = [306, 434] as const;
const FIRST = "제15조";

const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, motionFull() ? ms : 0));

/** Keys grow with the square root of their length (a long article reads wider without
 *  squeezing the short ones) and never fall below a tappable minimum. */
export function keyLayout(bands: FromBand[]): { anchor: string; a: number; b: number }[] {
  const gap = 3;
  const roots = bands.map((b) => Math.sqrt(Math.max(b.chars, 1)));
  const floor = Math.max(...roots, 1) * 0.35;
  const weights = roots.map((r) => Math.max(r, floor));
  const total = weights.reduce((n, w) => n + w, 0);
  const room = W - gap * (bands.length - 1);
  let x = 0;
  return bands.map((b, i) => {
    const w = (weights[i]! / total) * room;
    const k = { anchor: b.anchor, a: x, b: x + w };
    x += w + gap;
    return k;
  });
}

type Phase = "idle" | "rise" | "scan" | "land" | "done";
interface Play {
  side: "from" | "to";
  anchor: string;
  phase: Phase;
}

/** The changed stretches of a traced clause, for the mutation flash (only traced clauses have them). */
function mutationsOf(caseId: string, anchor: string): { from: string; to: string }[] {
  const c = ALIGNMENTS.find((x) => x.caseId === caseId)?.clauses.find((x) => x.from.anchor === anchor && x.result === "root_found");
  return (c?.segments ?? []).filter((s) => mutationOf(s) !== null).map((s) => ({ from: s[1].trim(), to: (s[0] === "changed" ? s[2] : s[1]).trim() }));
}

/**
 * One changed stretch: the aligned words as the official texts write them (marked Korean), and on
 * the English screen the team's English under them, labelled "Translation" (D-035). "(nothing)"
 * in place of a side is the page's own words.
 */
function MutationChip({ from, to }: { from: string; to: string }) {
  const nothing = t("explore.ladder.nothing");
  const side = (s: string) => (s ? translationOf(s) : nothing);
  const enFrom = side(from);
  const enTo = side(to);
  return (
    <>
      <span className="play__mut-ko">
        <del lang={from ? "ko" : undefined}>{from || nothing}</del> <span aria-hidden="true">→</span> <ins lang={to ? "ko" : undefined}>{to || nothing}</ins>
      </span>
      {enFrom && enTo ? (
        <span className="play__mut-en">
          <span className="play__mut-label">{t("panel.translation")}</span> <span className="play__mut-from">{enFrom}</span> <span aria-hidden="true">→</span>{" "}
          <span className="play__mut-to">{enTo}</span>
        </span>
      ) : null}
    </>
  );
}

/** An article title in the reader's language (D-035); as written, marked Korean, when the table has none. */
function Title({ of }: { of: string }) {
  const shown = nameOf(of);
  return (
    <span className="play__title" lang={shown === of ? "ko" : undefined}>
      {shown}
    </span>
  );
}

function Caption({ g, play }: { g: Genome; play: Play }) {
  if (play.phase !== "done") return <p className="play__caption play__caption--wait">{t("explore.play.reading")}</p>;
  if (play.side === "to") {
    const b = g.toBands.find((x) => x.anchor === play.anchor)!;
    return (
      <p className="play__caption">
        <strong>{t("explore.play.only", { anchor: artName(b.anchor) })}</strong> <Title of={b.title} />
      </p>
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
    <p className="play__caption">
      <strong>{line}</strong> <Title of={to?.title ?? b.title} />
      <span className={`play__status play__status--${b.checked ? "checked" : "candidate"}`}>{t(b.checked ? "explore.status.checked" : "explore.status.candidate")}</span>
      <a className="play__open" href={trace ? hrefOf({ page: "trace", id: trace.id }) : hrefOf({ page: "genome", anchor: b.anchor })}>
        {t("explore.play.open")}
      </a>
    </p>
  );
}

export function PlayPage({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const g = useMemo(() => mainGenome(modelOf), [modelOf]);
  const keys = useMemo(() => (g ? keyLayout(g.fromBands) : []), [g]);
  const [started, setStarted] = useState(false);
  const [play, setPlay] = useState<Play | null>(null);
  const [read, setRead] = useState<Set<string>>(() => new Set());
  const [scanMs, setScanMs] = useState(1000);
  const busy = useRef(false);

  useEffect(() => {
    document.body.classList.add("is-playing");
    return () => document.body.classList.remove("is-playing");
  }, []);

  if (!g) return <p className="page">{t("explore.missing")}</p>;
  const keyOf = new Map(keys.map((k) => [k.anchor, k]));
  const toOf = new Map(g.toBands.map((b) => [b.anchor, b]));
  const fromOf = new Map(g.fromBands.map((b) => [b.anchor, b]));

  const run = async (side: "from" | "to", anchor: string) => {
    if (busy.current) return;
    busy.current = true;
    setPlay({ side, anchor, phase: "rise" });
    await wait(side === "from" ? 350 : 100);
    const ms = side === "from" ? (anchor === FIRST && read.size === 0 ? 1800 : 1000) : 300;
    setScanMs(ms);
    setPlay({ side, anchor, phase: "scan" });
    await wait(ms);
    setPlay({ side, anchor, phase: "land" });
    await wait(700);
    setPlay({ side, anchor, phase: "done" });
    setRead((r) => new Set(r).add(`${side}:${anchor}`));
    busy.current = false;
  };

  const start = () => {
    setStarted(true);
    void run("from", FIRST);
  };

  // Where the beam stops: the root's centre, or past the end when there is none.
  const beamTo = (() => {
    if (!play) return 0;
    if (play.side === "to") {
      const b = toOf.get(play.anchor)!;
      return ((b.a + b.b) / 2) * W;
    }
    const b = fromOf.get(play.anchor)!;
    const to = b.to ? toOf.get(b.to) : null;
    return to ? ((to.a + to.b) / 2) * W : W + 60;
  })();

  const ribbon = (from: FromBand, to: ToBand | undefined) => {
    const k = keyOf.get(from.anchor)!;
    const x1 = (k.a + k.b) / 2;
    if (!to) return `M${x1},${KEYS[0]} L${x1},${KEYS[0] - 90}`;
    const x2 = ((to.a + to.b) / 2) * W;
    const mid = (TOP[1] + KEYS[0]) / 2;
    return `M${x1},${KEYS[0]} C${x1},${mid} ${x2},${mid} ${x2},${TOP[1]}`;
  };

  const mutations = play && play.side === "from" ? mutationsOf(g.caseId, play.anchor) : [];
  const current = play?.side === "from" ? fromOf.get(play.anchor) : null;
  const onKey = (side: "from" | "to", anchor: string) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      void run(side, anchor);
    }
  };
  const fromRead = [...read].filter((r) => r.startsWith("from:")).length;

  return (
    <div className={`play${started ? " is-started" : ""}${play ? ` is-${play.phase}` : ""}`}>
      <header className="play__top">
        <a className="play__brand" href={hrefOf({ page: "play" })}>
          {t("explore.brand")} <span>{t("explore.play.by")}</span>
        </a>
        <a className="play__lab" href={hrefOf({ page: "home" })}>
          {t("explore.play.lab")}
        </a>
      </header>

      <section className="play__readout" aria-live="polite">
        <h1 className="play__headline">{t("explore.headline")}</h1>
        {play ? <Caption key={`${play.side}:${play.anchor}:${play.phase === "done"}`} g={g} play={play} /> : <p className="play__caption play__caption--wait">{t("explore.play.hint")}</p>}
        {mutations.length && (play?.phase === "land" || play?.phase === "done") ? (
          <p className="play__mutsum">{t("explore.play.mutationsSum", { n: mutations.length })}</p>
        ) : null}
        {mutations.length && (play?.phase === "land" || play?.phase === "done") ? (
          <ul className="play__mutations" aria-label={t("explore.play.mutationsLabel")}>
            {mutations.map((m, i) => (
              <li key={i} style={{ animationDelay: `${i * 260}ms` }}>
                <MutationChip from={m.from} to={m.to} />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div className="play__stage">
        <svg className="play__svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t("explore.play.stageLabel", { from: g.counts.total, to: g.counts.toTotal })}>
          <defs>
            <linearGradient id="play-beam" x1="0" x2="1">
              <stop offset="0" stopColor="#7fdcff" stopOpacity="0" />
              <stop offset="0.7" stopColor="#7fdcff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#e6fbff" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          <text className="play__strandname" x="0" y={TOP[0] - 12}>
            {t("explore.play.finalStrand", { n: g.counts.toTotal })}
          </text>
          <text className="play__strandname" x="0" y={KEYS[1] + 26}>
            {t("explore.play.originalStrand", { n: g.counts.total })}
          </text>

          {/* Ribbons already played stay faint, so the map builds up as one plays. */}
          <g className="play__ribbons" aria-hidden="true">
            {g.fromBands
              .filter((b) => read.has(`from:${b.anchor}`) && !(play?.side === "from" && play.anchor === b.anchor))
              .map((b) => (
                <path key={b.anchor} className={`play__rib play__rib--${b.fate} is-past`} d={ribbon(b, b.to ? toOf.get(b.to) : undefined)} />
              ))}
            {current && (play?.phase === "land" || play?.phase === "done") ? (
              <path className={`play__rib play__rib--${current.fate} is-now${current.checked ? " is-checked" : ""}`} d={ribbon(current, current.to ? toOf.get(current.to) : undefined)} pathLength={1} />
            ) : null}
            {current && current.fate === "none" && play?.phase === "done" ? (
              <circle className="play__lost" cx={(keyOf.get(current.anchor)!.a + keyOf.get(current.anchor)!.b) / 2} cy={KEYS[0] - 98} r="7" />
            ) : null}
          </g>

          <g className="play__final">
            {g.toBands.map((b) => {
              const lit = play?.phase === "land" || play?.phase === "done" ? (play.side === "to" ? play.anchor === b.anchor : current?.to === b.anchor) : false;
              return (
                <g
                  key={b.anchor}
                  className={`play__bar play__bar--${b.fate}${lit ? " is-lit" : ""}`}
                  role={b.fate === "new" && started ? "button" : undefined}
                  tabIndex={b.fate === "new" && started ? 0 : undefined}
                  aria-label={b.fate === "new" ? t("explore.gene.aria.toNew", { anchor: artName(b.anchor), title: nameOf(b.title) }) : undefined}
                  onClick={b.fate === "new" && started ? () => void run("to", b.anchor) : undefined}
                  onKeyDown={b.fate === "new" && started ? onKey("to", b.anchor) : undefined}
                >
                  <rect x={b.a * W} y={TOP[0]} width={Math.max((b.b - b.a) * W, 1)} height={TOP[1] - TOP[0]} rx="2" />
                </g>
              );
            })}
            {play && (play.phase === "scan" || play.phase === "land") ? (
              <rect className="play__beam" x={-70} y={TOP[0] - 14} width={70} height={TOP[1] - TOP[0] + 28} fill="url(#play-beam)" style={{ "--to": `${beamTo + 35}px`, "--dur": `${scanMs}ms` } as CSSProperties} />
            ) : null}
          </g>

          <g className="play__keys">
            {keys.map((k) => {
              const b = fromOf.get(k.anchor)!;
              const on = play?.side === "from" && play.anchor === k.anchor;
              const done = read.has(`from:${k.anchor}`);
              return (
                <g
                  key={k.anchor}
                  className={`play__key play__key--${b.fate}${on ? " is-on" : ""}${done ? " is-read" : ""}${b.checked ? " is-checked" : ""}`}
                  role="button"
                  tabIndex={started ? 0 : -1}
                  aria-disabled={!started}
                  aria-label={t("explore.play.keyLabel", { anchor: artName(b.anchor), title: nameOf(b.title) })}
                  onClick={started ? () => void run("from", k.anchor) : undefined}
                  onKeyDown={started ? onKey("from", k.anchor) : undefined}
                >
                  <rect x={k.a} y={KEYS[0]} width={k.b - k.a} height={KEYS[1] - KEYS[0]} rx="5" />
                  <text x={(k.a + k.b) / 2} y={KEYS[1] - 12} textAnchor="middle" aria-hidden="true">
                    {k.anchor.replace(/^제/, "").replace(/조$/, "")}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {!started ? (
          <button type="button" className="play__start" onClick={start} aria-label={t("explore.play.start")}>
            <span className="play__ring" aria-hidden="true" />
            <span className="play__startlabel">{t("explore.play.start")}</span>
          </button>
        ) : null}
      </div>

      <footer className="play__bottom">
        {started && play?.phase === "done" ? <p className="play__next">{t("explore.play.next")}</p> : null}
        {started ? <p className="play__count">{t("explore.play.count", { n: fromRead, total: g.counts.total })}</p> : null}
        {showsTranslations() ? <p className="play__note">{t("explore.translated")}</p> : null}
      </footer>

      <p className="play__rotate">{t("explore.play.rotate")}</p>
    </div>
  );
}
