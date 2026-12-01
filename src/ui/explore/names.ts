// Display names for official identifiers in the reader's language. The data keeps the identifier
// as the official page writes it (an article "제N조", an act "법률 제N호"); the English screen says
// "Art. N" and "Act No. N". Only the leading number pattern is rewritten: a title after it, and any
// identifier in another shape (a U.S. section, a bill number), stays exactly as written.
import { t } from "../../i18n/t";

const ARTICLE = /^제(\d+)조(?:의(\d+))?/;
const ACT = /^법률 제(\d+)호$/;

/** "제15조", "제15조의2" or "제15조(목적)" in the reader's language. */
export function artName(anchor: string | null | undefined): string {
  if (!anchor) return "";
  return anchor.replace(ARTICLE, (_, n: string, sub?: string) => (sub ? t("explore.name.artSub", { n, sub }) : t("explore.name.art", { n })));
}

/** A document identifier in the reader's language (an act "법률 제N호" becomes "Act No. N"). */
export function docName(documentId: string | null | undefined): string {
  if (!documentId) return "";
  const m = ACT.exec(documentId);
  return m ? t("explore.name.act", { n: m[1]! }) : documentId;
}
