// Feature routes in the address hash (#/genome/제15조, #/trace/kr34, #/news/…). A hash keeps every
// route on the one index.html the static host serves, so a link to any screen works without a
// server rewrite rule. The earlier tab hashes (#news, #map, #cases) still open their screens.
// The bare address opens the instrument (#/play), the front door; the dashboard is #/lab.
import { useSyncExternalStore } from "react";

export type Route =
  | { page: "home" }
  | { page: "genome"; anchor: string | null }
  | { page: "trace"; id: string | null }
  | { page: "news"; article: string | null; claim: number | null }
  | { page: "try" }
  | { page: "play" }
  | { page: "root"; id: string | null }
  | { page: "cases" };

export type Page = Route["page"];
export const PAGES: Page[] = ["play", "home", "trace", "news", "genome", "try", "cases"];

const LEGACY: Record<string, Route> = {
  news: { page: "news", article: null, claim: null },
  map: { page: "genome", anchor: null },
  cases: { page: "cases" },
};

const decode = (s: string | undefined) => {
  if (!s) return null;
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
};

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#/, "");
  if (LEGACY[h]) return LEGACY[h];
  const [page, a, b] = h.replace(/^\//, "").split("/");
  switch (page) {
    case "genome":
      return { page: "genome", anchor: decode(a) };
    case "trace":
      return { page: "trace", id: decode(a) };
    case "news": {
      const n = b === undefined ? NaN : Number(b);
      return { page: "news", article: decode(a), claim: Number.isInteger(n) && n >= 0 ? n : null };
    }
    case "try":
      return { page: "try" };
    case "root":
      return { page: "root", id: decode(a) };
    case "lab":
      return { page: "home" };
    case "cases":
      return { page: "cases" };
    default:
      return { page: "play" };
  }
}

export function hrefOf(r: Route): string {
  switch (r.page) {
    case "home":
      return "#/lab";
    case "genome":
      return r.anchor ? `#/genome/${encodeURIComponent(r.anchor)}` : "#/genome";
    case "trace":
      return r.id ? `#/trace/${encodeURIComponent(r.id)}` : "#/trace";
    case "news":
      return r.article ? `#/news/${encodeURIComponent(r.article)}${r.claim === null ? "" : `/${r.claim}`}` : "#/news";
    case "try":
      return "#/try";
    case "play":
      return "#/play";
    case "root":
      return r.id ? `#/root/${encodeURIComponent(r.id)}` : "#/root";
    case "cases":
      return "#/cases";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const currentHash = () => (typeof window === "undefined" ? "" : window.location.hash);

/** The route in the address bar; re-renders on every hash change (links, back, forward). */
export function useHash(): string {
  return useSyncExternalStore(subscribe, currentHash, () => "");
}

/** Moves to a route. `replace` changes the address without a new history entry (a selection). */
export function go(r: Route, replace = false): void {
  const href = hrefOf(r);
  if (replace) {
    window.history.replaceState(null, "", href);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = href.slice(1);
  }
}
