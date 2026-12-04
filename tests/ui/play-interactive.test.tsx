import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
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
  window.localStorage.clear();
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
    // The identity line, the question, the line that answers it, then the scale: in that order and
    // on every width.
    expect([...container.querySelector(".play__intro")!.children].map((el) => el.className)).toEqual([
      "play__kicker",
      "play__hero",
      "play__subtitle",
      "play__scale",
    ]);
  });

  it("opens the first visit on the gene helix, skips it on a click, and never shows it again", async () => {
    window.localStorage.clear();
    document.documentElement.dataset.motion = "full";
    const { container, unmount } = at();
    const intro = container.querySelector(".gintro");
    expect(intro).not.toBeNull();
    expect(intro!.textContent).toContain(t("explore.play.introTitle"));
    // The board is already there under it, with Start, so nothing jumps when it fades.
    expect(startButton()).toBeTruthy();
    fireEvent.pointerDown(intro!);
    await waitFor(() => expect(container.querySelector(".gintro")).toBeNull(), { timeout: 1500 });
    unmount();
    expect(at().container.querySelector(".gintro")).toBeNull();
  });

  it("never plays the helix with reduced motion", () => {
    window.localStorage.clear();
    document.documentElement.dataset.motion = "reduce";
    expect(at().container.querySelector(".gintro")).toBeNull();
  });

  it("opens the board on Start, and the board stays opened for the session", () => {
    document.documentElement.dataset.motion = "reduce";
    const first = at();
    start();
    expect(keys()).toHaveLength(41);
    expect(screen.queryByRole("button", { name: t("explore.play.start") })).toBeNull();
    // The first reading is already made: Art. 15, read, counted.
    expect(screen.getByText(t("explore.play.count", { n: 1, total: 41 }))).toBeTruthy();
    first.unmount();

    // The Lab was visited; the reader comes back to the board, not to the cover.
    at();
    expect(screen.queryByRole("button", { name: t("explore.play.start") })).toBeNull();
    expect(keys()).toHaveLength(41);
  });

  it("opens on Art. 15 already read: the pair, the wording, the official text and the card, not an empty board", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = board();
    const b = bar();
    // The board is there whole, with the thread from the bill's peak to the law's box.
    expect(container.querySelectorAll(".play__peak")).toHaveLength(41);
    expect(container.querySelectorAll(".play__box")).toHaveLength(44);
    expect(container.querySelector(".play__line--moved.is-now")).not.toBeNull();
    expect(container.querySelector("[data-key=\"from:제15조\"]")!.classList.contains("is-found")).toBe(true);
    expect(container.querySelector("[data-key=\"to:제18조\"]")!.classList.contains("is-found")).toBe(true);
    // The dock says the pair, the verdict and how many words the law changed.
    expect(within(b).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    expect(within(b).getByText(t("explore.play.wordEdits", { n: 4 }))).toBeTruthy();
    expect(b.querySelector(".pscan__words del")?.textContent).toBe("support for industrial infrastructure");
    expect(b.querySelector(".pscan__words ins")?.textContent).toBe("the installation and expansion of industrial infrastructure");
    // The official law, one press away, and the card behind its own button.
    expect(within(b).getByRole("link", { name: new RegExp(t("explore.play.source")) }).getAttribute("href")).toBe("https://www.law.go.kr/lsInfoP.do?lsiSeq=283309");
    expect(more()).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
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
    const { container } = at();
    expect(startButton().textContent).toBe("시작");
    expect(screen.getByText(t("explore.play.hint"))).toBeTruthy();
    expect(screen.getByText(t("explore.play.subtitle"))).toBeTruthy();
    expect(container.textContent).toContain(t("explore.play.swipe", { n: 41 }));
  });
});

