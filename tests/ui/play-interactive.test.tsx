import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../../src/i18n/t";
import { Explorer } from "../../src/ui/explore/Explorer";
import { nameOf } from "../../src/ui/explore/translations";

// The instrument (#/play, 2026-12-04): one Start in the middle of a board that drifts under it; once
// started, pressing an article runs the X-ray and lands the answer in a bar under the board, never a
// card over it. Only the bar's "Open the card" opens the stamped specimen card. The board keeps what
// was opened, and that Start was pressed, for the session.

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
const startButton = () => screen.getByRole("button", { name: t("explore.play.start") });
const start = () => fireEvent.click(startButton());
/** The board, after the front door. */
const board = () => {
  const r = at();
  start();
  return r;
};

const keys = () => screen.getAllByRole("button", { name: /^Art\. \d+ / });
const keyOf = (n: number) => screen.getAllByRole("button", { name: new RegExp(`^Art\\. ${n} `) })[0]!;
const card = () => screen.getByRole("dialog");
const bar = () => screen.getByRole("status");
const more = () => screen.getByRole("button", { name: t("explore.play.more") });

describe("the front door", () => {
  it("offers one Start over the board, with every article there but nothing to press yet", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    expect(startButton()).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`${t("explore.play.heroA")} ${t("explore.play.heroWord")}${t("explore.play.heroB")}`);
    expect(container.querySelectorAll(".play__peak")).toHaveLength(41);
    expect(container.querySelectorAll(".play__box")).toHaveLength(44);
    expect(container.querySelectorAll("[data-field]")).toHaveLength(85);
    expect(screen.queryAllByRole("button", { name: /^Art\. \d+ / })).toHaveLength(0);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says in one line, under the question, what the board is for", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    const subtitle = container.querySelector(".play__subtitle")!;
    expect(subtitle.textContent).toBe(t("explore.play.subtitle"));
    expect(subtitle.getAttribute("aria-hidden")).toBeNull();
    // The question, the line that answers it, then the scale: in that order and on every width.
    expect([...container.querySelector(".play__intro")!.children].map((el) => el.className)).toEqual([
      "play__hero",
      "play__subtitle",
      "play__scale",
    ]);
  });

  it("opens the board on Start, and the board stays opened for the session", () => {
    document.documentElement.dataset.motion = "reduce";
    const first = at();
    start();
    expect(keys()).toHaveLength(41);
    expect(screen.queryByRole("button", { name: t("explore.play.start") })).toBeNull();
    expect(screen.getByText(t("explore.play.count", { n: 0, total: 41 }))).toBeTruthy();
    first.unmount();

    // The Lab was visited; the reader comes back to the board, not to the cover.
    at();
    expect(screen.queryByRole("button", { name: t("explore.play.start") })).toBeNull();
    expect(keys()).toHaveLength(41);
  });

  it("draws the thread of the article under the pointer and lights the article it landed in", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = board();
    fireEvent.pointerEnter(keyOf(15));
    expect(container.querySelector(".play__line.is-hover")).not.toBeNull();
    expect(container.querySelector('[data-key="to:제18조"]')!.classList.contains("is-linked")).toBe(true);
    expect(container.querySelector(".play__tip")?.textContent).toContain("Art. 15");
    expect(container.querySelector(".play__tip")?.textContent).toContain(nameOf("반도체산업 산업기반시설에 대한 지원"));
  });

  it("says the same in Korean", () => {
    setLanguage("ko");
    document.documentElement.dataset.motion = "reduce";
    at();
    expect(startButton().textContent).toBe("시작");
    expect(screen.getByText(t("explore.play.hint"))).toBeTruthy();
    expect(screen.getByText(t("explore.play.subtitle"))).toBeTruthy();
  });
});

