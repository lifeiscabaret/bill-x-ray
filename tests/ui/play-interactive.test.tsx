import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../../src/i18n/t";
import { Explorer } from "../../src/ui/explore/Explorer";
import { nameOf } from "../../src/ui/explore/translations";

// The instrument's board (#/play, 2026-12-03): the whole bill's 41 articles and the final law's
// 44 are on the first screen and pressable, one article opens on a specimen card with its own
// stamp and words, and the board keeps what was opened for the session.

afterEach(() => {
  cleanup();
  setLanguage("en");
  window.sessionStorage.clear();
  delete document.documentElement.dataset.motion;
  window.history.replaceState(null, "", "/");
});

const REF = "2026-12-02";
const at = (hash = "#/play") => {
  window.history.replaceState(null, "", `/${hash}`);
  return render(<Explorer referenceDate={REF} />);
};

const keys = () => screen.getAllByRole("button", { name: /^Art\. \d+ / });
const keyOf = (n: number) => screen.getAllByRole("button", { name: new RegExp(`^Art\\. ${n} `) })[0]!;
const card = () => screen.getByRole("dialog");

describe("a phone held upright", () => {
  it("keeps a way into the Lab next to the turn-your-phone line, the board being hidden there", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    const line = container.querySelector(".play__rotate");
    const link = screen.getByRole("link", { name: t("explore.play.rotateLab") });
    expect(line?.textContent).toBe(t("explore.play.rotate"));
    expect(link.getAttribute("href")).toBe("#/lab");
    expect(link.classList.contains("play__rotate-lab")).toBe(true);
    expect(line?.nextElementSibling).toBe(link);
  });

  it("says the same in Korean", () => {
    setLanguage("ko");
    document.documentElement.dataset.motion = "reduce";
    at();
    expect(screen.getByRole("link", { name: t("explore.play.rotateLab") }).textContent).toBe("Lab 열어 보기 →");
  });
});

describe("the board is the front door", () => {
  it("shows every article of the bill and of the final law on the first screen, with nothing to start", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    expect(keys()).toHaveLength(41);
    expect(container.querySelectorAll(".play__box")).toHaveLength(44);
    expect(screen.queryByRole("button", { name: t("explore.play.start") })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`${t("explore.play.heroA")} ${t("explore.play.heroWord")}${t("explore.play.heroB")}`);
    expect(screen.getByText(t("explore.play.count", { n: 0, total: 41 }))).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/%|similar|score\b/i);
  });

  it("draws the thread of the article under the pointer and lights the article it landed in", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    fireEvent.pointerEnter(keyOf(15));
    expect(container.querySelector(".play__line.is-hover")).not.toBeNull();
    expect(container.querySelector('[data-key="to:제18조"]')!.classList.contains("is-linked")).toBe(true);
    expect(container.querySelector(".play__tip")?.textContent).toContain("Art. 15");
    expect(container.querySelector(".play__tip")?.textContent).toContain(nameOf("반도체산업 산업기반시설에 대한 지원"));
  });
});

describe("one article, one card", () => {
  it("stamps an article whose words were not found, and says it was checked by two people", () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    fireEvent.click(keyOf(34));
    const c = card();
    expect(within(c).getByText(t("explore.play.none", { anchor: "Art. 34" }))).toBeTruthy();
    expect(c.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampNone"));
    expect(c.querySelector(".play__status")?.textContent).toBe(t("explore.status.checked"));
    expect(within(c).getByText(t("explore.play.noWords"))).toBeTruthy();
    expect(within(c).getByRole("link", { name: t("explore.play.open") }).getAttribute("href")).toBe("#/root/kr34");
  });

  it("opens an article that exists only in the final law as an engine candidate, with the way to the map", () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    const box = screen.getAllByRole("button", { name: /Art\. 8 / }).find((b) => b.classList.contains("play__box--new"))!;
    fireEvent.click(box);
    const c = card();
    expect(within(c).getByText(t("explore.play.only", { anchor: "Art. 8" }))).toBeTruthy();
    expect(c.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampNew"));
    expect(c.querySelector(".play__status")?.textContent).toBe(t("explore.status.candidate"));
    expect(c.querySelector(".pdetail__open")?.getAttribute("href")).toBe("#/genome/to%3A%EC%A0%9C8%EC%A1%B0");
  });

  it("opens a final-law article that something landed in as the pair it belongs to, not as a new article", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    const box = container.querySelector('[data-key="to:제18조"]')!;
    expect(box.classList.contains("play__box--linked")).toBe(true);
    fireEvent.click(box);
    const c = card();
    expect(within(c).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    expect(c.querySelector(".play__status")?.textContent).toBe(t("explore.status.checked"));
    expect(within(c).queryByText(t("explore.play.only", { anchor: "Art. 18" }))).toBeNull();
    expect(c.querySelector(".pdetail__title")?.textContent).toBe(nameOf("반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충"));
  });

  it("walks to the next article inside the card, and Escape hands the board back", async () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    fireEvent.click(keyOf(15));
    fireEvent.click(within(card()).getByRole("button", { name: t("explore.play.nextArticle") }));
    expect(within(card()).getByText(t("explore.play.none", { anchor: "Art. 16" }))).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText(t("explore.play.count", { n: 2, total: 41 }))).toBeTruthy();
  });

  it("opens from the keyboard, with Enter on a key", async () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    const key = keyOf(15);
    fireEvent.keyDown(key, { key: "Enter" });
    expect(card()).toBeTruthy();
    expect(within(card()).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    await userEvent.click(within(card()).getByRole("button", { name: t("explore.play.close") }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the board keeps the session", () => {
  it("keeps the articles opened and the last one on the board after leaving and coming back", async () => {
    document.documentElement.dataset.motion = "reduce";
    const first = at();
    fireEvent.click(keyOf(15));
    await userEvent.click(within(card()).getByRole("button", { name: t("explore.play.close") }));
    expect(first.container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-read")).toBe(true);
    first.unmount();

    // The Lab was visited; the board comes back as it was, not as a fresh cover.
    const second = at();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(t("explore.play.count", { n: 1, total: 41 }))).toBeTruthy();
    expect(second.container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-read")).toBe(true);
    expect(second.container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-last")).toBe(true);
    expect(second.container.querySelector(".play__line--moved.is-last")).not.toBeNull();
  });

  it("still opens on the whole board when the browser refuses storage", () => {
    document.documentElement.dataset.motion = "reduce";
    const get = window.sessionStorage.getItem;
    const set = window.sessionStorage.setItem;
    Object.defineProperty(window.sessionStorage, "getItem", { configurable: true, value: () => { throw new Error("blocked"); } });
    Object.defineProperty(window.sessionStorage, "setItem", { configurable: true, value: () => { throw new Error("blocked"); } });
    try {
      at();
      expect(keys()).toHaveLength(41);
    } finally {
      Object.defineProperty(window.sessionStorage, "getItem", { configurable: true, value: get });
      Object.defineProperty(window.sessionStorage, "setItem", { configurable: true, value: set });
    }
  });
});