// A phone held upright (2026-12-04): the board is the front door there too. Its one coordinate space
// sits in a frame that scrolls sideways, so the X-ray, the threads and the ring stay on the articles
// they belong to; the reading lands under the board, and one quiet line says the board can be moved.
// jsdom reports no layout and applies no stylesheet, so the widths are given by hand here and the
// portrait rules are read from play.css, as tests/ui/first-scene.test.ts does.
const frame = () => document.querySelector<HTMLElement>(".play__frame")!;
const swipe = () => document.querySelector<HTMLElement>(".play__swipe");
const noLayout = () => {
  Object.defineProperty(frame(), "scrollWidth", { configurable: true, value: 0 });
  Object.defineProperty(frame(), "clientWidth", { configurable: true, value: 0 });
};
const phoneFrame = () => {
  Object.defineProperty(frame(), "scrollWidth", { configurable: true, value: 960 });
  Object.defineProperty(frame(), "clientWidth", { configurable: true, value: 390 });
};
const spyScroll = () => {
  const to = vi.fn();
  frame().scrollTo = to as unknown as HTMLElement["scrollTo"];
  return to;
};

describe("a phone held upright", () => {
  it("shows the question, the board and Start, and never asks for the phone to be turned", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at();
    // The same board, in the same one coordinate space, with the question above it.
    expect(frame().querySelector(".play__board .play__svg")).toBe(container.querySelector(".play__svg"));
    expect(frame().querySelectorAll("[data-field]")).toHaveLength(85);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(t("explore.play.heroWord"));
    expect(startButton().closest(".play__cover")).not.toBeNull();
    expect(container.textContent).not.toContain("Turn your phone");
    expect(container.textContent).not.toContain("휴대폰을 가로로");
    expect(container.querySelector(".play__rotate, .play__rotate-lab")).toBeNull();
  });

  it("says under the board that it can be moved, counts what is on it, and stops saying so once it is moved", () => {
    document.documentElement.dataset.motion = "reduce";
    at();
    noLayout();
    expect(swipe()!.textContent).toContain(t("explore.play.swipe", { n: 41 }));
    expect(swipe()!.closest(".play__dock")).not.toBeNull();
    // A board already dragged by hand does not need telling twice.
    frame().scrollLeft = 40;
    fireEvent.scroll(frame());
    expect(swipe()!.classList.contains("is-gone")).toBe(true);
  });

  it("keeps the one sideways line until the board is moved by hand, reading or not", () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    noLayout();
    expect(swipe()).not.toBeNull();
    fireEvent.click(keyOf(34));
    expect(bar()).toBeTruthy();
    expect(swipe()).not.toBeNull();
    frame().scrollLeft = 40;
    fireEvent.scroll(frame());
    expect(swipe()!.classList.contains("is-gone")).toBe(true);
  });

  it("brings the article the reading landed on into the middle of a board wider than its frame", () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    phoneFrame();
    const to = spyScroll();
    fireEvent.click(keyOf(15));
    const arg = to.mock.lastCall![0] as ScrollToOptions;
    // Art. 18 of 44 sits before the middle of the board and never past either end of it.
    expect(arg.left).toBeGreaterThan(0);
    expect(arg.left).toBeLessThanOrEqual(960 - 390);
    expect(arg.behavior).toBe("auto");
  });

  it("leaves a screen that shows the whole board alone", () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    Object.defineProperty(frame(), "scrollWidth", { configurable: true, value: 1200 });
    Object.defineProperty(frame(), "clientWidth", { configurable: true, value: 1200 });
    const to = spyScroll();
    fireEvent.click(keyOf(15));
    expect(to).not.toHaveBeenCalled();
  });
});

