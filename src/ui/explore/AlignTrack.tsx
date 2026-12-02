// One clause set against its root, drawn like a genome browser (D-027): the original on the top
// track, the final text on the bottom track, each stretch as long as its letters. Stretches that
// are the same on both sides are tied together; a changed stretch is a mutation, named in
// sequence-alignment terms. The full text below lights the same stretch the pointer is on.
import { type CSSProperties, useState } from "react";
import { t } from "../../i18n/t";
import { fromText, mutationOf, type Segment, toText } from "./data";

const W = 1000;
const TOP = [18, 42] as const;
const BOT = [108, 132] as const;

function lay(lengths: number[]): [number, number][] {
  const gap = 3;
  const total = lengths.reduce((n, l) => n + l, 0) || 1;
  const room = W - gap * (lengths.length - 1);
  let x = 0;
  return lengths.map((l) => {
    const w = (l / total) * room;
    const span: [number, number] = [x, x + w];
    x += w + gap;
    return span;
  });
}

export function mutationCounts(segments: Segment[]) {
  const out = { same: 0, substitution: 0, insertion: 0, fromOnly: 0 };
  for (const s of segments) {
    const m = mutationOf(s);
    if (m) out[m] += 1;
    else if (s[0] === "same") out.same += 1;
  }
  return out;
}

export function AlignTrack({ segments, fromLabel, toLabel, title }: { segments: Segment[]; fromLabel: string; toLabel: string; title?: string }) {
  const [on, setOn] = useState<number | null>(null);
  const top = lay(segments.map((s) => [...fromText(s)].length));
  const bot = lay(segments.map((s) => [...toText(s)].length));
  const counts = mutationCounts(segments);
  const cur = on === null ? null : segments[on]!;
  const curMut = cur ? mutationOf(cur) : null;
  const show = (s: string) => (s.trim() === "" ? t("explore.ladder.nothing") : s);
  const hoverProps = (i: number) => ({ onMouseEnter: () => setOn(i), onMouseLeave: () => setOn(null), onFocus: () => setOn(i), onBlur: () => setOn(null) });

  return (
    <figure className="track">
      <figcaption className="track__head">
        <span className="track__title">{title ?? t("explore.track.title")}</span>
        <span className="track__counts">
          <span className="chip chip--same">{t("explore.track.count.same", { n: counts.same })}</span>
          {counts.substitution ? <span className="chip chip--sub">{t("explore.track.count.substitution", { n: counts.substitution })}</span> : null}
          {counts.insertion ? <span className="chip chip--ins">{t("explore.track.count.insertion", { n: counts.insertion })}</span> : null}
          {counts.fromOnly ? <span className="chip chip--del">{t("explore.track.count.fromOnly", { n: counts.fromOnly })}</span> : null}
        </span>
      </figcaption>

      <div className="track__film">
        <p className="track__side track__side--from">{fromLabel}</p>
        <svg className={`track__svg${on !== null ? " is-lit" : ""}`} viewBox={`0 0 ${W} 150`} preserveAspectRatio="none" aria-hidden="true">
          {segments.map((s, i) => {
            const [a0, a1] = top[i]!;
            const [b0, b1] = bot[i]!;
            const m = mutationOf(s);
            const style = { "--i": i } as CSSProperties;
            const cls = `track__seg track__seg--${m ?? "same"}${on === i ? " is-on" : ""}`;
            const midY = (TOP[1] + BOT[0]) / 2;
            return (
              <g key={i} className={cls} style={style} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)}>
                {m === null ? (
                  <path className="track__tie" d={`M${a0},${TOP[1]} C${a0},${midY} ${b0},${midY} ${b0},${BOT[0]} L${b1},${BOT[0]} C${b1},${midY} ${a1},${midY} ${a1},${TOP[1]} Z`} />
                ) : (
                  <path className="track__spark" d={`M${(a0 + a1) / 2},${TOP[1] + 4} L${(b0 + b1) / 2},${BOT[0] - 4}`} />
                )}
                {a1 - a0 > 0.5 ? <rect className="track__top" x={a0} y={TOP[0]} width={a1 - a0} height={TOP[1] - TOP[0]} rx="3" /> : <path className="track__caret" d={`M${a0 - 6},${TOP[0] - 2} L${a0 + 6},${TOP[0] - 2} L${a0},${TOP[1]} Z`} />}
                {b1 - b0 > 0.5 ? <rect className="track__bot" x={b0} y={BOT[0]} width={b1 - b0} height={BOT[1] - BOT[0]} rx="3" /> : <path className="track__caret" d={`M${b0 - 6},${BOT[1] + 2} L${b0 + 6},${BOT[1] + 2} L${b0},${BOT[0]} Z`} />}
              </g>
            );
          })}
        </svg>
        <p className="track__side track__side--to">{toLabel}</p>
      </div>

      <p className="track__readout" aria-live="polite">
        {cur === null ? (
          t("explore.track.hint")
        ) : curMut === null ? (
          <>
            <span className="chip chip--same">{t("explore.track.kind.same")}</span> {t("explore.track.sameText", { n: [...fromText(cur)].length })}
          </>
        ) : (
          <>
            <span className={`chip chip--${curMut === "substitution" ? "sub" : curMut === "insertion" ? "ins" : "del"}`}>{t(`explore.track.kind.${curMut}`)}</span>{" "}
            <del>{show(fromText(cur))}</del> <span aria-hidden="true">→</span> <ins>{show(toText(cur))}</ins>
          </>
        )}
      </p>

      <div className="track__text">
        <p className="track__row">
          <span className="track__label">{fromLabel}</span>
          {segments.map((s, i) => {
            const m = mutationOf(s);
            if (m === null)
              return (
                <span key={i} className={`track__same${on === i ? " is-on" : ""}`} {...hoverProps(i)}>
                  {fromText(s)}
                </span>
              );
            return (
              <del key={i} className={`track__del${on === i ? " is-on" : ""}`} tabIndex={0} {...hoverProps(i)}>
                {s[1] === "" ? t("explore.ladder.nothing") : s[1]}
              </del>
            );
          })}
        </p>
        <p className="track__row">
          <span className="track__label">{toLabel}</span>
          {segments.map((s, i) => {
            const m = mutationOf(s);
            if (m === null)
              return (
                <span key={i} className={`track__same${on === i ? " is-on" : ""}`} {...hoverProps(i)}>
                  {toText(s)}
                </span>
              );
            return (
              <ins key={i} className={`track__ins${on === i ? " is-on" : ""}`} tabIndex={0} {...hoverProps(i)}>
                {s[0] === "changed" && s[2] === "" ? t("explore.ladder.nothing") : toText(s)}
              </ins>
            );
          })}
        </p>
      </div>
      <p className="track__legend">{t("explore.ladder.legend")}</p>
    </figure>
  );
}
