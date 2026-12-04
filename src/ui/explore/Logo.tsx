import { t } from "../../i18n/t";

/**
 * The wordmark: the mark, a DNA ladder folded into a block (two strands with the matched letters
 * as rungs between them), then "Bill X-Ray". The mark is drawn from `logo-mark.png` in play.css,
 * and the same picture is the tab icon (`index.html`).
 */
export function Logo({ sub }: { sub?: string }) {
  return (
    <>
      <span className="logo">
        <span className="logo__mark" aria-hidden="true" />
        <span className="logo__name">{t("explore.logo.name")}</span>
      </span>
      {sub ? <span className="logo__sub">{sub}</span> : null}
    </>
  );
}
