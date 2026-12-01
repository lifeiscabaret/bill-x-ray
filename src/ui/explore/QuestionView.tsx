// "Did that clause make it into the final law?" One question per traced clause; each answer is
// the engine's result, the stretch of official text it matched, and the two-role check.
import { useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { type AlignClause, ALIGNMENTS, absencePathFor, checkOf, type Check, sourceRow, sourceUrlOf, verdictOf } from "./data";
import { Ladder } from "./Ladder";

interface Question {
  id: string;
  caseId: string;
  anchor: string;
}

/** The questions in the order they are asked; their words are in the dictionary under explore.q. */
export const QUESTIONS: Question[] = [
  { id: "kr15", caseId: "kr-semiconductor-special-act", anchor: "제15조" },
  { id: "kr34", caseId: "kr-semiconductor-special-act", anchor: "제34조" },
  { id: "us2", caseId: "us-116-hr748", anchor: "SEC. 2" },
];

const passesOf = (q: Question): AlignClause[] =>
  ALIGNMENTS.find((a) => a.caseId === q.caseId)?.clauses.filter((c) => c.from.anchor === q.anchor) ?? [];

function CheckBlock({ check, model }: { check: Check | null; model: ScanModel | null }) {
  if (!check || !check.confirmed) return <p className="answer__check answer__check--none">{t("explore.check.none")}</p>;
  const path = model?.case.paths.find((p) => p.pathId === check.pathId);
  const absence = path?.kind === "not_included" ? path.absenceCheck : null;
  return (
    <div className="answer__check answer__check--ok">
      <p>
        <strong>{t("explore.check.confirmedLabel")}</strong>{" "}
        {absence ? t("explore.check.absence", { terms: absence.searchedFor.join(", ") }) : t("explore.check.confirmed")}
      </p>
      <ul className="answer__rows">
        {check.rows.map((e) => (
          <li key={e.evidenceId}>
            <span className="answer__anchor">{t("explore.check.row", { doc: e.documentId, anchor: e.anchor })}</span>{" "}
            <span className="answer__roles">
              {t("explore.check.roles", { a: e.check.checkedBy ?? "", aDate: e.check.checkedAt ?? "", b: e.check.confirmedBy ?? "", bDate: e.check.confirmedAt ?? "" })}
            </span>{" "}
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

function Pass({ c, model, first }: { c: AlignClause; model: ScanModel | null; first: boolean }) {
  const searched = c.searched[0]!;
  const pathId = c.verifiedPathId ?? (c.result === "no_root" ? absencePathFor(model, c.from, searched) : null);
  const check = checkOf(model, pathId);
  const verdict = verdictOf(c, check?.kind);
  const fromNo = c.from.anchor.replace(/^Div\. [A-Z]+ /, "");
  const toNo = c.to?.anchor.replace(/^Div\. [A-Z]+ /, "") ?? "";
  return (
    <section className={`answer answer--${verdict}`} aria-label={t(`explore.verdict.${verdict}`)}>
      <p className="answer__stamp">{t(`explore.verdict.${verdict}`)}</p>
      <h4 className="answer__step">{t("explore.step.engine")}</h4>
      {c.result === "root_found" && c.to ? (
        <>
          <p>{t("explore.engine.found", { units: searched.units, doc: c.to.documentId, anchor: c.to.anchor })}</p>
          {c.to.documentId !== c.from.documentId && fromNo !== toNo && c.to.documentId === searched.documentId && first ? (
            <p className="answer__hint">{t("explore.engine.numberChanged", { from: c.from.anchor, to: c.to.anchor })}</p>
          ) : null}
        </>
      ) : (
        <p>{t("explore.engine.none", { doc: searched.documentId, units: searched.units })}</p>
      )}
      <h4 className="answer__step">{t("explore.step.check")}</h4>
      <CheckBlock check={check} model={model} />
      {c.result === "root_found" && c.to && c.segments.length > 0 ? (
        <Ladder
          segments={c.segments}
          fromLabel={t("explore.ladder.side", { doc: c.from.documentId, anchor: c.from.anchor })}
          toLabel={t("explore.ladder.side", { doc: c.to.documentId, anchor: c.to.anchor })}
        />
      ) : null}
    </section>
  );
}

export function QuestionView({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  const [current, setCurrent] = useState(QUESTIONS[0]!.id);
  const q = QUESTIONS.find((x) => x.id === current)!;
  const model = modelOf(q.caseId);
  const passes = passesOf(q);
  const first = passes[0];
  const row = first ? sourceRow(model, first.from) : null;
  const url = first ? sourceUrlOf(model, first.from) : null;

  return (
    <div className="questions">
      <div className="questions__list" role="group" aria-label={t("explore.questionsLabel")}>
        {QUESTIONS.map((x) => (
          <button key={x.id} type="button" className="qcard" aria-pressed={x.id === current} onClick={() => setCurrent(x.id)}>
            <span className="qcard__tag">{t(`explore.q.${x.id}Tag`)}</span>
            <span className="qcard__text">{t(`explore.q.${x.id}`)}</span>
          </button>
        ))}
      </div>

      {first ? (
        <article className="question" aria-live="polite">
          <h3 className="question__title">{t(`explore.q.${q.id}`)}</h3>
          <section className="source">
            <h4 className="answer__step">{t("explore.step.source")}</h4>
            <p className="source__where">{t("explore.ladder.side", { doc: first.from.documentId, anchor: row?.anchor ?? first.from.anchor })}</p>
            <blockquote className="source__text">{row?.excerpt ?? first.texts?.from ?? ""}</blockquote>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer">
                {t("explore.check.open")}
              </a>
            ) : null}
          </section>
          {passes.map((c, i) => (
            <Pass key={`${c.searched[0]!.documentId}-${i}`} c={c} model={model} first={i === 0} />
          ))}
        </article>
      ) : (
        <p>{t("explore.missing")}</p>
      )}
    </div>
  );
}
