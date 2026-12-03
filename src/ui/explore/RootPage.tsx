// The root finder (#/root/<id>, 2026-12-03 redesign, third pass). One screen, no scrolling: the
// answer for one clause of the bill, the scan along the final law that found it, three facts
// (counts only, never a score, D-012; who checked it, D-027) and one button. The detail waits
// behind that button: the clause set syllable by syllable against the article where its words
// continue, the way a sequence alignment sets two strands against each other (or, for a clause not
// found, its text and the search both roles ran), and the full record with the official texts and
// the Seoul Economic Daily sentence the AI read, as a Proposal. It replays recorded results and
// computes nothing.
import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import type { ScanModel } from "../../contract";
import { t } from "../../i18n/t";
import { mutationCounts } from "./AlignTrack";
import { absenceOf, absencePathFor, type AlignClause, checkOf, languageOf, NEWS, type NewsClaim, passesOf, type Segment, sourceRow, sourceUrlOf, TRACES, type TraceSpec } from "./data";
import { artName, docName, longDate } from "./names";
import { Kor } from "./Kor";
import { Logo } from "./Logo";
import { hrefOf } from "./router";
import { Terms, Translation, withNodes } from "./Translated";
import { showsTranslations, translationOf } from "./translations";
import "./play.css";
import "./root.css";

/** The traces this page draws: one clause of one bill against one final text. */
export const ROOT_IDS = ["kr15", "kr34"];
const PER_ROW = 36;
const numOf = (anchor: string) => anchor.replace(/^제/, "").replace(/조.*$/, "");
const bare = (anchor: string) => anchor.replace(/\(.*\)$/s, "");

/** One column of the alignment: a syllable of the bill over a syllable of the law. */
interface Col {
  b: string | null;
  l: string | null;
  kind: "same" | "sub" | "ws";
  edit?: number;
}

/**
 * The segments as columns. A same stretch pairs its syllables one to one; a changed stretch
 * puts the bill's syllables over the law's, with a gap on the shorter side; a stretch that
 * differs only in spacing pairs the letters and leaves the extra spaces as blank columns.
 */
export function columnsOf(segments: Segment[]): Col[] {
  const out: Col[] = [];
  const ws = (c: string) => /\s/.test(c);
  let edit = 0;
  for (const s of segments) {
    if (s[0] === "same") {
      for (const c of s[1]) out.push({ b: c, l: c, kind: ws(c) ? "ws" : "same" });
    } else if (s[0] === "space") {
      const a = [...s[1]];
      const z = [...s[2]];
      let i = 0;
      let j = 0;
      while (i < a.length || j < z.length) {
        const ca = a[i];
        const cz = z[j];
        if (ca !== undefined && ca === cz) {
          out.push({ b: ca, l: cz, kind: ws(ca) ? "ws" : "same" });
          i++;
          j++;
        } else if (ca !== undefined && ws(ca)) {
          out.push({ b: " ", l: null, kind: "ws" });
          i++;
        } else if (cz !== undefined && ws(cz)) {
          out.push({ b: null, l: " ", kind: "ws" });
          j++;
        } else {
          out.push({ b: ca ?? null, l: cz ?? null, kind: "sub" });
          i++;
          j++;
        }
      }
    } else {
      edit += 1;
      const a = [...s[1].trimEnd()];
      const z = [...s[2].trimEnd()];
      const n = Math.max(a.length, z.length);
      for (let k = 0; k < n; k++) out.push({ b: a[k] ?? null, l: z[k] ?? null, kind: "sub", edit: k === 0 ? edit : undefined });
      const tail = s[1].length - s[1].trimEnd().length || s[2].length - s[2].trimEnd().length;
      if (tail) out.push({ b: " ", l: " ", kind: "ws" });
    }
  }
  return out;
}

const glyph = (c: string | null) => (c === null ? "–" : /\s/.test(c) ? "\u00a0" : c);

