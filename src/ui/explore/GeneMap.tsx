// The bill-wide map drawn the way genomics draws two related genomes (a synteny plot): the
// original bill on one strand, the final law on the other, each article as long as its text, and
// a ribbon wherever the engine found the same letters (D-027). Ribbons are engine candidates;
// articles two roles checked carry a ring. No scores are drawn (D-012).
import type { CSSProperties, KeyboardEvent } from "react";
import { t } from "../../i18n/t";
import type { FromBand, Genome, ToBand } from "./data";
import { artName, docName } from "./names";
import { nameOf } from "./translations";

export type Side = "from" | "to";
export interface Pick {
  side: Side;
  anchor: string;
}
export type Filter = "all" | "moved" | "kept" | "none" | "new";

const ALONG = 1000;
const ACROSS = 360;
const TOP = [40, 64] as const;
const BOTTOM = [296, 320] as const;

export const shortNo = (anchor: string) => anchor.replace(/^제/, "").replace(/조$/, "");

function StrandLabel({ genome, side }: { genome: Genome; side: Side }) {
  const doc = docName((side === "from" ? genome.from : genome.to).documentId);
  const n = side === "from" ? genome.counts.total : genome.counts.toTotal;
  return (
    <div className={`film__strandlabel film__strandlabel--${side}`}>
      <strong>{t(side === "from" ? "explore.gene.fromLabel" : "explore.gene.toLabel", { doc })}</strong> {t("explore.gene.units", { n })}
    </div>
  );
}

/** The names of the two strands: above and below a horizontal map, side by side above a vertical one. */
export function StrandLabels({ genome, vertical, at }: { genome: Genome; vertical: boolean; at: "top" | "bottom" }) {
  if (at === "bottom") return vertical ? null : <StrandLabel genome={genome} side="to" />;
  return (
    <div className={`film__labels${vertical ? " film__labels--side" : ""}`}>
      <StrandLabel genome={genome} side="from" />
      {vertical ? <StrandLabel genome={genome} side="to" /> : null}
    </div>
  );
}

/** The pick a band belongs to, and the anchors on the other strand it is tied to. */
export function relatedOf(g: Genome, p: Pick | null): { from: Set<string>; to: Set<string> } {
  const from = new Set<string>();
  const to = new Set<string>();
  if (!p) return { from, to };
  if (p.side === "from") {
    from.add(p.anchor);
    const b = g.fromBands.find((x) => x.anchor === p.anchor);
    if (b?.to) to.add(b.to);
  } else {
    to.add(p.anchor);
    for (const a of g.toBands.find((x) => x.anchor === p.anchor)?.from ?? []) from.add(a);
  }
  return { from, to };
}

const passesFilter = (f: Filter, b: FromBand | ToBand, side: Side) => {
  if (f === "all") return true;
  if (side === "to") return f === "new" ? b.fate === "new" : f !== "none" && (b as ToBand).fate === "linked";
  return b.fate === f;
};

