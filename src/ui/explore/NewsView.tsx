// From one sentence of a Seoul Economic Daily report to the official clause (D-028). The model's
// reading of the sentence is a proposal; the clause the engine matched and the two-role check
// are what the screen states as record.
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { checkOf, NEWS, type NewsClaim } from "./data";

type Relation = "same" | "different";

/** Whether the report and the official record point the same way. Only for checked pairs. */
export function relationOf(c: NewsClaim): Relation | null {
  const r = c.located.finalResult;
  if (!r || c.claimByModel === "unclear") return null;
  if (c.claimByModel === "not_included") return r === "no_root" ? "same" : "different";
  return r === "root_found" ? "same" : "different";
}

function Claim({ c, model }: { c: NewsClaim; model: ScanModel | null }) {
  const check = checkOf(model, c.located.verifiedPathId);
  const confirmed = !!check?.confirmed;
  const relation = confirmed ? relationOf(c) : null;
  return (
    <li className={`claim${confirmed ? " claim--checked" : ""}`}>
      {c.quote ? <blockquote className="claim__quote">{c.quote}</blockquote> : <p className="claim__quote claim__quote--withheld">{t("explore.news.quoteWithheld")}</p>}
      <dl className="claim__facts">
        <dt>{t("explore.news.reportSays")}</dt>
        <dd>{t(`explore.news.claim.${c.claimByModel}`, { provision: c.provision })}</dd>
        <dt>{t("explore.news.inBill")}</dt>
        <dd>{c.located.anchor ? t("explore.news.located", { anchor: c.located.anchor, title: c.located.title ?? "" }) : t("explore.news.notLocated")}</dd>
        {c.located.anchor ? (
          <>
            <dt>{t("explore.news.inLaw")}</dt>
            <dd>{c.located.finalResult === "root_found" ? t("explore.news.finalRoot", { anchor: c.located.finalAnchor ?? "" }) : t("explore.news.finalNone")}</dd>
          </>
        ) : null}
      </dl>
      <p className={`claim__status claim__status--${confirmed ? "checked" : "candidate"}`}>
        {confirmed ? (relation ? t(`explore.news.relation.${relation}`) : t("explore.news.checked")) : t("explore.news.candidate")}
      </p>
    </li>
  );
}

export function NewsView({ modelOf }: { modelOf: (caseId: string) => ScanModel | null }) {
  return (
    <div className="news">
      <p className="explore__intro">{t("explore.news.intro")}</p>
      {NEWS.flatMap((file) =>
        file.articles.map((a) => {
          const model = modelOf(a.caseId);
          const ordered = [...a.claims].sort((x, y) => Number(!!checkOf(model, y.located.verifiedPathId)?.confirmed) - Number(!!checkOf(model, x.located.verifiedPathId)?.confirmed));
          return (
            <article key={a.inputId} className="article">
              <header className="article__head">
                <h3 className="article__title" lang={a.language}>
                  {a.title}
                </h3>
                <p className="article__meta">
                  {t("explore.news.source", { publisher: a.publisher, date: a.date })}{" "}
                  <a href={a.url} target="_blank" rel="noreferrer">
                    {t("explore.news.open")}
                  </a>
                </p>
              </header>
              <ul className="claims">
                {ordered.map((c, i) => (
                  <Claim key={i} c={c} model={model} />
                ))}
              </ul>
            </article>
          );
        }),
      )}
      <p className="explore__note">{t("explore.news.run", { model: NEWS[0]?.model ?? "", date: (NEWS[0]?.runAt ?? "").slice(0, 10) })}</p>
    </div>
  );
}
