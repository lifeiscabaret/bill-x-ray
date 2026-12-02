// The team's English next to an official record (D-035). It appears only on the English screen,
// always under the original and labelled "Translation" (ui-copy.md); the original keeps its own
// language mark. A translation is never evidence (research-data.md).
import { Fragment, type ReactNode } from "react";
import { type Params, t } from "../../i18n/t";
import { glossOf, translationOf } from "./translations";

/** The English of a text quoted word for word, under it; nothing when the table holds none. */
export function Translation({ of, className }: { of: string | null | undefined; className?: string }) {
  const english = translationOf(of);
  if (!english) return null;
  return (
    <span className={className ? `translation ${className}` : "translation"}>
      <span className="translation__label">{t("panel.translation")}</span>
      <span className="translation__text">{english}</span>
    </span>
  );
}

/**
 * A recorded value as the source writes it, and under it the English the screen uses for it
 * (a translated name, or a number written the English way), labelled. For the detail views,
 * which show the record itself.
 */
export function Recorded({ value, english, lang }: { value: string; english: string; lang?: string }) {
  return (
    <>
      <span lang={lang}>{value}</span>
      {english !== value ? (
        <span className="translation translation--line">
          <span className="translation__label">{t("panel.translation")}</span> <span className="translation__text">{english}</span>
        </span>
      ) : null}
    </>
  );
}

/** Searched words as they were searched, each with its English in brackets on the English screen. */
export function Terms({ terms, lang }: { terms: string[]; lang?: string }) {
  return (
    <>
      {terms.map((term, i) => {
        const gloss = glossOf(term);
        return (
          <Fragment key={i}>
            {i > 0 ? ", " : null}
            <span lang={lang}>{term}</span>
            {gloss ? ` (${gloss})` : null}
          </Fragment>
        );
      })}
    </>
  );
}

const MARK = "\u0000";

/**
 * A t() string with elements in place of some placeholders, so a part in another language keeps
 * its language mark inside an English sentence.
 */
export function withNodes(key: string, nodes: Record<string, ReactNode>, params: Params = {}): ReactNode[] {
  const names = Object.keys(nodes);
  const marked = Object.fromEntries(names.map((name, i) => [name, `${MARK}${i}${MARK}`]));
  return t(key, { ...params, ...marked })
    .split(MARK)
    .map((part, i) => (i % 2 === 1 ? <Fragment key={i}>{nodes[names[Number(part)]!]}</Fragment> : part));
}