describe("the portrait rules, read from play.css", () => {
  const css = readFileSync(join(import.meta.dirname, "../../src/ui/explore/play.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  /** The inside of the block a header opens, by matching braces. */
  function inner(header: string): string {
    const at = css.indexOf(header);
    expect(at, header).toBeGreaterThanOrEqual(0);
    const open = css.indexOf("{", at);
    let depth = 0;
    for (let i = open; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") {
        depth--;
        if (depth === 0) return css.slice(open + 1, i);
      }
    }
    throw new Error(`unclosed ${header}`);
  }
  /** The declarations of one selector, the first rule that names it. */
  function decl(text: string, selector: string): string {
    for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (m[1]!.split(",").map((s) => s.trim()).includes(selector)) return m[2]!;
    }
    return "";
  }
  const portrait = inner("@media (orientation: portrait) and (max-width: 700px)");

  it("keeps the board and scrolls it inside its frame, instead of hiding everything for a request to turn", () => {
    expect(css).not.toContain(".play__rotate");
    expect(portrait).not.toMatch(/\.play\s*>\s*:not\(/);
    expect(decl(portrait, ".play__frame")).toMatch(/overflow-x:\s*auto/);
    expect(decl(portrait, ".play__board")).toMatch(/min-width:\s*960px/);
  });

  it("puts the reading under the board, in the flow", () => {
    expect(decl(portrait, ".play__stage")).toMatch(/flex-direction:\s*column/);
    expect(decl(portrait, ".play__dock")).toMatch(/position:\s*relative/);
  });

  it("shows the one sideways line only on a phone held upright", () => {
    expect(decl(css, ".play__swipe")).toMatch(/display:\s*none/);
    expect(decl(portrait, ".play__swipe")).toMatch(/display:\s*flex/);
  });
});

describe("an article pressed", () => {
  it("lands the reading in the dock under the board instead of throwing the card over it", () => {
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
    // The reading sits in the dock under the board, never over it.
    expect(container.querySelector(".play__dock .pscan")).toBe(b);
    expect(container.querySelector(".play__float")).toBeNull();
  });

  it("copies a citation from the card: the law, the result with its status, and the official pages", async () => {
    document.documentElement.dataset.motion = "reduce";
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    board();
    fireEvent.click(keyOf(15));
    fireEvent.click(more());
    const button = within(card()).getByRole("button", { name: t("explore.cite.copy") });
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain(t("explore.name.act", { n: "21337" }));
    expect(text).toContain(`${t("explore.play.stampBill", { from: "Art. 15" })} → ${t("explore.play.stampLaw", { to: "Art. 18" })}: ${t("explore.play.stampMoved")}.`);
    expect(text).toContain(t("explore.status.checked"));
    expect(text).toContain("https://www.law.go.kr/lsInfoP.do?lsiSeq=283309");
    expect(text).toContain("https://likms.assembly.go.kr/");
    expect(text).not.toMatch(/%|score\b/i);
    await waitFor(() => expect(within(card()).getByRole("button", { name: t("explore.cite.copied") })).toBeTruthy());
  });

  it("says Engine candidate, never Confirmed, in the citation of an article no one checked", async () => {
    document.documentElement.dataset.motion = "reduce";
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    board();
    fireEvent.click(keyOf(35));
    fireEvent.click(more());
    fireEvent.click(within(card()).getByRole("button", { name: t("explore.cite.copy") }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain(t("explore.status.candidate"));
    expect(text).not.toContain(t("explore.status.checked"));
  });

  it("links from the board and from the card to Try your own text", () => {
    document.documentElement.dataset.motion = "reduce";
    board();
    const links = screen.getAllByRole("link", { name: t("explore.play.tryOwn") });
    expect(links[0]!.getAttribute("href")).toBe("#/try");
    fireEvent.click(keyOf(15));
    fireEvent.click(more());
    expect(within(card()).getByRole("link", { name: t("explore.play.tryOwn") }).getAttribute("href")).toBe("#/try");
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

    // The Lab was visited; the board comes back as it was, not as a fresh cover, and the reading it
    // was left with comes back with it, its thread drawn again.
    const second = at();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(t("explore.play.count", { n: 1, total: 41 }))).toBeTruthy();
    expect(second.container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-read")).toBe(true);
    expect(second.container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-last")).toBe(true);
    expect(second.container.querySelector(".play__line--moved.is-now")).not.toBeNull();
    expect(within(bar()).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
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
