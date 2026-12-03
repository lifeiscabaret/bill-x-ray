// From one sentence of a Seoul Economic Daily report to the official clause (D-028). Pick a
// sentence and the path draws itself: the report, the model's reading (a proposal), the clause in
// the original bill, its root in the final law, and whether two roles checked it.
import type { ScanModel } from "../../contract";
import { getLanguage, t } from "../../i18n/t";
import { ALIGNMENTS, absenceOf, checkOf, directOf, languageOf, NEWS, type NewsArticle, type NewsClaim, sourceUrlOf, traceFor, traceRoute } from "./data";
import { artName } from "./names";
import { go, hrefOf } from "./router";
import { Recorded, Terms, Translation, withNodes } from "./Translated";
import { nameOf } from "./translations";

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

/** Whether a claim reads as checked: only through the path the screen draws, never a path it set aside. */
export function claimChecked(model: ScanModel | null, c: NewsClaim): boolean {
  return !directOf(c) && !!checkOf(model, c.located.verifiedPathId)?.confirmed;
}

/** The final law of a case's bill-wide map, for the link to its official text. */
const finalDocOf = (caseId: string) => ALIGNMENTS.find((x) => x.caseId === caseId)?.maps[0]?.searched ?? null;

function Votes({ votes, kept, where }: { votes: (string | null)[]; kept: string | null; where: "bill" | "law" }) {
  if (!votes.length) return null;
  return (
    <p className="votes">
      <span className="votes__label">{t(where === "law" ? "explore.news.votesLaw" : "explore.news.votesBill", { n: votes.length })}</span>
      {votes.map((v, i) => (
        <span key={i} className={`vote${v === kept ? " vote--kept" : ""}`}>
          {v ? artName(v) : t("explore.news.voteNone")}
        </span>
      ))}
    </p>
  );
}

/**
 * A claim whose provision the engine finds in the final law itself, where the path through the
 * original bill leads elsewhere (D-031; review of 2026-12-01, item 1-2): the final article is the
 * direct match, and its lineage in the original bill is shown as not verified, never borrowed.
 */
function DirectPath({ a, c, d, model }: { a: NewsArticle; c: NewsClaim; d: NonNullable<ReturnType<typeof directOf>>; model: ScanModel | null }) {
  const finalDoc = finalDocOf(a.caseId);
  const url = finalDoc ? sourceUrlOf(model, finalDoc) : null;
  const l = c.located;
  return (
    <>
      <li className="flow__node flow__node--law flow__node--found">
        <span className="flow__label">{t("explore.news.inLawDirect")}</span>
        <p>
          <strong>{artName(d.anchor)}</strong> {nameOf(d.title)}
        </p>
        {url ? (
          <p className="flow__links">
            <a href={url} target="_blank" rel="noreferrer">
              {t("explore.check.open")}
            </a>
          </p>
        ) : null}
      </li>
      <li className="flow__node flow__node--bill">
        <span className="flow__label">{t("explore.news.lineage")}</span>
        <p>{d.from.length ? t("explore.news.fromOriginal", { anchor: artName(d.anchor), from: d.from.map(artName).join(", ") }) : t("explore.news.onlyInFinal", { anchor: artName(d.anchor) })}</p>
        {l.anchor ? (
          <p className="flow__muted">
            {l.finalResult === "root_found" && l.finalAnchor
              ? t("explore.news.setAside", { bill: artName(l.anchor), root: artName(l.finalAnchor), anchor: artName(d.anchor) })
              : t("explore.news.setAsideNone", { bill: artName(l.anchor), anchor: artName(d.anchor) })}
          </p>
        ) : null}
      </li>
    </>
  );
}

