// From one sentence of a Seoul Economic Daily report to the official clause (D-028). Pick a
// sentence and the path draws itself: the report, the model's reading (a proposal), the clause in
// the original bill, its root in the final law, and whether two roles checked it.
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { checkOf, NEWS, type NewsArticle, type NewsClaim, traceFor } from "./data";
import { artName } from "./names";
import { go, hrefOf } from "./router";

type Relation = "same" | "different";

/** Whether the report and the official record point the same way. Only for checked pairs. */
export function relationOf(c: NewsClaim): Relation | null {
  const r = c.located.finalResult;
  if (!r || c.claimByModel === "unclear") return null;
  if (c.claimByModel === "not_included") return r === "no_root" ? "same" : "different";
  return r === "root_found" ? "same" : "different";
}

const ARTICLES: NewsArticle[] = NEWS.flatMap((f) => f.articles);

/** Claims grouped by the sentence they came from, in the order of the article. */
function sentencesOf(a: NewsArticle): { quote: string | null; claims: { c: NewsClaim; i: number }[] }[] {
  const out: { quote: string | null; key: string; claims: { c: NewsClaim; i: number }[] }[] = [];
  a.claims.forEach((c, i) => {
    const key = c.quote ?? `withheld-${(c as { quoteStart?: number }).quoteStart ?? i}`;
    const last = out[out.length - 1];
    if (last && last.key === key) last.claims.push({ c, i });
    else out.push({ quote: c.quote, key, claims: [{ c, i }] });
  });
  return out;
}

function Path({ a, c, model }: { a: NewsArticle; c: NewsClaim; model: ScanModel | null }) {
  const check = checkOf(model, c.located.verifiedPathId);
  const confirmed = !!check?.confirmed;
  const relation = confirmed ? relationOf(c) : null;
  const trace = traceFor(a.caseId, c.located.anchor);
  const votes = c.votes ?? [];
  return (
    <ol className="flow" aria-live="polite">
      <li className="flow__node flow__node--news">
        <span className="flow__label">{t("explore.news.step.report")}</span>
        {c.quote ? <blockquote lang={a.language}>{c.quote}</blockquote> : <p className="flow__muted">{t("explore.news.quoteWithheld")}</p>}
      </li>
      <li className="flow__node flow__node--ai">
        <span className="flow__label">
          {t("explore.news.step.ai")} <span className="chip chip--candidate">{t("explore.news.proposal")}</span>
        </span>
        <p>
          <strong>{t(`explore.news.claim.${c.claimByModel}`, { provision: c.provision })}</strong>
        </p>
        {votes.length ? (
          <p className="votes">
            <span className="votes__label">{t("explore.news.votes", { n: votes.length })}</span>
            {votes.map((v, i) => (
              <span key={i} className={`vote${v === c.located.anchor ? " vote--kept" : ""}`}>
                {v ? artName(v) : t("explore.news.voteNone")}
              </span>
            ))}
          </p>
        ) : null}
      </li>
      <li className="flow__node flow__node--bill">
        <span className="flow__label">{t("explore.news.inBill")}</span>
        {c.located.anchor ? (
          <p>
            <strong>{artName(c.located.anchor)}</strong> {c.located.title}
          </p>
        ) : (
          <p className="flow__muted">{t("explore.news.notLocated")}</p>
        )}
      </li>
      {c.located.anchor ? (
        <li className={`flow__node flow__node--law flow__node--${c.located.finalResult === "root_found" ? "found" : "none"}`}>
          <span className="flow__label">{t("explore.news.inLaw")}</span>
          <p>{c.located.finalResult === "root_found" ? t("explore.news.finalRoot", { anchor: artName(c.located.finalAnchor) }) : t("explore.news.finalNone")}</p>
        </li>
      ) : null}
      <li className={`flow__node flow__node--status flow__node--${confirmed ? "checked" : "candidate"}`}>
        <span className={`chip chip--${confirmed ? "checked" : "candidate"}`}>{t(confirmed ? "explore.status.checked" : "explore.status.candidate")}</span>
        <p>{confirmed ? (relation ? t(`explore.news.relation.${relation}`) : t("explore.news.checked")) : t("explore.news.candidate")}</p>
        <p className="flow__links">
          {trace ? <a href={hrefOf({ page: "trace", id: trace.id })}>{t("explore.news.openTrace")}</a> : null}
          {c.located.anchor ? <a href={hrefOf({ page: "genome", anchor: c.located.anchor })}>{t("explore.news.openMap")}</a> : null}
        </p>
      </li>
    </ol>
  );
}

