import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import en from "../../src/i18n/en.json";
import ko from "../../src/i18n/ko.json";
import { setLanguage, t } from "../../src/i18n/t";
import { addressWithLanguage, LanguageRoot, initialLanguage } from "../../src/ui/LanguageRoot";

type Tree = { [key: string]: string | Tree };

/** Every dotted key with its string, in file order. */
function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  setLanguage("en");
  window.history.replaceState(null, "", "/");
});

describe("ko.json", () => {
  const enKeys = flatten(en as Tree);
  const koKeys = flatten(ko as Tree);

  it("has exactly the keys of en.json", () => {
    expect([...koKeys.keys()]).toEqual([...enKeys.keys()]);
  });

  it("keeps every placeholder of the English string", () => {
    for (const [key, text] of enKeys) expect(placeholders(koKeys.get(key)!), key).toEqual(placeholders(text));
  });

  it("uses the Korean record-state labels of ui-copy.md", () => {
    setLanguage("ko");
    expect(t("status.not_verified")).toBe("확인 불가");
    expect(t("status.evidence_missing")).toBe("근거 누락");
    expect(t("status.omission_not_verified")).toBe("누락 여부 미확인");
    expect(t("kind.not_included")).toBe("해당 최종본에서 발견되지 않음");
    expect(t("kind.same_outcome_separate_law")).toBe("별도 법률에서 같은 결과 확인");
  });
});

describe("language toggle", () => {
  it("opens in English and switches every string to Korean and back", async () => {
    window.history.replaceState(null, "", "/#/lab");
    render(<LanguageRoot start="en" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en.explore.headline);
    await userEvent.click(screen.getByRole("button", { name: "Language: 한국어" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ko.explore.headline);
    expect(screen.getByRole("link", { name: ko.explore.nav.cases })).toBeTruthy();
    expect(document.documentElement.lang).toBe("ko");
    await userEvent.click(screen.getByRole("button", { name: "언어: English" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en.explore.headline);
  });

  it("opens in English, and in Korean with ?lang=ko", () => {
    expect(initialLanguage("")).toBe("en");
    expect(initialLanguage("?lang=en")).toBe("en");
    expect(initialLanguage("?lang=ko")).toBe("ko");
    expect(initialLanguage("?lang=fr")).toBe("en");
    render(<LanguageRoot start="ko" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`${ko.explore.play.heroA} ${ko.explore.play.heroWord}${ko.explore.play.heroB}`);
  });

  it("writes the chosen language into the address and keeps the route", async () => {
    expect(addressWithLanguage("ko", { pathname: "/", search: "", hash: "#/trace/kr34" })).toBe("/?lang=ko#/trace/kr34");
    expect(addressWithLanguage("en", { pathname: "/", search: "?lang=ko&x=1", hash: "#/news" })).toBe("/?x=1#/news");
    window.history.replaceState(null, "", "/#/genome");
    render(<LanguageRoot start="en" />);
    await userEvent.click(screen.getByRole("button", { name: "Language: 한국어" }));
    expect(window.location.search).toBe("?lang=ko");
    expect(window.location.hash).toBe("#/genome");
    await userEvent.click(screen.getByRole("button", { name: "언어: English" }));
    expect(window.location.search).toBe("");
  });

  it("comes after the screens in the tab order", () => {
    window.history.replaceState(null, "", "/#/lab");
    const { container } = render(<LanguageRoot start="en" />);
    const focusable = [...container.querySelectorAll<HTMLElement>("button, input, a[href], [tabindex]:not([tabindex='-1'])")];
    expect(focusable.at(-1)?.className).toBe("language-toggle");
    expect(focusable[0]?.closest(".topbar")).not.toBeNull();
  });
});