function Alignment({ c }: { c: AlignClause }) {
  const cols = columnsOf(c.segments);
  const counts = mutationCounts(c.segments);
  const rows: Col[][] = [];
  for (let i = 0; i < cols.length; i += PER_ROW) rows.push(cols.slice(i, i + PER_ROW));
  let bAt = 1;
  let lAt = 1;
  return (
    <figure className="aln">
      <figcaption className="aln__head">
        <span className="aln__title">{t("explore.root.alnTitle")}</span>
        <span className="aln__key aln__key--same">{t("explore.root.alnSame", { n: counts.same })}</span>
        <span className="aln__key aln__key--sub">{t("explore.root.alnSub", { n: counts.substitution + counts.insertion + counts.fromOnly })}</span>
        <span className="aln__key aln__key--gap">{t("explore.root.alnGap")}</span>
      </figcaption>
      <div className="aln__rows">
        {rows.map((row, r) => {
          const b0 = bAt;
          const l0 = lAt;
          bAt += row.filter((x) => x.b !== null).length;
          lAt += row.filter((x) => x.l !== null).length;
          return (
            <div key={r} className="aln__row" style={{ "--r": r } as CSSProperties}>
              <span className="aln__side aln__side--bill">
                {t("explore.root.alnBill", { anchor: artName(bare(c.from.anchor)) })} <i>{b0}</i>
              </span>
              <span className="aln__side aln__side--tick" aria-hidden="true" />
              <span className="aln__side aln__side--law">
                {t("explore.root.alnLaw", { anchor: artName(bare(c.to!.anchor)) })} <i>{l0}</i>
              </span>
              {row.map((x, i) => (
                <span key={i} className={`aln__col aln__col--${x.kind}${x.edit ? " is-start" : ""}`} style={{ gridColumn: i + 2 }}>
                  <b className="aln__b" lang="ko">
                    {glyph(x.b)}
                  </b>
                  <i className="aln__t" aria-hidden="true">
                    {x.kind === "same" ? "|" : x.edit ? <em className="aln__n">{x.edit}</em> : "\u00a0"}
                  </i>
                  <b className="aln__l" lang="ko">
                    {glyph(x.l)}
                  </b>
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </figure>
  );
}

/** The four substitutions in the team's English, struck and replaced the way a proof is marked. */
function Substitutions({ c }: { c: AlignClause }) {
  const edits = c.segments.filter((s): s is ["changed", string, string] => s[0] === "changed");
  if (!showsTranslations() || edits.length === 0) return null;
  const nothing = t("explore.ladder.nothing");
  return (
    <section className="subs">
      <p className="subs__title">{t("explore.root.subsTitle", { n: edits.length })}</p>
      <ol className="subs__list">
        {edits.map((s, i) => (
          <li key={i}>
            <s>{s[1].trim() ? (translationOf(s[1].trim()) ?? s[1].trim()) : nothing}</s> <span aria-hidden="true">→</span> {s[2].trim() ? (translationOf(s[2].trim()) ?? s[2].trim()) : nothing}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A strip of the final law's articles; the highlighter runs to the article the words continue in. */
function Scan({ units, hit, label }: { units: number; hit: number | null; label: string }) {
  return (
    <div className={`rscan${hit === null ? " rscan--none" : ""}`}>
      <div className="rscan__boxes" style={{ "--n": units, "--to": hit === null ? units : hit + 1 } as CSSProperties}>
        <span className="rscan__hl" aria-hidden="true" />
        {Array.from({ length: units }, (_, i) => (
          <span key={i} className={`rscan__box${i === hit ? " is-hit" : ""}`}>
            {i + 1}
          </span>
        ))}
      </div>
      <p className="rscan__label">
        {hit === null ? <span className="rscan__ring" aria-hidden="true" /> : null}
        {label}
      </p>
    </div>
  );
}

/** The search two roles ran for an absence: the words, where, and how many times they were found. */
function Search({ model, pathId }: { model: ScanModel | null; pathId: string }) {
  const a = absenceOf(model, pathId);
  if (!a) return null;
  const terms = <Terms terms={a.terms} lang={languageOf(model, a.version)} />;
  const scope = a.scope === "whole_text" ? t("explore.check.scopeWhole", { doc: docName(a.version.documentId) }) : t("explore.check.scopeArticles", { doc: docName(a.version.documentId), articles: a.scope.articles.map(artName).join(", ") });
  return (
    <section className="rsearch">
      <p className="rsearch__title">{t("explore.root.searchTitle")}</p>
      <div className="rsearch__box">
        <span className="rsearch__field">{terms}</span>
        <span className="rsearch__in">{t("explore.root.searchIn", { scope })}</span>
        <span className="rsearch__n">
          <b>{0}</b> {t("explore.root.searchFound")}
        </span>
      </div>
      <p className="rsearch__limit">{t("explore.check.wordsOnly")}</p>
    </section>
  );
}

/** The Seoul Economic Daily sentence the AI tied to this clause, in Korean. */
function claimFor(q: TraceSpec): { claim: NewsClaim; date: string; publisher: string } | null {
  for (const file of NEWS)
    for (const a of file.articles)
      if (a.caseId === q.caseId && a.language === "ko")
        for (const c of a.claims) if (c.located.anchor === q.anchor && c.quote) return { claim: c, date: a.date, publisher: a.publisher };
  return null;
}

function Stamp({ role, date, i }: { role: string; date: string | null; i: number }) {
  return (
    <div className="rstamp">
      <p className="rstamp__role">{t("explore.root.role", { role })}</p>
      <div className="rstamp__cell">
        {date ? (
          <span className="rstamp__mark" style={{ "--r": i ? "8deg" : "-6deg", animationDelay: `${0.4 + i * 0.32}s` } as CSSProperties}>
            <b>{t("explore.root.stampWord")}</b>
            <small>{t("explore.root.role", { role })}</small>
          </span>
        ) : (
          <span className="rstamp__empty">—</span>
        )}
      </div>
      <p className="rstamp__date">{date ? longDate(date) : t("explore.root.notYet")}</p>
    </div>
  );
}

/** Who checked a clause, and whether that makes it Confirmed (two roles, D-027). */
function checksOf(c: AlignClause, model: ScanModel | null) {
  const searched = c.searched[0]!;
  const pathId = c.verifiedPathId ?? (c.result === "no_root" ? absencePathFor(model, c.from, searched) : null);
  const check = checkOf(model, pathId);
  const absence = check?.kind === "not_included" ? absenceOf(model, pathId) : null;
  const first = check?.rows[0];
  const roles = absence
    ? { a: absence.roles.a, aDate: absence.roles.aDate || null, b: absence.roles.b, bDate: absence.roles.bDate }
    : { a: first?.check.checkedBy ?? "A", aDate: first?.check.checkedAt ?? null, b: first?.check.confirmedBy ?? "B", bDate: first?.check.confirmedAt ?? null };
  return { searched, absence, roles, confirmed: !!check?.confirmed };
}

export function Record({ q, c, model }: { q: TraceSpec; c: AlignClause; model: ScanModel | null }) {
  const { searched, absence, roles, confirmed } = checksOf(c, model);
  const from = artName(bare(c.from.anchor));
  const to = c.to ? artName(bare(c.to.anchor)) : "";
  const billUrl = sourceUrlOf(model, c.from);
  const lawUrl = sourceUrlOf(model, c.to ?? searched);
  const news = claimFor(q);
  const agrees = news && confirmed && ((news.claim.claimByModel === "included" && c.result === "root_found") || (news.claim.claimByModel === "not_included" && c.result === "no_root"));
  const terms = absence ? <Terms terms={absence.terms} lang={languageOf(model, absence.version)} /> : null;
  return (
    <aside className="rrec" aria-label={t("explore.root.record")}>
      <h2 className="rrec__title">{t("explore.root.record")}</h2>
      <div className="rrec__stamps">
        <Stamp role={roles.a || "A"} date={roles.aDate} i={0} />
        <Stamp role={roles.b || "B"} date={confirmed ? roles.bDate : null} i={1} />
      </div>
      <p className={`play__status play__status--${confirmed ? "checked" : "candidate"} rrec__status`}>
        <span className="play__seal" aria-hidden="true" />
        {t(confirmed ? "explore.status.checked" : "explore.status.candidate")}
      </p>
      <p className="rrec__note">{t(confirmed ? "explore.play.checkedNote" : "explore.play.candidateNote")}</p>
      <dl className="rrec__runs">
        <div>
          <dt>{t("explore.root.run", { n: 1 })}</dt>
          <dd>
            <b>{t("explore.root.role", { role: roles.a || "A" })}</b> {absence ? withNodes("explore.root.runNoneA", { terms }, { doc: docName(absence.version.documentId) }) : t("explore.root.runFoundA", { from, to })}
          </dd>
        </div>
        <div>
          <dt>{t("explore.root.run", { n: 2 })}</dt>
          <dd>
            <b>{t("explore.root.role", { role: roles.b || "B" })}</b> {confirmed ? t(absence ? "explore.root.runNoneB" : "explore.root.runFoundB") : t("explore.root.notYet")}
          </dd>
        </div>
      </dl>
      <p className="rrec__sub">{t("explore.root.official")}</p>
      <ul className="rrec__links">
        {billUrl ? (
          <li>
            <a href={billUrl} target="_blank" rel="noreferrer">
              {t("explore.check.row", { doc: docName(c.from.documentId), anchor: from })} ↗
            </a>
          </li>
        ) : null}
        {lawUrl ? (
          <li>
            <a href={lawUrl} target="_blank" rel="noreferrer">
              {c.to ? t("explore.check.row", { doc: docName(c.to.documentId), anchor: to }) : docName(searched.documentId)} ↗
            </a>
          </li>
        ) : null}
      </ul>
      {news ? (
        <figure className="rnews">
          <figcaption className="rnews__head">
            <b>{t("explore.play.by")}</b> · {news.date}
            <span>{t("explore.root.news")}</span>
          </figcaption>
          <Translation of={news.claim.quote} className="rnews__translation" />
          <Kor block>
            <blockquote className="rnews__quote" lang="ko">
              {news.claim.quote}
            </blockquote>
          </Kor>
          <p className="rnews__ai">
            <span className="rnews__tag">{t("explore.root.proposal")}</span> {t("explore.root.aiRead", { claim: t(`explore.root.claim.${news.claim.claimByModel}`) })} {t(agrees ? "explore.root.agrees" : "explore.root.unsettled")}
          </p>
        </figure>
      ) : null}
    </aside>
  );
}

export function RootPage({ modelOf, id }: { modelOf: (caseId: string) => ScanModel | null; id: string | null }) {
  const q = TRACES.find((x) => x.id === id && ROOT_IDS.includes(x.id)) ?? TRACES.find((x) => x.id === ROOT_IDS[0])!;
  const model = modelOf(q.caseId);
  const c = passesOf(q)[0];
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.body.classList.add("is-riso");
    return () => document.body.classList.remove("is-riso");
  }, []);
  // A new case opens on its one screen again.
  useEffect(() => setOpen(false), [q.id]);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.classList.add("has-sheet");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("has-sheet");
      moreRef.current?.focus();
    };
  }, [open]);

  if (!c) return <p className="page">{t("explore.missing")}</p>;
  const { searched, absence, roles, confirmed } = checksOf(c, model);
  const found = c.result === "root_found" && !!c.to;
  const from = artName(bare(c.from.anchor));
  const to = c.to ? artName(bare(c.to.anchor)) : "";
  const doc = docName(searched.documentId);
  const pathId = c.result === "no_root" ? absencePathFor(model, c.from, searched) : null;
  const row = sourceRow(model, c.from);
  const specimen = row?.excerpt ?? c.texts?.from ?? "";
  const counts = mutationCounts(c.segments);

  return (
    <div className={`root${open ? " is-open" : ""}`}>
      <header className="play__top root__top">
        <a className="play__brand" href={hrefOf({ page: "play" })}>
          <Logo sub={t("explore.root.lab")} />
        </a>
        <nav className="root__cases" aria-label={t("explore.questionsLabel")}>
          {TRACES.map((x) => (
            <a key={x.id} href={ROOT_IDS.includes(x.id) ? hrefOf({ page: "root", id: x.id }) : hrefOf({ page: "trace", id: x.id })} aria-current={x.id === q.id ? "page" : undefined}>
              {t(`explore.q.${x.id}Tag`)}
            </a>
          ))}
        </nav>
        <a className="root__back" href={hrefOf({ page: "play" })}>
          {t("explore.root.back")}
        </a>
        <a className="play__lab" href={hrefOf({ page: "home" })}>
          {t("explore.play.lab")}
        </a>
      </header>

      {/* One screen: the answer, the scan that found it, three facts, and one way in. */}
      <main className="root__stage" key={q.id}>
        <div className="root__headline">
          <p className="play__big root__big" aria-hidden="true">
            <span className="play__num play__num--bill">{numOf(c.from.anchor)}</span>
            {found ? (
              <>
                <span className="play__op play__op--moved">→</span>
                <span className="play__num play__num--law">{numOf(c.to!.anchor)}</span>
              </>
            ) : (
              <span className="play__op play__op--none" />
            )}
          </p>
          <h1 className="root__title">{found ? t("explore.root.headFound", { from, to }) : t("explore.root.headNone", { from })}</h1>
        </div>

        <section className="root__scan">
          <p className="root__label">
            <b>{t("explore.root.scanTitle", { units: searched.units })}</b> · {doc}
          </p>
          <Scan units={searched.units} hit={found ? c.toIndex : null} label={found ? t("explore.root.scanHit", { to }) : t("explore.play.noMatch", { n: searched.units })} />
        </section>

        <dl className="rfacts">
          {found ? (
            <>
              <div className="rfact">
                <dt className="rfact__n rfact__n--same">{counts.same}</dt>
                <dd>{t("explore.root.factSame")}</dd>
              </div>
              <div className="rfact">
                <dt className="rfact__n rfact__n--sub">{counts.substitution + counts.insertion + counts.fromOnly}</dt>
                <dd>{t("explore.root.factSub")}</dd>
              </div>
            </>
          ) : absence ? (
            <>
              <div className="rfact rfact--terms">
                <dt className="rfact__terms">
                  <Terms terms={absence.terms} lang={languageOf(model, absence.version)} />
                </dt>
                <dd>{t("explore.root.factSearched", { doc })}</dd>
              </div>
              <div className="rfact">
                <dt className="rfact__n rfact__n--none">{0}</dt>
                <dd>{t("explore.root.searchFound")}</dd>
              </div>
            </>
          ) : null}
          <div className="rfact rfact--who">
            <dt className="rmini" aria-hidden="true">
              <span className="rmini__ring rmini__ring--a">{t("explore.root.ringA")}</span>
              <span className={`rmini__ring rmini__ring--b${confirmed ? "" : " is-empty"}`}>{t("explore.root.ringB")}</span>
            </dt>
            <dd>
              <span className={`play__status play__status--${confirmed ? "checked" : "candidate"}`}>
                <span className="play__seal" aria-hidden="true" />
                {t(confirmed ? "explore.status.checked" : "explore.status.candidate")}
              </span>
              <span className="rfact__who">
                {t("explore.root.role", { role: roles.a || "A" })}, {t("explore.root.role", { role: roles.b || "B" })} · {t("explore.root.factWho")}
              </span>
            </dd>
          </div>
        </dl>

        <p className="root__actions">
          <button type="button" className="root__more" ref={moreRef} aria-expanded={open} aria-controls="root-detail" onClick={() => setOpen(true)}>
            {t(found ? "explore.root.openFound" : "explore.root.openNone")} <span aria-hidden="true">→</span>
          </button>
        </p>
      </main>

      {/* Everything else, one press away: the syllables (or the clause and its search), and the full record. */}
      {open ? (
        <div className="rsheet" id="root-detail" role="dialog" aria-modal="true" aria-labelledby="root-detail-title" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="rsheet__panel">
            <header className="rsheet__head">
              <h2 className="rsheet__title" id="root-detail-title">
                {found ? t("explore.root.detailFound", { from, to }) : t("explore.root.detailNone", { from })}
              </h2>
              <button type="button" className="rsheet__close" ref={closeRef} onClick={() => setOpen(false)}>
                {t("explore.root.close")}
              </button>
            </header>
            <p className="root__lede">{found ? t("explore.root.ledeFound", { from, to, units: searched.units, doc }) : t("explore.root.ledeNone", { from, units: searched.units, doc })}</p>
            <div className="rsheet__body">
              <div className="rsheet__main">
                {found ? (
                  <>
                    <Alignment c={c} />
                    <Substitutions c={c} />
                  </>
                ) : (
                  <>
                    <section className="rspec">
                      <p className="root__label">
                        <b>{t("explore.check.row", { doc: docName(c.from.documentId), anchor: from })}</b>
                      </p>
                      <Translation of={specimen} className="rspec__translation" />
                      <Kor block>
                        <blockquote className="rspec__text" lang="ko">
                          {specimen.split("\n").map((line, i) => (
                            <Fragment key={i}>
                              {i ? <br /> : null}
                              {line}
                            </Fragment>
                          ))}
                        </blockquote>
                      </Kor>
                    </section>
                    {pathId ? <Search model={model} pathId={pathId} /> : null}
                  </>
                )}
              </div>
              <Record q={q} c={c} model={model} />
            </div>
            {showsTranslations() ? <p className="root__note">{t("explore.translated")}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