export function NewsPage({ modelOf, article, claim }: { modelOf: (caseId: string) => ScanModel | null; article: string | null; claim: number | null }) {
  const a = ARTICLES.find((x) => x.inputId === article) ?? ARTICLES[0];
  if (!a) return <p className="page">{t("explore.missing")}</p>;
  const model = modelOf(a.caseId);
  const at = claim !== null && a.claims[claim] ? claim : 0;
  const c = a.claims[at]!;
  const pick = (i: number) => go({ page: "news", article: a.inputId, claim: i }, true);

  return (
    <div className="page page--news">
      <header className="page__head">
        <p className="page__eyebrow">{t("explore.nav.news")}</p>
        <h1 className="page__title">{t("explore.news.title")}</h1>
        <p className="page__lede">{t("explore.news.intro")}</p>
      </header>

      <nav className="articles" aria-label={t("explore.news.articlesLabel")}>
        {ARTICLES.map((x) => (
          <a key={x.inputId} className="articles__tab" href={hrefOf({ page: "news", article: x.inputId, claim: null })} aria-current={x.inputId === a.inputId ? "page" : undefined}>
            <span className="articles__lang">{t(`explore.news.lang.${x.language}`)}</span>
            <span className="articles__title" lang={x.language}>
              {x.title}
            </span>
          </a>
        ))}
      </nav>

      <div className="newsroom">
        <article className="paper">
          <header className="paper__head">
            <p className="paper__meta">
              {t("explore.news.source", { publisher: a.publisher, date: a.date })}{" "}
              <a href={a.url} target="_blank" rel="noreferrer">
                {t("explore.news.open")}
              </a>
            </p>
            <h2 className="paper__title" lang={a.language}>
              {a.title}
            </h2>
            <p className="paper__hint">{t("explore.news.pickHint")}</p>
          </header>
          <div className="paper__body">
            {sentencesOf(a).map((s, k) => (
              <div key={k} className="sentence">
                {s.quote ? (
                  <p className="sentence__text" lang={a.language}>
                    {s.quote}
                  </p>
                ) : (
                  <p className="sentence__text sentence__text--withheld">{t("explore.news.quoteWithheld")}</p>
                )}
                <p className="sentence__claims">
                  {s.claims.map(({ c: x, i }) => {
                    const ok = !!checkOf(model, x.located.verifiedPathId)?.confirmed;
                    return (
                      <button key={i} type="button" className={`claimchip${ok ? " claimchip--checked" : ""}`} aria-pressed={i === at} onClick={() => pick(i)}>
                        <span className="claimchip__dot" aria-hidden="true" />
                        {x.provision}
                        {x.located.anchor ? <span className="claimchip__anchor">{artName(x.located.anchor)}</span> : null}
                      </button>
                    );
                  })}
                </p>
              </div>
            ))}
          </div>
        </article>
        <aside className="newsroom__path" aria-label={t("explore.news.pathLabel")}>
          <Path a={a} c={c} model={model} />
        </aside>
      </div>
      <p className="page__note">{t("explore.news.run", { model: NEWS[0]?.model ?? "", date: (NEWS[0]?.runAt ?? "").slice(0, 10) })}</p>
    </div>
  );
}
