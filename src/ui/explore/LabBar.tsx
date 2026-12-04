// The one top bar of the Lab (2026-12-03). Every Lab screen, the root finder included, opens under
// this bar: the wordmark that leads back to the instrument, and one tab per feature. The tabs are
// the same on every screen, so nobody has to learn a new header on the next page.
import { useEffect, useRef } from "react";
import { t } from "../../i18n/t";
import { ROOT_IDS } from "./data";
import { Logo } from "./Logo";
import { hrefOf, PAGES, type Page, type Route } from "./router";

const NAV_ROUTE: Record<Page, Route> = {
  home: { page: "home" },
  trace: { page: "root", id: ROOT_IDS[0]! },
  news: { page: "news", article: null, claim: null },
  genome: { page: "genome", anchor: null },
  try: { page: "try" },
  play: { page: "play" },
  root: { page: "root", id: ROOT_IDS[0]! },
  cases: { page: "cases" },
};

export function LabBar({ page }: { page: Page }) {
  // The root finder has two pages (one clause on one screen, and the long page for the U.S. case);
  // both light the one "Root finder" tab.
  const current: Page = page === "root" ? "trace" : page;
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    document.body.classList.add("is-lab");
    return () => document.body.classList.remove("is-lab");
  }, []);
  // A narrow window scrolls the tabs sideways: the one that is open is brought fully into view with
  // a margin of its own, and the strip fades the edge that still hides tabs, so no tab is left cut
  // mid-word without a sign that the strip goes on.
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const edges = () => {
      el.dataset.fadeStart = String(el.scrollLeft > 2);
      el.dataset.fadeEnd = String(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };
    edges();
    el.addEventListener("scroll", edges, { passive: true });
    window.addEventListener("resize", edges);
    return () => {
      el.removeEventListener("scroll", edges);
      window.removeEventListener("resize", edges);
    };
  }, []);
  useEffect(() => {
    const el = nav.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !tab) return;
    const pad = 16;
    const left = tab.offsetLeft - pad;
    const right = tab.offsetLeft + tab.offsetWidth + pad;
    if (left < el.scrollLeft || right > el.scrollLeft + el.clientWidth) {
      el.scrollLeft = Math.max(0, Math.min(left, el.scrollWidth - el.clientWidth));
    }
  }, [current]);
  return (
    <header className="topbar">
      <a className="topbar__brand play__brand" href={hrefOf({ page: "play" })}>
        <Logo sub={t("explore.root.lab")} />
      </a>
      <nav className="topbar__nav" ref={nav} aria-label={t("explore.navLabel")}>
        {PAGES.map((p) => (
          <a key={p} className={p === "play" ? "topbar__play" : undefined} href={hrefOf(NAV_ROUTE[p])} aria-current={current === p ? "page" : undefined}>
            {t(`explore.nav.${p}`)}
          </a>
        ))}
      </nav>
    </header>
  );
}
