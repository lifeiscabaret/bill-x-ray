// English for the Korean records the English screen shows (D-035). The table is
// data/translations/en.json, keyed by each string exactly as an official source or a data file
// writes it, so a record changed in data/ no longer matches and shows as written. A title or a
// name (an article title, a document, a stage, a publisher, a provision) is shown in English in
// its place. A text quoted word for word keeps the original on screen, and the English goes
// under it, labelled "Translation" (ui-copy.md). The table is the team's own translation: it is
// never evidence (research-data.md). In Korean nothing is looked up.
import table from "../../../data/translations/en.json";
import { getLanguage } from "../../i18n/t";

export interface TranslationTable {
  note: string;
  /** Article titles, as the official texts write them. */
  titles: Record<string, string>;
  /** Document titles, stages, publishers, news headlines and the provisions the AI named. */
  names: Record<string, string>;
  /** Texts the screen quotes word for word: excerpts, aligned spans and news sentences. */
  texts: Record<string, string>;
  /** Words an absence check searched for. */
  terms: Record<string, string>;
}

export const TRANSLATIONS: TranslationTable = table;

/** Whether the screen shows the table's English: only in English. */
export const showsTranslations = (): boolean => getLanguage() === "en";

const find = (section: Record<string, string>, original: string | null | undefined): string | null =>
  original && showsTranslations() && Object.hasOwn(section, original) ? section[original]! : null;

/** A title or a name in the reader's language; as written when the table holds none. */
export function nameOf(original: string | null | undefined): string {
  return find(TRANSLATIONS.titles, original) ?? find(TRANSLATIONS.names, original) ?? original ?? "";
}

/** The English of an article title alone, or null (artName puts it after the number). */
export const titleOf = (original: string): string | null => find(TRANSLATIONS.titles, original);

/** The team's English for a text quoted word for word, or null (in Korean, or none in the table). */
export const translationOf = (original: string | null | undefined): string | null => find(TRANSLATIONS.texts, original);

/** The English of a searched word, or null. The word itself stays as searched. */
export const glossOf = (term: string): string | null => find(TRANSLATIONS.terms, term);
