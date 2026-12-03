// The app shell (explorer v2, 2026-12-02): a top bar with one route per feature, and the screen of
// the current route. Routes live in the address hash (router.ts), so every screen can be linked.
// The earlier scan screen and "Scan your own bill" stay whole on the cases route.
import { useEffect, useMemo } from "react";
import { t } from "../../i18n/t";
import { App, localToday } from "../App";
import { bundledModules, loadSamples } from "../samples";
import { modelFor } from "./data";
import { GenomePage } from "./GenomePage";
import { Home } from "./Home";
import { NewsPage } from "./NewsPage";
import { hrefOf, PAGES, parseRoute, type Page, type Route, useHash } from "./router";
import { TracePage } from "./TracePage";
import { PlayPage } from "./PlayPage";
import { RootPage } from "./RootPage";
import { showsTranslations } from "./translations";
import { TryPage } from "./TryPage";
import "./explore.css";

const NAV_ROUTE: Record<Page, Route> = {
  home: { page: "home" },
  trace: { page: "trace", id: null },
  news: { page: "news", article: null, claim: null },
  genome: { page: "genome", anchor: null },
  try: { page: "try" },
  play: { page: "play" },
  root: { page: "root", id: null },
  cases: { page: "cases" },
};

function Mark() {
  // Two strands with rungs: the logo is the alignment itself.
  return (
    <svg className="topbar__mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8 4c0 8 16 8 16 16s-16 4-16 8" />
      <path d="M24 4c0 8-16 8-16 16s16 4 16 8" />
      <path d="M11 9h10M10 16h12M11 23h10" className="topbar__rungs" />
    </svg>
  );
}

export function Explorer({ referenceDate }: { referenceDate?: string }) {
  const today = useMemo(() => referenceDate ?? localToday(), [referenceDate]);
  const samples = useMemo(() => loadSamples(bundledModules, today), [today]);
  const modelOf = (caseId: string) => modelFor(samples, caseId);
  const hash = useHash();
  const route = useMemo(() => parseRoute(hash), [hash]);

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [route.page]);

  // The instrument fills the screen on its own: no top bar, no footer.
  if (route.page === "play")
    return (
      <div className="explore explore--play">
        <PlayPage modelOf={modelOf} />
      </div>
    );
  // The root finder in the print-shop look (2026-12-03 redesign) has its own header too.
  if (route.page === "root")
    return (
      <div className="explore explore--root">
        <RootPage modelOf={modelOf} id={route.id} />
      </div>
    );

  return (
    <div className={`explore explore--${route.page}`}>
      <header className="topbar">
        <a className="topbar__brand" href={hrefOf({ page: "play" })}>
          <Mark />
          <span className="topbar__name">{t("explore.brand")}</span>
        </a>
        <nav className="topbar__nav" aria-label={t("explore.navLabel")}>
          {PAGES.map((p) => (
            <a key={p} href={hrefOf(NAV_ROUTE[p])} aria-current={route.page === p ? "page" : undefined}>
              {t(`explore.nav.${p}`)}
            </a>
          ))}
        </nav>
        <p className="topbar__live">
          <span className="topbar__dot" aria-hidden="true" />
          {t("explore.live")}
        </p>
      </header>
      <main className="explore__main">
        {route.page === "home" ? <Home modelOf={modelOf} /> : null}
        {route.page === "genome" ? <GenomePage modelOf={modelOf} anchor={route.anchor} /> : null}
        {route.page === "trace" ? <TracePage modelOf={modelOf} id={route.id} /> : null}
        {route.page === "news" ? <NewsPage modelOf={modelOf} article={route.article} claim={route.claim} /> : null}
        {route.page === "try" ? <TryPage modelOf={modelOf} /> : null}
        {route.page === "cases" ? (
          <div className="page page--cases">
            <header className="page__head">
              <p className="page__eyebrow">{t("explore.nav.cases")}</p>
              <h1 className="page__title">{t("explore.cases.title")}</h1>
              <p className="page__lede">{t("explore.cases.lede")}</p>
            </header>
            <div className="cases__frame">
              <App referenceDate={today} />
            </div>
          </div>
        ) : null}
      </main>
      <footer className="explore__footer">
        <p>{t("explore.note")}</p>
        {showsTranslations() ? <p>{t("explore.translated")}</p> : null}
      </footer>
    </div>
  );
}
