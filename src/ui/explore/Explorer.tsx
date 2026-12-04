// The app shell (explorer v3, 2026-12-03): the instrument fills its own screen; every other
// screen is the Lab and opens under one top bar (LabBar) with one tab per feature. Routes live in
// the address hash (router.ts), so every screen can be linked. The earlier scan screen and "Scan
// your own bill" stay whole on the cases route.
import { useEffect, useMemo } from "react";
import { t } from "../../i18n/t";
import { App, localToday } from "../App";
import { bundledModules, loadSamples } from "../samples";
import { modelFor } from "./data";
import { GenomePage } from "./GenomePage";
import { Home } from "./Home";
import { LabBar } from "./LabBar";
import { NewsPage } from "./NewsPage";
import { parseRoute, useHash } from "./router";
import { TracePage } from "./TracePage";
import { PlayPage } from "./PlayPage";
import { RootPage } from "./RootPage";
import { showsTranslations } from "./translations";
import { TryPage } from "./TryPage";
import "./explore.css";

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

  return (
    <div className={`explore explore--${route.page} lab`}>
      <LabBar page={route.page} />
      {/* The root finder is one screen of its own: no footer, its note sits in its detail sheet. */}
      {route.page === "root" ? <RootPage modelOf={modelOf} id={route.id} /> : null}
      {route.page !== "root" ? (
        <>
          <main className="explore__main">
            {route.page === "home" ? <Home modelOf={modelOf} /> : null}
            {route.page === "genome" ? <GenomePage modelOf={modelOf} anchor={route.anchor} /> : null}
            {route.page === "trace" ? <TracePage modelOf={modelOf} id={route.id} /> : null}
            {route.page === "news" ? <NewsPage modelOf={modelOf} article={route.article} claim={route.claim} /> : null}
            {route.page === "try" ? <TryPage modelOf={modelOf} /> : null}
            {route.page === "cases" ? (
              <div className="page page--cases">
                <header className="page__head page__head--cases">
                  <p className="cases__kicker">
                    <span className="cases__kicker-mark" aria-hidden="true" />
                    {t("explore.cases.kicker")}
                  </p>
                  <h1 className="page__title">{t("explore.cases.title")}</h1>
                  <p className="page__lede">{t("explore.cases.lede")}</p>
                  <p className="page__note cases__note">{t("explore.cases.note")}</p>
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
        </>
      ) : null}
    </div>
  );
}