export function GeneMap({
  genome,
  vertical = false,
  active,
  filter = "all",
  onHover,
  onPick,
  sweep = false,
}: {
  genome: Genome;
  vertical?: boolean;
  active: Pick | null;
  filter?: Filter;
  onHover: (p: Pick | null) => void;
  onPick: (p: Pick) => void;
  sweep?: boolean;
}) {
  const P = (along: number, across: number) => (vertical ? `${across.toFixed(1)},${(along * ALONG).toFixed(1)}` : `${(along * ALONG).toFixed(1)},${across.toFixed(1)}`);
  const rect = (a: number, b: number, y0: number, y1: number) => {
    const [x, y, w, h] = vertical ? [y0, a * ALONG, y1 - y0, (b - a) * ALONG] : [a * ALONG, y0, (b - a) * ALONG, y1 - y0];
    return { x, y, width: Math.max(w, 0.6), height: Math.max(h, 0.6) };
  };
  const mid = (TOP[1] + BOTTOM[0]) / 2;
  const toOf = new Map(genome.toBands.map((b) => [b.anchor, b]));
  const rel = relatedOf(genome, active);
  const lit = active !== null;

  const keyed = (p: Pick) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPick(p);
    }
  };
  const bandProps = (p: Pick, label: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": label,
    "aria-pressed": active?.side === p.side && active.anchor === p.anchor,
    onMouseEnter: () => onHover(p),
    onMouseLeave: () => onHover(null),
    onFocus: () => onHover(p),
    onBlur: () => onHover(null),
    onClick: () => onPick(p),
    onKeyDown: keyed(p),
  });

  const labelFrom = (b: FromBand) =>
    b.fate === "none"
      ? t("explore.gene.aria.fromNone", { anchor: artName(b.anchor), title: nameOf(b.title) })
      : t(`explore.gene.aria.from${b.fate === "kept" ? "Kept" : "Moved"}`, { anchor: artName(b.anchor), title: nameOf(b.title), to: artName(b.to) });
  const labelTo = (b: ToBand) =>
    b.fate === "new" ? t("explore.gene.aria.toNew", { anchor: artName(b.anchor), title: nameOf(b.title) }) : t("explore.gene.aria.toLinked", { anchor: artName(b.anchor), title: nameOf(b.title), from: b.from.map(artName).join(", ") });

  const vb = vertical ? `0 0 ${ACROSS} ${ALONG}` : `0 0 ${ALONG} ${ACROSS}`;
  const showNo = (b: { a: number; b: number }, on: boolean) => on || (b.b - b.a) * ALONG >= 13;

  return (
    <svg className={`gene${lit ? " gene--lit" : ""}${vertical ? " gene--vertical" : ""}`} viewBox={vb} role="group" aria-label={t("explore.gene.aria.map", { from: docName(genome.from.documentId), to: docName(genome.to.documentId) })}>
      <defs>
        <linearGradient id="gene-sweep" x1={vertical ? "0" : "0"} y1="0" x2={vertical ? "0" : "1"} y2={vertical ? "1" : "0"}>
          <stop offset="0" stopColor="#9fe6ff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#9fe6ff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#9fe6ff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Ribbons first, so the strands sit on top of them. */}
      <g className="gene__ribbons" aria-hidden="true">
        {genome.fromBands.map((f, i) => {
          const on = rel.from.has(f.anchor);
          const hidden = !passesFilter(filter, f, "from");
          const cls = `gene__rib gene__rib--${f.fate}${f.checked ? " is-checked" : ""}${on ? " is-on" : ""}${hidden ? " is-out" : ""}`;
          const style = { "--i": i } as CSSProperties;
          if (f.fate === "none" || !f.to) {
            const c = (f.a + f.b) / 2;
            return (
              <g key={f.anchor} className={cls} style={style} onMouseEnter={() => onHover({ side: "from", anchor: f.anchor })} onMouseLeave={() => onHover(null)} onClick={() => onPick({ side: "from", anchor: f.anchor })}>
                <path d={`M${P(c, TOP[1])} L${P(c, TOP[1] + 52)}`} />
                <circle cx={vertical ? TOP[1] + 58 : c * ALONG} cy={vertical ? c * ALONG : TOP[1] + 58} r="4" />
              </g>
            );
          }
          const to = toOf.get(f.to)!;
          const d = `M${P(f.a, TOP[1])} C${P(f.a, mid)} ${P(to.a, mid)} ${P(to.a, BOTTOM[0])} L${P(to.b, BOTTOM[0])} C${P(to.b, mid)} ${P(f.b, mid)} ${P(f.b, TOP[1])} Z`;
          return <path key={f.anchor} className={cls} style={style} d={d} onMouseEnter={() => onHover({ side: "from", anchor: f.anchor })} onMouseLeave={() => onHover(null)} onClick={() => onPick({ side: "from", anchor: f.anchor })} />;
        })}
        {genome.toBands
          .filter((b) => b.fate === "new")
          .map((b) => {
            const c = (b.a + b.b) / 2;
            const on = rel.to.has(b.anchor);
            return (
              <g key={b.anchor} className={`gene__rib gene__rib--new${on ? " is-on" : ""}${passesFilter(filter, b, "to") ? "" : " is-out"}`}>
                <path d={`M${P(c, BOTTOM[0])} L${P(c, BOTTOM[0] - 52)}`} />
                <circle cx={vertical ? BOTTOM[0] - 58 : c * ALONG} cy={vertical ? c * ALONG : BOTTOM[0] - 58} r="4" />
              </g>
            );
          })}
      </g>

      <g className="gene__strand gene__strand--from">
        {genome.fromBands.map((b) => {
          const on = rel.from.has(b.anchor);
          const r = rect(b.a, b.b, TOP[0], TOP[1]);
          return (
            <g key={b.anchor} className={`gene__band gene__band--${b.fate}${b.checked ? " is-checked" : ""}${on ? " is-on" : ""}${passesFilter(filter, b, "from") ? "" : " is-out"}`} {...bandProps({ side: "from", anchor: b.anchor }, labelFrom(b))}>
              <rect {...r} rx="2" />
              {showNo(b, on) ? (
                <text x={vertical ? TOP[0] - 8 : r.x + r.width / 2} y={vertical ? r.y + r.height / 2 + 4 : TOP[0] - 9} textAnchor={vertical ? "end" : "middle"} aria-hidden="true">
                  {shortNo(b.anchor)}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
      <g className="gene__strand gene__strand--to">
        {genome.toBands.map((b) => {
          const on = rel.to.has(b.anchor);
          const r = rect(b.a, b.b, BOTTOM[0], BOTTOM[1]);
          return (
            <g key={b.anchor} className={`gene__band gene__band--${b.fate}${on ? " is-on" : ""}${passesFilter(filter, b, "to") ? "" : " is-out"}`} {...bandProps({ side: "to", anchor: b.anchor }, labelTo(b))}>
              <rect {...r} rx="2" />
              {showNo(b, on) ? (
                <text x={vertical ? BOTTOM[1] + 8 : r.x + r.width / 2} y={vertical ? r.y + r.height / 2 + 4 : BOTTOM[1] + 19} textAnchor={vertical ? "start" : "middle"} aria-hidden="true">
                  {shortNo(b.anchor)}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
      {sweep ? <rect className="gene__sweep" aria-hidden="true" {...(vertical ? { x: 0, y: -120, width: ACROSS, height: 120 } : { x: -120, y: 0, width: 120, height: ACROSS })} fill="url(#gene-sweep)" /> : null}
    </svg>
  );
}
