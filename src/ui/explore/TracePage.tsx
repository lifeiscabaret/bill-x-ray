// Root finding: pick a clause, watch the engine align it with every unit of the later document,
// and read what it found next to the two-role check (D-027). The scan animation replays the
// recorded result; it computes nothing.
import { type CSSProperties, useEffect, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { AlignTrack } from "./AlignTrack";
import {
  type AlignClause, absenceOf, absencePathFor, type Check, checkOf, endDateOf, endVersionOf, languageOf, passesOf, sourceRow, sourceUrlOf, stageOf, TRACES, traceRoute,
  tracePathsOf, type TraceSpec, verdictOf,
} from "./data";
import { artName, docName, longDate, versionName } from "./names";
import { hrefOf } from "./router";
import { Terms, Translation, withNodes } from "./Translated";

const SCAN_MS = 1800;
const motionFull = () => typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
const bare = (anchor: string) => anchor.replace(/^Div\. [A-Z]+ /, "");

/** A strip of one tick per unit with a beam that sweeps it, then lights the unit at `hit`. */
export function ScanBar({ units, hit, flag, run }: { units: number; hit: number | null; flag: string | null; run: number }) {
  const [scanning, setScanning] = useState(motionFull);
  useEffect(() => {
    if (!motionFull()) return;
    setScanning(true);
    const id = window.setTimeout(() => setScanning(false), SCAN_MS);
    return () => window.clearTimeout(id);
  }, [run]);
  const n = Math.max(units, 1);
  const w = 1000 / n;
  return (
    <div className={`scan${scanning ? " is-scanning" : " is-done"}${hit === null ? " scan--none" : ""}`} style={{ "--scan-ms": `${SCAN_MS}ms` } as CSSProperties}>
      <svg className="scan__svg" viewBox="0 0 1000 56" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <rect key={i} className={`scan__tick${i === hit ? " is-hit" : ""}`} x={i * w + (n > 200 ? 0 : 1)} y="8" width={Math.max(w - (n > 200 ? 0 : 2), 0.8)} height="40" style={{ "--p": i / n } as CSSProperties} />
        ))}
        <rect className="scan__beam" x="-40" y="0" width="40" height="56" />
      </svg>
      {hit !== null && flag ? (
        <span className="scan__flag" style={{ left: `${((hit + 0.5) / n) * 100}%` }}>
          {flag}
        </span>
      ) : null}
    </div>
  );
}

function ScanStrip({ c, units, doc, run }: { c: AlignClause; units: number; doc: string; run: number }) {
  const hit = c.result === "root_found" && c.to?.documentId === doc ? c.toIndex : null;
  return <ScanBar units={units} hit={hit} flag={c.to ? artName(bare(c.to.anchor)) : null} run={run} />;
}

// The same way the root page writes a record: the role, then the date written out in the reader's language.
const rolesOf = (a: string, aDate: string, b: string | null, bDate: string | null) =>
  b ? t("explore.check.roles", { a, aDate: longDate(aDate), b, bDate: longDate(bDate ?? "") }) : t("explore.check.roleOne", { a, aDate: longDate(aDate) });

/**
 * A checked absence in its own three parts (review of 2026-12-01, item 1-1): the original clause,
 * the final version that was searched as a whole, and how. The row of the searched version that
 * the contract needs is about another article, so its title is not shown here.
 */
