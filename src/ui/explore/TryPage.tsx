// "Try your own text": a person pastes one clause and a later document, and the engine aligns
// them in a Web Worker in this browser (spec sequence-alignment, Requirement 5.2, task 6).
// Whatever it finds is an engine candidate: this screen never says "Confirmed", because no
// person has checked the pasted text. Nothing pasted leaves the page.
import { useMemo, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { tokenize } from "../../compare/align";
import { BROWSER_CELLS } from "../../compare/align.worker";
import { alignInWorker, type WorkerResult } from "../../compare/alignClient";
import { clauseBody, pastedUnits, type SourceUnit } from "../../compare/units";
import { t } from "../../i18n/t";
import { loadExample, TRY_EXAMPLES, type TryExample } from "../../tryExamples";
import { AlignTrack } from "./AlignTrack";
import { CopyCitation, siteAddress } from "./Cite";
import { sourceRow } from "./data";
import { artName, docName } from "./names";
import { ScanBar } from "./TracePage";
import { Translation } from "./Translated";
import { nameOf, showsTranslations, translationOf } from "./translations";

type Run =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; result: WorkerResult; units: SourceUnit[]; n: number; source: string; langs: { clause?: string; doc?: string } };

/** Source tokens times all unit tokens: the size the engine refuses above its browser limit. */
export function cellsOf(source: string, units: SourceUnit[]): number {
  const a = tokenize(source).length;
  return a * units.reduce((n, u) => n + tokenize(u.text).length, 0);
}

function Result({ r, run }: { r: Extract<Run, { kind: "done" }>; run: number }) {
  const res = r.result;
  if (!res.ok) {
    const key = res.reason === "too_costly" ? "tooCostly" : res.reason === "timeout" ? "timeout" : "noWorker";
    return (
      <section className="pass pass--error" aria-live="polite">
        <p className="pass__found">{t(`explore.try.${key}`)}</p>
      </section>
    );
  }
  const found = res.result === "root_found";
  const unit = found ? r.units[res.index] : null;
  return (
    <section className={`pass pass--${found ? "carried" : "not_found"}`} aria-label={t(found ? "explore.try.stamp.found" : "explore.try.stamp.none")} aria-live="polite">
      <header className="pass__head">
        <p className="pass__what">{t("explore.try.aligned", { n: r.n })}</p>
      </header>
      <ScanBar units={r.n} hit={found ? res.index : null} flag={unit ? artName(unit.anchor) : null} run={run} />
      <div className="pass__result">
        <p className={`stamp stamp--${found ? "carried" : "not_found"}`}>{t(found ? "explore.try.stamp.found" : "explore.try.stamp.none")}</p>
        <p className="pass__found">{found && unit ? t("explore.try.found", { n: r.n, anchor: artName(unit.anchor), title: nameOf(unit.title) }) : t("explore.try.none", { n: r.n })}</p>
      </div>
      {found && unit ? (
        res.segments ? (
          <AlignTrack
            segments={res.segments}
            title={t("explore.try.trackTitle")}
            fromLabel={t("explore.try.yourClause")}
            toLabel={`${artName(unit.anchor)}${unit.title ? ` ${nameOf(unit.title)}` : ""}`}
            fromLang={r.langs.clause}
            toLang={r.langs.doc}
          />
        ) : (
          <p className="pass__next">{t("explore.try.segmentsRefused")}</p>
        )
      ) : translationOf(r.source) ? (
        // Nothing to align against: the English screen still gives the pasted clause in English when it is an official text the table holds.
        <p className="pass__clause">
          <span className="track__label">{t("explore.try.yourClause")}</span>
          <Translation of={r.source} />
        </p>
      ) : null}
      <div className="checkcard checkcard--none">
        <span className="chip chip--candidate">{t("explore.status.candidate")}</span>
        <p>{t("explore.try.candidate")}</p>
      </div>
      <div className="pass__cite">
        <CopyCitation
          text={[
            found && unit ? t("explore.try.found", { n: r.n, anchor: artName(unit.anchor), title: nameOf(unit.title) }) : t("explore.try.none", { n: r.n }),
            `${t("explore.status.candidate")}: ${t("explore.try.candidate")}`,
            t("explore.cite.pasted"),
            t("explore.cite.via", { url: siteAddress("#/try") }),
          ].join("\n")}
        />
      </div>
    </section>
  );
}

