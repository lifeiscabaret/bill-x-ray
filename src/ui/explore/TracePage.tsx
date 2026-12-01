// Root finding: pick a clause, watch the engine align it with every unit of the later document,
// and read what it found next to the two-role check (D-027). The scan animation replays the
// recorded result; it computes nothing.
import { type CSSProperties, useEffect, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { AlignTrack } from "./AlignTrack";
import { type AlignClause, absencePathFor, type Check, checkOf, passesOf, sourceRow, sourceUrlOf, TRACES, verdictOf } from "./data";
import { artName, docName } from "./names";
import { hrefOf } from "./router";

const SCAN_MS = 1800;
const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
const bare = (anchor: string) => anchor.replace(/^Div\. [A-Z]+ /, "");

function ScanStrip({ c, units, doc, run }: { c: AlignClause; units: number; doc: string; run: number }) {
  const [scanning, setScanning] = useState(motionFull);
  useEffect(() => {
    if (!motionFull()) return;
    setScanning(true);
    const id = window.setTimeout(() => setScanning(false), SCAN_MS);
    return () => window.clearTimeout(id);
  }, [run]);
  const hit = c.result === "root_found" && c.to?.documentId === doc ? c.toIndex : null;
  const w = 1000 / units;
  return (
    <div className={`scan${scanning ? " is-scanning" : " is-done"}${hit === null ? " scan--none" : ""}`} style={{ "--scan-ms": `${SCAN_MS}ms` } as CSSProperties}>
      <svg className="scan__svg" viewBox="0 0 1000 56" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: units }, (_, i) => (
          <rect key={i} className={`scan__tick${i === hit ? " is-hit" : ""}`} x={i * w + (units > 200 ? 0 : 1)} y="8" width={Math.max(w - (units > 200 ? 0 : 2), 0.8)} height="40" style={{ "--p": i / units } as CSSProperties} />
        ))}
        <rect className="scan__beam" x="-40" y="0" width="40" height="56" />
      </svg>
      {hit !== null && c.to ? (
        <span className="scan__flag" style={{ left: `${((hit + 0.5) / units) * 100}%` }}>
          {artName(bare(c.to.anchor))}
        </span>
      ) : null}
    </div>
  );
}

