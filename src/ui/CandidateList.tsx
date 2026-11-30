// Step 1 (extractor) and step 2 (evidence gate), side by side (D-025). A candidate is never a link:
// its gate line always reads "Not verified", and a proposal the guard dropped reads "Blocked".
// The quote itself is not shown, because a promise statement may come from another outlet's
// article (D-016); only the values the guard found inside it are listed.
import type { CandidateFields, GuardResult } from "../ai";
import { t } from "../i18n/t";

function FieldRow({ label, values }: { label: string; values: readonly string[] }) {
  return (
    <div className="candidate__field">
      <dt>{label}</dt>
      <dd>{values.length > 0 ? values.join(" · ") : t("form.candidate.notStated")}</dd>
    </div>
  );
}

function Fields({ fields }: { fields: CandidateFields }) {
  return (
    <dl className="candidate__fields">
      <FieldRow label={t("form.candidate.billNumbers")} values={fields.billNumbers} />
      <FieldRow label={t("form.candidate.lawNames")} values={fields.lawNames} />
      <FieldRow label={t("form.candidate.deadline")} values={fields.deadline ? [fields.deadline] : []} />
      <FieldRow label={t("form.candidate.action")} values={fields.action ? [fields.action] : []} />
    </dl>
  );
}

export function CandidateList({ result, id }: { result: GuardResult; id: string }) {
  return (
    <section className="candidate" aria-labelledby={`${id}-heading`} data-testid="candidate-list">
      <h4 id={`${id}-heading`}>{t("form.candidate.heading")}</h4>
      <p className="form__hint">{t("form.candidate.hint")}</p>
      {result.accepted.length === 0 && result.dropped.length === 0 ? (
        <p className="candidate__none">{t("form.candidate.none")}</p>
      ) : null}
      <ol className="candidate__items">
        {result.accepted.map((c) => (
          <li key={c.candidateId} className="candidate__item" data-origin={c.origin}>
            <div className="candidate__stage candidate__stage--extractor">
              <p className="candidate__stage-label">{t("form.candidate.stage1")}</p>
              <p className="candidate__origin">
                {c.origin === "ai" ? t("form.candidate.originAi", { model: c.extractor }) : t("form.candidate.originRule")}
              </p>
              <Fields fields={c.fields} />
            </div>
            <div className="candidate__stage candidate__stage--gate" data-gate="not_verified">
              <p className="candidate__stage-label">{t("form.candidate.stage2")}</p>
              <p className="candidate__gate">{t("form.candidate.gateCandidate")}</p>
            </div>
          </li>
        ))}
      </ol>
      {result.dropped.length > 0 ? (
        <>
          <h5>{t("form.candidate.blockedHeading")}</h5>
          <ul className="candidate__blocked">
            {result.dropped.map((d, i) => (
              <li key={i} className="candidate__item" data-gate="blocked">
                <p className="candidate__gate">{t("form.candidate.gateBlocked")}</p>
                <p>{t(`form.candidate.reason.${d.reason}`, { detail: d.detail ?? "" })}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
