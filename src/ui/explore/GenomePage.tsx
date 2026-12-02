// The bill-wide gene map: every article of the original bill against the final law, with filters
// and a detail panel. The picked article is in the address (#/genome/제15조), so it can be shared.
import { useMemo, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { useOrientation } from "../useOrientation";
import { mainGenome } from "./data";
import { type Filter, GeneMap, type Pick, StrandLabels } from "./GeneMap";
import { GeneReadout } from "./GeneReadout";
import { Legend } from "./Legend";
import { artName, docName } from "./names";
import { nameOf } from "./translations";
import { go } from "./router";

const FILTERS: Filter[] = ["all", "moved", "kept", "none", "new"];

export function pickOf(anchor: string | null): Pick | null {
  if (!anchor) return null;
  return anchor.startsWith("to:") ? { side: "to", anchor: anchor.slice(3) } : { side: "from", anchor };
}

export function GenomePage({ modelOf, anchor }: { modelOf: (caseId: string) => ScanModel | null; anchor: string | null }) {
  const genome = useMemo(() => mainGenome(modelOf), [modelOf]);
  const vertical = useOrientation() === "vertical";
  const [hover, setHover] = useState<Pick | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const picked = pickOf(anchor);
  if (!genome) return <p className="page">{t("explore.missing")}</p>;
  const c = genome.counts;
  const countOf: Record<Filter, number> = { all: c.total, moved: c.moved, kept: c.kept, none: c.none, new: c.added };
  const pick = (p: Pick) => go({ page: "genome", anchor: p.side === "from" ? p.anchor : `to:${p.anchor}` }, true);
  const toOf = new Map(genome.toBands.map((b) => [b.anchor, b]));

  return (
    <div className="page page--genome">
      <header className="page__head">
        <p className="page__eyebrow">{t("explore.nav.genome")}</p>
        <h1 className="page__title">{t("explore.genome.title")}</h1>
        <p className="page__lede">{t("explore.genome.lede", { from: docName(genome.from.documentId), to: docName(genome.to.documentId), total: c.total, toTotal: c.toTotal })}</p>
      </header>

      <div className="filters" role="group" aria-label={t("explore.genome.filterLabel")}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className={`filter filter--${f}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            <span className="filter__dot" aria-hidden="true" />
            {t(`explore.genome.filter.${f}`)} <span className="filter__n">{countOf[f]}</span>
          </button>
        ))}
      </div>
      <p className="genome__scope">{t("explore.kpi.scope", { n: c.checked, total: c.total, rest: c.total - c.checked })}</p>

      <div className="genome">
        <section className="film" aria-label={t("explore.home.mapLabel")}>
          <StrandLabels genome={genome} vertical={vertical} at="top" />
          <GeneMap genome={genome} vertical={vertical} active={hover ?? picked} filter={filter} onHover={setHover} onPick={pick} />
          <StrandLabels genome={genome} vertical={vertical} at="bottom" />
          <div className="film__bar">
            <Legend />
            <p className="film__hint">{t("explore.genome.hint")}</p>
          </div>
        </section>
        <aside className="genome__side" aria-label={t("explore.genome.sideLabel")}>
          <GeneReadout genome={genome} pick={hover ?? picked} empty={t("explore.genome.sideEmpty")} />
        </aside>
      </div>

      <details className="genome__list">
        <summary>{t("explore.genome.listToggle")}</summary>
        <table className="table">
          <caption className="table__title">{t("explore.genome.tableTitle", { filter: t(`explore.genome.filter.${filter}`), n: countOf[filter] })}</caption>
          <thead>
            <tr>
              <th scope="col">{t("explore.genome.colFrom", { doc: docName(genome.from.documentId) })}</th>
              <th scope="col">{t("explore.genome.colTo", { doc: docName(genome.to.documentId) })}</th>
              <th scope="col">{t("explore.genome.colCheck")}</th>
            </tr>
          </thead>
          <tbody>
            {/* The table shows what the map shows: the picked filter, with its own count (review of 2026-12-01, item 3). */}
            {filter === "new"
              ? genome.toBands
                  .filter((b) => b.fate === "new")
                  .map((b) => (
                    <tr key={`to:${b.anchor}`} className="table__row--new">
                      <th scope="row">
                        <span className="chip chip--new">{t("explore.genome.noOriginal")}</span>
                      </th>
                      <td>
                        <button type="button" className="linkish" onClick={() => pick({ side: "to", anchor: b.anchor })}>
                          <strong>{artName(b.anchor)}</strong> {nameOf(b.title)}
                        </button>{" "}
                        <span className="chip chip--new">{t("explore.gene.fate.new")}</span>
                      </td>
                      <td>
                        <span className="chip chip--candidate">{t("explore.status.candidate")}</span>
                      </td>
                    </tr>
                  ))
              : genome.fromBands
                  .filter((b) => filter === "all" || b.fate === filter)
                  .map((b) => {
                    const to = b.to ? toOf.get(b.to) : null;
                    return (
                      <tr key={b.anchor} className={`table__row--${b.fate}${b.checked ? " table__row--checked" : ""}`}>
                        <th scope="row">
                          <button type="button" className="linkish" onClick={() => pick({ side: "from", anchor: b.anchor })}>
                            <strong>{artName(b.anchor)}</strong> {nameOf(b.title)}
                          </button>
                        </th>
                        <td>
                          {to ? (
                            <>
                              <strong>{artName(to.anchor)}</strong> {nameOf(to.title)} <span className={`chip chip--${b.fate}`}>{t(`explore.gene.fate.${b.fate}`)}</span>
                            </>
                          ) : (
                            <span className="chip chip--none">{t("explore.gene.fate.none")}</span>
                          )}
                        </td>
                        <td>
                          <span className={`chip chip--${b.checked ? "checked" : "candidate"}`}>{t(b.checked ? "explore.status.checked" : "explore.status.candidate")}</span>
                        </td>
                      </tr>
                    );
                  })}
          </tbody>
        </table>
      </details>
    </div>
  );
}