function Path({ a, c, model }: { a: NewsArticle; c: NewsClaim; model: ScanModel | null }) {
  const direct = directOf(c);
  const check = direct ? null : checkOf(model, c.located.verifiedPathId);
  const confirmed = !!check?.confirmed;
  const relation = confirmed ? relationOf(c) : null;
  const absence = confirmed && check?.kind === "not_included" ? absenceOf(model, check.pathId) : null;
  const trace = direct ? null : traceFor(a.caseId, c.located.anchor);
  const mapAnchor = direct ? `to:${direct.anchor}` : c.located.anchor;
  return (
    <ol className="flow" aria-live="polite">
      <li className="flow__node flow__node--news">
        <span className="flow__label">{t("explore.news.step.report")}</span>
        {c.quote ? (
          <>
            <blockquote lang={a.language}>{c.quote}</blockquote>
            <Translation of={c.quote} />
          </>
        ) : (
          <p className="flow__muted">{t("explore.news.quoteWithheld")}</p>
        )}
      </li>
      <li className="flow__node flow__node--ai">
        <span className="flow__label">
          {t("explore.news.step.ai")} <span className="chip chip--candidate">{t("explore.news.proposal")}</span>
        </span>
        <p>
          <strong>{t(`explore.news.claim.${c.claimByModel}`, { provision: nameOf(c.provision) })}</strong>
        </p>
        {direct ? <Votes votes={c.finalVotes ?? []} kept={direct.anchor} where="law" /> : <Votes votes={c.votes ?? []} kept={c.located.anchor} where="bill" />}
      </li>
      {direct ? (
        <DirectPath a={a} c={c} d={direct} model={model} />
      ) : (
        <>
          <li className="flow__node flow__node--bill">
            <span className="flow__label">{t("explore.news.inBill")}</span>
            {c.located.anchor ? (
              <p>
                <strong>{artName(c.located.anchor)}</strong> {nameOf(c.located.title)}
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
        </>
      )}
      <li className={`flow__node flow__node--status flow__node--${confirmed ? "checked" : "candidate"}`}>
        <span className={`chip chip--${confirmed ? "checked" : "candidate"}`}>{t(confirmed ? "explore.status.checked" : "explore.status.candidate")}</span>
        <p>
          {confirmed
            ? absence && relation === "same"
              ? withNodes("explore.news.relation.sameAbsence", { terms: <Terms terms={absence.terms} lang={languageOf(model, absence.version)} /> })
              : relation
                ? t(`explore.news.relation.${relation}`)
                : t("explore.news.checked")
            : t("explore.news.candidate")}
        </p>
        {absence ? <p className="flow__muted">{t("explore.check.wordsOnly")}</p> : null}
        <p className="flow__links">
          {trace ? <a href={hrefOf(traceRoute(trace.id))}>{t("explore.news.openTrace")}</a> : null}
          {mapAnchor ? <a href={hrefOf({ page: "genome", anchor: mapAnchor })}>{t("explore.news.openMap")}</a> : null}
        </p>
      </li>
    </ol>
  );
}

export function NewsPage({ modelOf, article, claim }: { modelOf: (caseId: string) => ScanModel | null; article: string | null; claim: number | null }) {
  // With no article in the address, the edition in the reader's language opens first.
  const a = ARTICLES.find((x) => x.inputId === article) ?? ARTICLES.find((x) => x.language === getLanguage()) ?? ARTICLES[0];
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
            {/* A headline the table translates reads in the page's language; the paper below keeps the original. */}
            <span className="articles__title" lang={nameOf(x.title) === x.title ? x.language : undefined}>
              {nameOf(x.title)}
            </span>
          </a>
        ))}
      </nav>

      <div className="newsroom">
        <article className="paper">
          <header className="paper__head">
            <p className="paper__meta">
              {t("explore.news.source", { publisher: nameOf(a.publisher), date: a.date })}{" "}
              <a href={a.url} target="_blank" rel="noreferrer">
                {t("explore.news.open")}
              </a>
            </p>
            <h2 className="paper__title">
              <Recorded value={a.title} english={nameOf(a.title)} lang={a.language} />
            </h2>
            <p className="paper__hint">{t("explore.news.pickHint")}</p>
          </header>
          <div className="paper__body">
            {sentencesOf(a).map((s, k) => (
              <div key={k} className="sentence">
                {s.quote ? (
                  <p className="sentence__text">
                    <span lang={a.language}>{s.quote}</span>
                    <Translation of={s.quote} className="sentence__translation" />
                  </p>
                ) : (
                  <p className="sentence__text sentence__text--withheld">{t("explore.news.quoteWithheld")}</p>
                )}
                <p className="sentence__claims">
                  {s.claims.map(({ c: x, i }) => {
                    const ok = claimChecked(model, x);
                    const direct = directOf(x);
                    const anchor = direct ? t("explore.news.finalArt", { anchor: artName(direct.anchor) }) : x.located.anchor ? t("explore.news.originalArt", { anchor: artName(x.located.anchor) }) : null;
                    return (
                      <button key={i} type="button" className={`claimchip${ok ? " claimchip--checked" : ""}`} aria-pressed={i === at} onClick={() => pick(i)}>
                        <span className="claimchip__dot" aria-hidden="true" />
                        <span className="claimchip__text">{nameOf(x.provision)}</span>
                        {anchor ? <span className="claimchip__anchor">{anchor}</span> : null}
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
      <p className="page__note">{t("explore.news.run", { date: (NEWS[0]?.runAt ?? "").slice(0, 10) })}</p>
    </div>
  );
}
