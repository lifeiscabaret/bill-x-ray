// The explorer (temporary first screen, 2026-12-01): it starts from the reporter's question and
// shows what the alignment engine, the news trace and the two-role check found. The earlier scan
// screen and "Scan your own bill" stay reachable as the last tab, unchanged.
import { useMemo, useState } from "react";
import { t } from "../../i18n/t";
import { App, localToday } from "../App";
import { bundledModules, loadSamples } from "../samples";
import { modelFor } from "./data";
import { MapView } from "./MapView";
import { NewsView } from "./NewsView";
import { QuestionView } from "./QuestionView";
import "./explore.css";

const TABS = ["questions", "news", "map", "cases"] as const;
type Tab = (typeof TABS)[number];

export function Explorer({ referenceDate }: { referenceDate?: string }) {
  const today = useMemo(() => referenceDate ?? localToday(), [referenceDate]);
  const samples = useMemo(() => loadSamples(bundledModules, today), [today]);
  const modelOf = (caseId: string) => modelFor(samples, caseId);
  // The tab is kept in the address (#news, #map, #cases), so a screen can be linked to.
  const [tab, setTabState] = useState<Tab>(() => {
    const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return (TABS as readonly string[]).includes(h) ? (h as Tab) : "questions";
  });
  const setTab = (x: Tab) => {
    setTabState(x);
    window.history.replaceState(null, "", x === "questions" ? window.location.pathname + window.location.search : `#${x}`);
  };

  return (
    <div className="explore">
      <header className="explore__header">
        <p className="explore__brand">{t("explore.brand")}</p>
        <h1 className="explore__question">{t("explore.headline")}</h1>
        <p className="explore__lede">{t("explore.lede")}</p>
        <nav className="explore__tabs" aria-label={t("explore.tabsLabel")}>
          {TABS.map((x) => (
            <button key={x} type="button" aria-pressed={tab === x} onClick={() => setTab(x)}>
              {t(`explore.tab.${x}`)}
            </button>
          ))}
        </nav>
      </header>
      <div className="explore__body">
        {tab === "questions" ? <QuestionView modelOf={modelOf} /> : null}
        {tab === "news" ? <NewsView modelOf={modelOf} /> : null}
        {tab === "map" ? <MapView modelOf={modelOf} /> : null}
        {tab === "cases" ? <App referenceDate={today} /> : null}
      </div>
      <footer className="explore__footer">
        <p>{t("explore.note")}</p>
      </footer>
    </div>
  );
}