describe("an article pressed", () => {
  it("lands the reading in a bar under the board instead of throwing the card over it", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = board();
    fireEvent.click(keyOf(15));
    expect(screen.queryByRole("dialog")).toBeNull();
    const b = bar();
    expect(within(b).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    expect(within(b).getByText(nameOf("반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충"))).toBeTruthy();
    expect(b.querySelector(".pscan__status")?.textContent).toBe(t("explore.status.checked"));
    // The board is still the board: the reading is ringed where it landed, in the board's own layer.
    expect(container.querySelector(".play__ring")).not.toBeNull();
    expect(container.querySelector(".pdetail")).toBeNull();
    expect(container.querySelector(".play__stage .play__dock .pscan")).toBe(b);
  });

  it("opens the card only when the bar's button is pressed", async () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    fireEvent.click(keyOf(15));
    await userEvent.click(more());
    const c = card();
    expect(within(c).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    expect(c.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampMoved"));
  });

  it("holds the answer back while the beam sweeps, and lands it before the card exists", async () => {
    document.documentElement.dataset.motion = "full";
    const { container } = at();
    start();
    fireEvent.click(keyOf(15));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(container.querySelector(".play__beam")).not.toBeNull(), { timeout: 1200 });
    expect(within(bar()).getByText(t("explore.play.reading"))).toBeTruthy();
    expect(within(bar()).queryByRole("button", { name: t("explore.play.more") })).toBeNull();
    await waitFor(() => expect(within(bar()).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy(), { timeout: 3000 });
    expect(container.querySelector(".play__beam")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(more());
    expect(card()).toBeTruthy();
  });

  it("stamps an article whose words were not found, and says two people checked it", () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    fireEvent.click(keyOf(34));
    const b = bar();
    expect(within(b).getByText(t("explore.play.none", { anchor: "Art. 34" }))).toBeTruthy();
    expect(b.querySelector(".pscan__status")?.textContent).toBe(t("explore.status.checked"));
    fireEvent.click(more());
    const c = card();
    expect(c.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampNone"));
    expect(within(c).getByText(t("explore.play.noWords"))).toBeTruthy();
    expect(within(c).getByRole("link", { name: t("explore.play.open") }).getAttribute("href")).toBe("#/root/kr34");
  });

  it("reads an article that exists only in the final law as new, with the way to the map", () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    start();
    const box = screen.getAllByRole("button", { name: /Law Art\. 8 / })[0]!;
    fireEvent.click(box);
    const b = bar();
    expect(within(b).getByText(t("explore.play.only", { anchor: "Art. 8" }))).toBeTruthy();
    expect(b.querySelector(".pscan__op--new")?.textContent).toBe("+");
    fireEvent.click(more());
    const c = card();
    expect(c.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampNew"));
    expect(c.querySelector(".play__status")?.textContent).toBe(t("explore.status.candidate"));
    expect(c.querySelector(".pdetail__open")?.getAttribute("href")).toBe("#/genome/to%3A%EC%A0%9C8%EC%A1%B0");
  });

  it("opens a final-law article that something landed in as the pair it belongs to", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = board();
    const box = container.querySelector('[data-key="to:제18조"]')!;
    expect(box.classList.contains("play__box--linked")).toBe(true);
    fireEvent.click(box);
    const b = bar();
    expect(within(b).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    expect(within(b).queryByText(t("explore.play.only", { anchor: "Art. 18" }))).toBeNull();
    fireEvent.click(more());
    const c = card();
    expect(c.querySelector(".play__status")?.textContent).toBe(t("explore.status.checked"));
    expect(c.querySelector(".pdetail__title")?.textContent).toBe(nameOf("반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충"));
  });

  it("lets go of the reading with Escape, keeping what was read", async () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    fireEvent.click(keyOf(15));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(t("explore.play.count", { n: 1, total: 41 }))).toBeTruthy();
  });
});

describe("the card", () => {
  it("walks to the next article inside the card, and Escape hands the board back to its bar", async () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    fireEvent.click(keyOf(15));
    await userEvent.click(more());
    fireEvent.click(within(card()).getByRole("button", { name: t("explore.play.nextArticle") }));
    expect(within(card()).getByText(t("explore.play.none", { anchor: "Art. 16" }))).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(bar()).getByText(t("explore.play.none", { anchor: "Art. 16" }))).toBeTruthy();
    expect(screen.getByText(t("explore.play.count", { n: 2, total: 41 }))).toBeTruthy();
  });

  it("opens from the keyboard, with Enter on a key, and closes back to the board", async () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    fireEvent.keyDown(keyOf(15), { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(more());
    expect(card()).toBeTruthy();
    expect(within(card()).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    await userEvent.click(within(card()).getByRole("button", { name: t("explore.play.close") }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // The reading stays where it landed, one press from the card again.
    expect(more()).toBeTruthy();
  });
});

describe("the board keeps the session", () => {
  it("keeps the articles opened and the last one on the board after leaving and coming back", async () => {
    document.documentElement.dataset.motion = "reduce";
    const first = board();
    fireEvent.click(keyOf(15));
    await userEvent.click(more());
    await userEvent.click(within(card()).getByRole("button", { name: t("explore.play.close") }));
    fireEvent.keyDown(document, { key: "Escape" });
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

  it("still opens on the front door when the browser refuses storage", () => {
    document.documentElement.dataset.motion = "reduce";
    const get = window.sessionStorage.getItem;
    const set = window.sessionStorage.setItem;
    Object.defineProperty(window.sessionStorage, "getItem", { configurable: true, value: () => { throw new Error("blocked"); } });
    Object.defineProperty(window.sessionStorage, "setItem", { configurable: true, value: () => { throw new Error("blocked"); } });
    try {
      at();
      expect(startButton()).toBeTruthy();
      start();
      expect(keys()).toHaveLength(41);
    } finally {
      Object.defineProperty(window.sessionStorage, "getItem", { configurable: true, value: get });
      Object.defineProperty(window.sessionStorage, "setItem", { configurable: true, value: set });
    }
  });
});