export function TryPage({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const [clause, setClause] = useState("");
  const [doc, setDoc] = useState("");
  const [state, setState] = useState<Run>({ kind: "idle" });
  const [run, setRun] = useState(0);
  const [loading, setLoading] = useState<TryExample["id"] | null>(null);
  // The language of an example's official text, kept as its language mark until the box is
  // edited; a person's own text has no known language.
  const [langs, setLangs] = useState<{ clause?: string; doc?: string }>({});
  const resultRef = useRef<HTMLDivElement>(null);

  const source = useMemo(() => clauseBody(clause), [clause]);
  const split = useMemo(() => pastedUnits(doc), [doc]);
  const cells = useMemo(() => (source && split.units.length ? cellsOf(source, split.units) : 0), [source, split]);
  const tooLong = cells > BROWSER_CELLS;
  const ready = source.length > 0 && split.units.length > 0 && state.kind !== "running";

  const pick = async (ex: TryExample) => {
    setLoading(ex.id);
    try {
      const texts = await loadExample(ex.id, (from) => sourceRow(modelOf(ex.caseId), from)?.excerpt ?? null);
      const lang = modelOf(ex.caseId)?.case.documents.find((d) => d.documentId === ex.documentId)?.language;
      setClause(texts.clause);
      setDoc(texts.document);
      setLangs({ clause: lang, doc: lang });
      setState({ kind: "idle" });
    } finally {
      setLoading(null);
    }
  };

  const start = async () => {
    if (!ready) return;
    setState({ kind: "running" });
    const units = split.units;
    const result = await alignInWorker(source, units.map((u) => ({ anchor: u.anchor, text: u.text })));
    setState({ kind: "done", result, units, n: units.length, source, langs });
    setRun((x) => x + 1);
    resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="page page--try">
      <header className="page__head">
        <h1 className="page__title">{t("explore.try.title")}</h1>
        <p className="page__lede">{t("explore.try.lede")}</p>
      </header>

      <div className="examples" role="group" aria-label={t("explore.try.examplesLabel")}>
        <span className="examples__label">{t("explore.try.examplesLabel")}</span>
        {TRY_EXAMPLES.map((ex) => (
          <button key={ex.id} type="button" className="filter" disabled={loading !== null} onClick={() => void pick(ex)}>
            {t(`explore.try.example.${ex.id}`, { anchor: artName(ex.anchor), doc: docName(ex.documentId) })}
          </button>
        ))}
      </div>
      {/* The examples are official Korean texts: the engine aligns the words as written, so on the English screen this says why the boxes are not in English (D-035). */}
      {showsTranslations() ? <p className="examples__note">{t("explore.try.exampleNote")}</p> : null}

      <div className="tryform">
        <label className="tryform__box">
          <span className="tryform__label">{t("explore.try.clauseLabel")}</span>
          <span className="tryform__hint">{t("explore.try.clauseHint")}</span>
          <textarea
            value={clause}
            lang={langs.clause}
            onChange={(e) => {
              setClause(e.target.value);
              setLangs((l) => ({ ...l, clause: undefined }));
            }}
            rows={9}
            spellCheck={false}
          />
          <span className="tryform__meta">{t("explore.try.chars", { n: [...source].length })}</span>
        </label>
        <label className="tryform__box">
          <span className="tryform__label">{t("explore.try.docLabel")}</span>
          <span className="tryform__hint">{t("explore.try.docHint")}</span>
          <textarea
            value={doc}
            lang={langs.doc}
            onChange={(e) => {
              setDoc(e.target.value);
              setLangs((l) => ({ ...l, doc: undefined }));
            }}
            rows={9}
            spellCheck={false}
          />
          <span className="tryform__meta">{split.units.length ? t(`explore.try.shape.${split.shape}`, { n: split.units.length }) : t("explore.try.noUnits")}</span>
        </label>
      </div>

      <div className="trace__bar">
        <p>{tooLong ? t("explore.try.tooLongBefore") : t("explore.try.privacy")}</p>
        <button type="button" className="btn btn--primary" disabled={!ready} onClick={() => void start()}>
          {state.kind === "running" ? t("explore.try.running") : t("explore.try.run")}
        </button>
      </div>

      <div ref={resultRef}>{state.kind === "done" ? <Result r={state} run={run} /> : null}</div>
    </div>
  );
}
