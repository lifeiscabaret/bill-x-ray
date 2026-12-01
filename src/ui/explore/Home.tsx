// The dashboard: what the service does in one look. Counts from the bill-wide map (no scores,
// D-012), the map itself as the hero, and one door per feature.
import { useEffect, useMemo, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { useOrientation } from "../useOrientation";
import { checkOf, mainGenome, NEWS } from "./data";
import { GeneMap, type Pick } from "./GeneMap";
import { GeneReadout } from "./GeneReadout";
import { Legend } from "./Legend";
import { go, hrefOf } from "./router";

const TOUR_MS = 2800;

export function Home({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const genome = useMemo(() => mainGenome(modelOf), [modelOf]);
  const vertical = useOrientation() === "vertical";
  const [hover, setHover] = useState<Pick | null>(null);
  const [playing, setPlaying] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.motion === "full");
  const [step, setStep] = useState(0);

  // The tour walks the articles a reader asks about first: the two checked ones, then the moves.
  const tour = useMemo<Pick[]>(() => {
    if (!genome) return [];
    const checked = genome.fromBands.filter((b) => b.checked);
    const moved = genome.fromBands.filter((b) => b.fate === "moved" && !b.checked);
    const added = genome.toBands.filter((b) => b.fate === "new").slice(0, 2);
    const pickEvery = (n: number) => moved.filter((_, i) => i % n === 0);
    return [
      ...checked.map((b) => ({ side: "from" as const, anchor: b.anchor })),
      ...pickEvery(4).map((b) => ({ side: "from" as const, anchor: b.anchor })),
      ...added.map((b) => ({ side: "to" as const, anchor: b.anchor })),
    ];
  }, [genome]);

  useEffect(() => {
    if (!playing || hover || tour.length === 0) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % tour.length), TOUR_MS);
    return () => window.clearInterval(id);
  }, [playing, hover, tour.length]);

  const active = hover ?? (playing ? (tour[step] ?? null) : null);
  const news = NEWS[0]?.articles ?? [];
  const claimCount = news.reduce((n, a) => n + a.claims.length, 0);
  const headline = news[0]?.claims.find((c) => c.claimByModel === "not_included" && c.quote) ?? null;
  const headlineChecked = headline ? !!checkOf(modelOf(news[0]!.caseId), headline.located.verifiedPathId)?.confirmed : false;

  if (!genome) return <p className="page">{t("explore.missing")}</p>;
  const c = genome.counts;
  const kpis: [string, number][] = [
    ["total", c.total],
    ["found", c.found],
    ["moved", c.moved],
    ["none", c.none],
    ["added", c.added],
    ["checked", c.checked],
  ];

  return (
    <div className="home">
      <section className="hero">
        <p className="hero__eyebrow">{t("explore.home.eyebrow")}</p>
        <h1 className="hero__title">{t("explore.headline")}</h1>
        <p className="hero__lede">{t("explore.lede")}</p>
        <div className="hero__actions">
          <a className="btn btn--primary" href={hrefOf({ page: "trace", id: "kr15" })}>
            {t("explore.home.ctaTrace")}
          </a>
          <a className="btn" href={hrefOf({ page: "news", article: null, claim: null })}>
            {t("explore.home.ctaNews")}
          </a>
        </div>
      </section>

      <section className="kpis" aria-label={t("explore.home.kpiLabel")}>
        <p className="kpis__case">
          <span className="kpis__dot" aria-hidden="true" />
          {t("explore.home.kpiCase")}
        </p>
        <dl className="kpis__list">
          {kpis.map(([k, v], i) => (
            <div key={k} className={`kpi kpi--${k}`} style={{ animationDelay: `${i * 70}ms` }}>
              <dt>{t(`explore.kpi.${k}`)}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <span className="kpis__real">{t("explore.home.real")}</span>
      </section>

      <section className="film film--hero" aria-label={t("explore.home.mapLabel")}>
        <div className={`film__labels${vertical ? " film__labels--side" : ""}`}>
          <div className={`film__labels${vertical ? " film__labels--side" : ""}`}>
            <div className="film__strandlabel film__strandlabel--from">
              <strong>{t("explore.gene.fromLabel", { doc: genome.from.documentId })}</strong> {t("explore.gene.units", { n: c.total })}
            </div>
            {vertical ? (
              <div className="film__strandlabel film__strandlabel--to">
                <strong>{t("explore.gene.toLabel", { doc: genome.to.documentId })}</strong> {t("explore.gene.units", { n: c.toTotal })}
              </div>
            ) : null}
          </div>
          {vertical ? (
            <div className="film__strandlabel film__strandlabel--to">
              <strong>{t("explore.gene.toLabel", { doc: genome.to.documentId })}</strong> {t("explore.gene.units", { n: c.toTotal })}
            </div>
          ) : null}
        </div>
        <GeneMap genome={genome} vertical={vertical} active={active} onHover={setHover} onPick={(p) => go({ page: "genome", anchor: p.side === "from" ? p.anchor : `to:${p.anchor}` })} sweep />
        {vertical ? null : (
          <div className="film__strandlabel film__strandlabel--to">
            <strong>{t("explore.gene.toLabel", { doc: genome.to.documentId })}</strong> {t("explore.gene.units", { n: c.toTotal })}
          </div>
        )}
        <div className="film__readout">
          <GeneReadout genome={genome} pick={active} empty={t("explore.home.readoutEmpty")} />
        </div>
        <div className="film__bar">
          <Legend />
          <p className="film__hint">{t("explore.home.mapHint")}</p>
          <button type="button" className="film__play" aria-pressed={playing} aria-label={t(playing ? "explore.home.pause" : "explore.home.play")} onClick={() => setPlaying((x) => !x)}>
            <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
          </button>
        </div>
      </section>

      <section className="doors" aria-label={t("explore.home.doorsLabel")}>
        <a className="door door--trace" href={hrefOf({ page: "trace", id: "kr15" })}>
          <span className="door__tag">{t("explore.nav.trace")}</span>
          <strong className="door__title">{t("explore.home.door.trace")}</strong>
          <span className="door__demo" aria-hidden="true">
            <span className="door__from">{t("explore.home.door.traceFrom")}</span>
            <span className="door__wire" />
            <span className="door__to">{t("explore.home.door.traceTo")}</span>
          </span>
          <span className="door__body">{t("explore.home.door.traceBody")}</span>
        </a>
        <a className="door door--news" href={hrefOf({ page: "news", article: null, claim: null })}>
          <span className="door__tag">{t("explore.nav.news")}</span>
          <strong className="door__title">{t("explore.home.door.news")}</strong>
          {headline?.quote ? (
            <span className="door__quote">
              <mark>{headline.quote}</mark>
              <span className="door__result">
                {headline.located.anchor} · {t("explore.verdict.not_found")}
                {headlineChecked ? ` · ${t("explore.status.checked")}` : ""}
              </span>
            </span>
          ) : null}
          <span className="door__body">{t("explore.home.door.newsBody", { n: claimCount, articles: news.length })}</span>
        </a>
        <a className="door door--genome" href={hrefOf({ page: "genome", anchor: null })}>
          <span className="door__tag">{t("explore.nav.genome")}</span>
          <strong className="door__title">{t("explore.home.door.genome")}</strong>
          <span className="door__big" aria-hidden="true">
            {c.total} <span>→</span> {c.toTotal}
          </span>
          <span className="door__body">{t("explore.home.door.genomeBody")}</span>
        </a>
        <a className="door door--cases" href={hrefOf({ page: "cases" })}>
          <span className="door__tag">{t("explore.nav.cases")}</span>
          <strong className="door__title">{t("explore.home.door.cases")}</strong>
          <span className="door__body">{t("explore.home.door.casesBody")}</span>
        </a>
      </section>

      <section className="how" aria-label={t("explore.home.howLabel")}>
        {(["1", "2", "3"] as const).map((n) => (
          <div key={n} className="how__step">
            <span className="how__no" aria-hidden="true">
              {n}
            </span>
            <strong>{t(`explore.home.how.${n}Title`)}</strong>
            <p>{t(`explore.home.how.${n}`)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