function CheckCard({ check, model }: { check: Check | null; model: ScanModel | null }) {
  if (!check || !check.confirmed)
    return (
      <div className="checkcard checkcard--none">
        <span className="chip chip--candidate">{t("explore.status.candidate")}</span>
        <p>{t("explore.check.none")}</p>
      </div>
    );
  const path = model?.case.paths.find((p) => p.pathId === check.pathId);
  const absence = path?.kind === "not_included" ? path.absenceCheck : null;
  return (
    <div className="checkcard checkcard--ok">
      <p className="checkcard__head">
        <span className="chip chip--checked">{t("explore.status.checked")}</span>
        <span>{absence ? t("explore.check.absence", { terms: absence.searchedFor.join(", ") }) : t("explore.check.confirmed")}</span>
      </p>
      <ul className="checkcard__rows">
        {check.rows.map((e) => (
          <li key={e.evidenceId}>
            <strong>{t("explore.check.row", { doc: docName(e.documentId), anchor: artName(e.anchor) })}</strong>
            <span className="checkcard__roles">
              {t("explore.check.roles", { a: e.check.checkedBy ?? "", aDate: e.check.checkedAt ?? "", b: e.check.confirmedBy ?? "", bDate: e.check.confirmedAt ?? "" })}
            </span>
            {e.check.url ? (
              <a href={e.check.url} target="_blank" rel="noreferrer">
                {t("explore.check.open")}
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Pass({ c, model, n, run, last }: { c: AlignClause; model: ScanModel | null; n: number; run: number; last: boolean }) {
  const searched = c.searched[0]!;
  const pathId = c.verifiedPathId ?? (c.result === "no_root" ? absencePathFor(model, c.from, searched) : null);
  const check = checkOf(model, pathId);
  const verdict = verdictOf(c, check?.kind);
  const moved = c.result === "root_found" && c.to && bare(c.from.anchor) !== bare(c.to.anchor) && c.to.documentId !== c.from.documentId;
  return (
    <section className={`pass pass--${verdict}`} aria-label={t(`explore.verdict.${verdict}`)}>
      <header className="pass__head">
        <span className="pass__n" aria-hidden="true">
          {n}
        </span>
        <p className="pass__what">{t("explore.trace.scanning", { doc: docName(searched.documentId), units: searched.units })}</p>
      </header>
      <ScanStrip c={c} units={searched.units} doc={searched.documentId} run={run} />
      <div className="pass__result">
        <p className={`stamp stamp--${verdict}`}>{t(`explore.verdict.${verdict}`)}</p>
        {c.result === "root_found" && c.to ? (
          <p className="pass__found">{t("explore.engine.found", { units: searched.units, doc: docName(c.to.documentId), anchor: artName(c.to.anchor) })}</p>
        ) : (
          <p className="pass__found">{t("explore.engine.none", { doc: docName(searched.documentId), units: searched.units })}</p>
        )}
      </div>
      {moved && c.to ? (
        <div className="jump">
          <span className="jump__from">{artName(c.from.anchor)}</span>
          <span className="jump__arrow" aria-hidden="true" />
          <span className="jump__to">{artName(bare(c.to.anchor))}</span>
          <p className="jump__note">{t("explore.engine.numberChanged", { from: artName(c.from.anchor), to: artName(c.to.anchor) })}</p>
        </div>
      ) : null}
      {c.result === "root_found" && c.to && c.segments.length > 0 ? (
        <AlignTrack segments={c.segments} fromLabel={t("explore.ladder.side", { doc: docName(c.from.documentId), anchor: artName(c.from.anchor) })} toLabel={t("explore.ladder.side", { doc: docName(c.to.documentId), anchor: artName(c.to.anchor) })} />
      ) : null}
      <CheckCard check={check} model={model} />
      {!last ? <p className="pass__next">{t("explore.trace.next")}</p> : null}
    </section>
  );
}

export function TracePage({ modelOf, id }: { modelOf: (caseId: string) => ScanModel | null; id: string | null }) {
  const q = TRACES.find((x) => x.id === id) ?? TRACES[0]!;
  const model = modelOf(q.caseId);
  const passes = passesOf(q);
  const first = passes[0];
  const row = first ? sourceRow(model, first.from) : null;
  const url = first ? sourceUrlOf(model, first.from) : null;
  const [run, setRun] = useState(0);

  return (
    <div className="page page--trace">
      <header className="page__head">
        <p className="page__eyebrow">{t("explore.nav.trace")}</p>
        <h1 className="page__title">{t("explore.trace.title")}</h1>
        <p className="page__lede">{t("explore.trace.lede")}</p>
      </header>

      <nav className="picker" aria-label={t("explore.questionsLabel")}>
        {TRACES.map((x) => (
          <a key={x.id} className="picker__card" href={hrefOf({ page: "trace", id: x.id })} aria-current={x.id === q.id ? "page" : undefined}>
            <span className="picker__tag">{t(`explore.q.${x.id}Tag`)}</span>
            <span className="picker__text">{t(`explore.q.${x.id}`)}</span>
          </a>
        ))}
      </nav>

      {first ? (
        <article className="trace" key={q.id}>
          <h2 className="trace__question">{t(`explore.q.${q.id}`)}</h2>
          <section className="specimen">
            <p className="specimen__label">{t("explore.step.source")}</p>
            <p className="specimen__where">
              <strong>{t("explore.ladder.side", { doc: docName(first.from.documentId), anchor: artName(row?.anchor ?? first.from.anchor) })}</strong>
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  {t("explore.check.open")}
                </a>
              ) : null}
            </p>
            <blockquote className="specimen__text">{row?.excerpt ?? first.texts?.from ?? ""}</blockquote>
          </section>
          <div className="trace__bar">
            <p>{t("explore.trace.passes", { n: passes.length })}</p>
            <button type="button" className="btn btn--small" onClick={() => setRun((x) => x + 1)}>
              {t("explore.trace.replay")}
            </button>
          </div>
          {passes.map((c, i) => (
            <Pass key={`${c.searched[0]!.documentId}-${i}`} c={c} model={model} n={i + 1} run={run} last={i === passes.length - 1} />
          ))}
        </article>
      ) : (
        <p>{t("explore.missing")}</p>
      )}
    </div>
  );
}