function AbsenceCard({ pathId, model }: { pathId: string; model: ScanModel | null }) {
  const a = absenceOf(model, pathId);
  if (!a) return null;
  // The searched words stay as they were searched, marked with the searched text's language.
  const terms = <Terms terms={a.terms} lang={languageOf(model, a.version)} />;
  const scope = a.scope === "whole_text" ? t("explore.check.scopeWhole", { doc: docName(a.version.documentId) }) : t("explore.check.scopeArticles", { doc: docName(a.version.documentId), articles: a.scope.articles.map(artName).join(", ") });
  return (
    <div className="checkcard checkcard--ok">
      <p className="checkcard__head">
        <span className="chip chip--checked">{t("explore.status.checked")}</span>
        <span>{withNodes("explore.check.absence", { terms })}</span>
      </p>
      <dl className="checkcard__parts">
        <div>
          <dt>{t("explore.check.part.clause")}</dt>
          <dd>
            {a.clause ? (
              <>
                <strong>{t("explore.check.row", { doc: docName(a.clause.documentId), anchor: artName(a.clause.anchor) })}</strong>{" "}
                <span className="checkcard__roles">{rolesOf(a.clause.check.checkedBy ?? "", a.clause.check.checkedAt ?? "", a.clause.check.confirmedBy, a.clause.check.confirmedAt)}</span>{" "}
                {a.clause.check.url ? (
                  <a href={a.clause.check.url} target="_blank" rel="noreferrer">
                    {t("explore.check.open")}
                  </a>
                ) : null}
              </>
            ) : (
              t("timing.unknown")
            )}
          </dd>
        </div>
        <div>
          <dt>{t("explore.check.part.searched")}</dt>
          <dd>
            <strong>{scope}</strong>{" "}
            {a.version.sourceUrl ? (
              <a href={a.version.sourceUrl} target="_blank" rel="noreferrer">
                {t("explore.check.open")}
              </a>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>{t("explore.check.part.method")}</dt>
          <dd>
            {withNodes("explore.check.method", { terms })} <span className="checkcard__roles">{rolesOf(a.roles.a, a.roles.aDate, a.roles.b, a.roles.bDate)}</span>
          </dd>
        </div>
      </dl>
      <p className="checkcard__limit">{t("explore.check.wordsOnly")}</p>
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
  if (check.kind === "not_included") return <AbsenceCard pathId={check.pathId} model={model} />;
  return (
    <div className="checkcard checkcard--ok">
      <p className="checkcard__head">
        <span className="chip chip--checked">{t("explore.status.checked")}</span>
        <span>{t("explore.check.confirmed")}</span>
      </p>
      <ul className="checkcard__rows">
        {check.rows.map((e) => (
          <li key={e.evidenceId}>
            <strong>{t("explore.check.row", { doc: docName(e.documentId), anchor: artName(e.anchor) })}</strong>
            <span className="checkcard__roles">{rolesOf(e.check.checkedBy ?? "", e.check.checkedAt ?? "", e.check.confirmedBy, e.check.confirmedAt)}</span>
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

/**
 * The bill's path and the clause's path, kept apart (review of 2026-12-01, item 2): a bill
 * number can go on to one law while one of its clauses becomes law in another. The status is
 * the case path's own; the date is the latest the case records for the end version; the extra
 * official link of each path is copy (explore.paths.href).
 */
function TracePaths({ q, model }: { q: TraceSpec; model: ScanModel | null }) {
  const paths = tracePathsOf(model, q);
  if (paths.length === 0) return null;
  return (
    <section className="tpaths" aria-label={t("explore.paths.label")}>
      <p className="tpaths__title">{t("explore.paths.title")}</p>
      <ul className="tpaths__list">
        {paths.map((p) => {
          const check = checkOf(model, p.pathId);
          const date = endDateOf(model, p.pathId);
          const end = endVersionOf(model, p.pathId);
          const url = end ? sourceUrlOf(model, end) : null;
          return (
            <li key={p.pathId} className={`tpaths__item tpaths__item--${p.track}`}>
              <span className="tpaths__track">{t(`explore.paths.track.${p.track}`)}</span>
              <strong className="tpaths__text">{t(`explore.q.${p.key}`, { date: date ? longDate(date) : t("explore.paths.noDate") })}</strong>
              <span className={`chip chip--${check?.confirmed ? "checked" : "candidate"}`}>{t(check?.confirmed ? "explore.status.checked" : "explore.status.candidate")}</span>
              <span className="tpaths__links">
                {url ? (
                  <a href={url} target="_blank" rel="noreferrer">
                    {t("explore.check.open")}
                  </a>
                ) : null}
                <a href={t(`explore.paths.href.${p.key}`)} target="_blank" rel="noreferrer">
                  {t(`explore.paths.link.${p.key}`)}
                </a>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="tpaths__note">{t("explore.paths.note")}</p>
    </section>
  );
}

function Pass({ c, model, n, run, last }: { c: AlignClause; model: ScanModel | null; n: number; run: number; last: boolean }) {
  const searched = c.searched[0]!;
  const pathId = c.verifiedPathId ?? (c.result === "no_root" ? absencePathFor(model, c.from, searched) : null);
  const check = checkOf(model, pathId);
  const verdict = verdictOf(c, check?.kind);
  const moved = c.result === "root_found" && c.to && bare(c.from.anchor) !== bare(c.to.anchor) && c.to.documentId !== c.from.documentId;
  // A document with two versions in the case is named with its stage, so the enrolled text does
  // not read as the introduced one (review of 2026-12-01, item 2).
  const searchedName = versionName(searched.documentId, stageOf(model, searched));
  return (
    <section className={`pass pass--${verdict}`} aria-label={t(`explore.verdict.${verdict}`)}>
      <header className="pass__head">
        <span className="pass__n" aria-hidden="true">
          {n}
        </span>
        <p className="pass__what">{t("explore.trace.scanning", { doc: searchedName, units: searched.units })}</p>
      </header>
      <ScanStrip c={c} units={searched.units} doc={searched.documentId} run={run} />
      <div className="pass__result">
        <p className={`stamp stamp--${verdict}`}>{t(`explore.verdict.${verdict}`)}</p>
        {c.result === "root_found" && c.to ? (
          <p className="pass__found">{t("explore.engine.found", { units: searched.units, doc: versionName(c.to.documentId, stageOf(model, c.to)), anchor: artName(c.to.anchor) })}</p>
        ) : (
          <p className="pass__found">{t("explore.engine.none", { doc: searchedName, units: searched.units })}</p>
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
        <AlignTrack
          segments={c.segments}
          fromLabel={t("explore.ladder.side", { doc: docName(c.from.documentId), anchor: artName(c.from.anchor) })}
          toLabel={t("explore.ladder.side", { doc: docName(c.to.documentId), anchor: artName(c.to.anchor) })}
          fromLang={languageOf(model, c.from)}
          toLang={languageOf(model, c.to)}
        />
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
  const specimen = row?.excerpt ?? first?.texts?.from ?? "";
  const [run, setRun] = useState(0);

  return (
    <div className="page page--trace">
      <header className="page__head">
        <h1 className="page__title">{t("explore.trace.title")}</h1>
        <p className="page__lede">{t("explore.trace.lede")}</p>
      </header>

      <nav className="picker" aria-label={t("explore.questionsLabel")}>
        {TRACES.map((x) => (
          <a key={x.id} className="picker__card" href={hrefOf(traceRoute(x.id))} aria-current={x.id === q.id ? "page" : undefined}>
            <span className="picker__tag">{t(`explore.q.${x.id}Tag`)}</span>
            <span className="picker__text">{t(`explore.q.${x.id}`)}</span>
          </a>
        ))}
      </nav>

      {first ? (
        <article className="trace" key={q.id}>
          <h2 className="trace__question">{t(`explore.q.${q.id}`)}</h2>
          <TracePaths q={q} model={model} />
          <section className="specimen">
            <p className="specimen__label">{t("explore.step.source")}</p>
            <p className="specimen__where">
              <strong>{t("explore.ladder.side", { doc: versionName(first.from.documentId, stageOf(model, first.from)), anchor: artName(row?.anchor ?? first.from.anchor) })}</strong>
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  {t("explore.check.open")}
                </a>
              ) : null}
            </p>
            <blockquote className="specimen__text" lang={languageOf(model, first.from)}>
              {specimen}
            </blockquote>
            <Translation of={specimen} className="specimen__translation" />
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
