// Display names for official identifiers in the reader's language. The data keeps the identifier
// as the official page writes it (an article "제N조", an act "법률 제N호"); the English screen says
// "Art. N" and "Act No. N". Only the leading number pattern is rewritten, and a title in brackets
// after it is shown in English when the translation table holds it (D-035); any other title, and
// any identifier in another shape (a U.S. section, a bill number), stays exactly as written.
import { getLanguage, t } from "../../i18n/t";
import { nameOf, titleOf } from "./translations";

const ARTICLE = /^제(\d+)조(?:의(\d+))?/;
const TITLED = /^(제\d+조(?:의\d+)?)\((.+)\)$/s;
const ACT = /^법률 제(\d+)호$/;

const numberOf = (anchor: string) =>
  anchor.replace(ARTICLE, (_, n: string, sub?: string) => (sub ? t("explore.name.artSub", { n, sub }) : t("explore.name.art", { n })));

/** "제15조", "제15조의2" or "제15조(목적)" in the reader's language ("Art. 15 (Purpose)"). */
export function artName(anchor: string | null | undefined): string {
  if (!anchor) return "";
  const titled = TITLED.exec(anchor);
  const title = titled ? titleOf(titled[2]!) : null;
  return title ? t("explore.name.titled", { art: numberOf(titled![1]!), title }) : numberOf(anchor);
}

/** A document identifier in the reader's language (an act "법률 제N호" becomes "Act No. N"). */
export function docName(documentId: string | null | undefined): string {
  if (!documentId) return "";
  const m = ACT.exec(documentId);
  return m ? t("explore.name.act", { n: m[1]! }) : documentId;
}

/** A document with its stage, when the case holds more than one version of it ("<number> (Enrolled Bill)"). */
export function versionName(documentId: string, stage: string | null): string {
  return stage ? t("explore.name.docStage", { doc: docName(documentId), stage: nameOf(stage) }) : docName(documentId);
}

/** A full date written out in the reader's language ("March 27, 2020", "2020년 3월 27일"); a partial date stays as written. */
export function longDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const at = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat(getLanguage() === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(at);
}
