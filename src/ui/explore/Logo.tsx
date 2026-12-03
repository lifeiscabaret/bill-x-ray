import { t } from "../../i18n/t";

/**
 * The wordmark, temporary: "Bill X-Ray" with the X drawn as two DNA strands crossing. The violet
 * strand is the bill, the sky strand the law, and the rungs between them are the matched letters.
 * The strands meet in the middle, where a clause is found again in the final law.
 */
export function Logo({ sub }: { sub?: string }) {
  return (
    <>
      <span className="logo" aria-label={t("explore.logo.name")} role="img">
        <span aria-hidden="true">{t("explore.logo.before")}</span>
        <svg className="logo__x" viewBox="3.5 1 25 30" aria-hidden="true">
          <defs>
            <linearGradient id="bx-logo-bill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#a7f3d0" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
            <linearGradient id="bx-logo-law" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#6ee7b7" />
              <stop offset="0.6" stopColor="#059669" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <path className="logo__rungs" d="M10.4 7h11.2M13 11.2h6M13 20.8h6M10.4 25h11.2" />
          <path className="logo__strand" stroke="url(#bx-logo-bill)" d="M6 3 C 10 10, 22 22, 26 29" />
          <path className="logo__strand" stroke="url(#bx-logo-law)" d="M26 3 C 22 10, 10 22, 6 29" />
        </svg>
        <span aria-hidden="true">{t("explore.logo.after")}</span>
      </span>
      {sub ? <span className="logo__sub">{sub}</span> : null}
    </>
  );
}
