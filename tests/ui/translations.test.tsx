import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handle } from "../../src/compare/align.worker";
import { setLanguage, t } from "../../src/i18n/t";
import { NEWS } from "../../src/ui/explore/data";
import { Explorer } from "../../src/ui/explore/Explorer";
import { artName } from "../../src/ui/explore/names";
import { hrefOf } from "../../src/ui/explore/router";
import { glossOf, nameOf, TRANSLATIONS, translationOf } from "../../src/ui/explore/translations";

// English for the Korean records (D-035): every Korean string the screens take from data/ has an
// entry in data/translations/en.json, and on the English screen any Korean left on screen is a
// record shown as written, marked lang="ko", with its English labelled "Translation" beside it.

vi.mock("../../src/compare/alignClient", () => ({
  WORKER_TIMEOUT_MS: 5000,
  alignInWorker: async (source: string, units: { anchor: string; text: string }[]) => handle({ id: 1, source, units }).result,
}));

afterEach(() => {
  cleanup();
  setLanguage("en");
  delete document.documentElement.dataset.motion;
  window.history.replaceState(null, "", "/");
});

const root = join(import.meta.dirname, "../..");
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
const readAll = (folder: string) =>
  readdirSync(join(root, "data", folder))
    .filter((n) => n.endsWith(".json") && !n.startsWith("expected"))
    .map((n) => JSON.parse(readFileSync(join(root, "data", folder, n), "utf8")));

type Section = "titles" | "names" | "texts" | "terms";

/** The Korean strings the screens take from data/, by the section of the table that holds them. */
function shownStrings(): Record<Section, Set<string>> {
  const out: Record<Section, Set<string>> = { titles: new Set(), names: new Set(), texts: new Set(), terms: new Set() };
  const add = (section: Section, s: string | null | undefined) => {
    if (s && HANGUL.test(s)) out[section].add(s);
  };
  for (const file of readAll("alignment")) {
    for (const m of file.maps) {
      for (const r of m.rows) add("titles", r.title), add("titles", r.toTitle);
      for (const u of m.units.to) add("titles", u.title);
    }
    for (const c of file.clauses) {
      add("texts", c.texts?.from), add("texts", c.texts?.to);
      // The instrument's mutation chips quote each changed stretch of a traced clause.
      if (c.result === "root_found") for (const s of c.segments ?? []) if (s[0] === "changed") add("texts", s[1].trim()), add("texts", s[2].trim());
    }
  }
  for (const kase of readAll("cases")) {
    for (const d of kase.documents) add("names", d.title), add("names", d.localEventLabel), add("names", d.publisher);
    for (const e of kase.evidence) {
      add("texts", e.excerpt);
      add("titles", /^제\d+조(?:의\d+)?\((.+)\)$/s.exec(e.anchor)?.[1]);
    }
    for (const p of kase.paths) for (const term of p.absenceCheck?.searchedFor ?? []) add("terms", term);
  }
  for (const file of readAll("news")) {
    for (const a of file.articles) {
      add("names", a.title), add("names", a.publisher);
      for (const c of a.claims) {
        add("texts", c.quote), add("names", c.provision);
        add("titles", c.located?.title), add("titles", c.final?.title);
      }
    }
  }
  return out;
}

describe("the translation table", () => {
  const shown = shownStrings();

  it.each(["titles", "names", "texts", "terms"] as const)("holds English for every Korean %s the screens show, and nothing else", (section) => {
    const keys = Object.keys(TRANSLATIONS[section]);
    expect([...shown[section]].filter((s) => !keys.includes(s)), "no English").toEqual([]);
    expect(keys.filter((k) => !shown[section].has(k)), "not shown anywhere").toEqual([]);
    for (const [ko, en] of Object.entries(TRANSLATIONS[section])) {
      expect(en.trim(), ko).not.toBe("");
      expect(HANGUL.test(en), ko).toBe(false);
    }
  });

  it("gives one English to a name that is in both name lists", () => {
    for (const [ko, en] of Object.entries(TRANSLATIONS.titles)) if (Object.hasOwn(TRANSLATIONS.names, ko)) expect(TRANSLATIONS.names[ko], ko).toBe(en);
  });

  it("says what it is: the team's own translation, never evidence", () => {
    expect(TRANSLATIONS.note).toContain("D-035");
    expect(TRANSLATIONS.note).toContain("never evidence");
  });

  it("is looked up only in English, by the exact string", () => {
    const title = Object.keys(TRANSLATIONS.titles)[0]!;
    const text = Object.keys(TRANSLATIONS.texts)[0]!;
    expect(nameOf(title)).toBe(TRANSLATIONS.titles[title]);
    expect(translationOf(text)).toBe(TRANSLATIONS.texts[text]);
    expect(translationOf(`${text} `)).toBeNull();
    expect(nameOf("없는 이름")).toBe("없는 이름");
    expect(artName(`제1조(${title})`)).toBe(`Art. 1 (${TRANSLATIONS.titles[title]})`);
    setLanguage("ko");
    expect(nameOf(title)).toBe(title);
    expect(translationOf(text)).toBeNull();
    expect(glossOf(Object.keys(TRANSLATIONS.terms)[0]!)).toBeNull();
    expect(artName(`제1조(${title})`)).toBe(`제1조(${title})`);
  });
});

/** Korean text whose nearest language mark is not Korean: on the English screen there must be none. */
function unmarked(el: HTMLElement): string[] {
  const out: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent ?? "";
    if (HANGUL.test(text) && n.parentElement?.closest("[lang]")?.getAttribute("lang") !== "ko") out.push(text.trim().slice(0, 80));
  }
  return out;
}

const REF = "2026-12-02";
const at = (hash: string) => {
  window.history.replaceState(null, "", `/${hash}`);
  return render(<Explorer referenceDate={REF} />);
};

describe("the English screen", () => {
  it.each(["", "#/lab", "#/trace/kr15", "#/trace/kr34", "#/trace/us2", "#/genome", "#/try", "#/play"])("leaves no Korean unmarked at %s", (hash) => {
    const { container } = at(hash);
    expect(unmarked(container)).toEqual([]);
  });

  it("leaves no Korean unmarked on the instrument with one article open", async () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at("#/play");
    await userEvent.click(screen.getByRole("button", { name: t("explore.play.start") }));
    await userEvent.click(screen.getAllByRole("button", { name: /^Art\. 15 / })[0]!);
    expect(unmarked(container)).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: t("explore.play.more") }));
    expect(unmarked(container)).toEqual([]);
    expect(container.querySelector(".pdetail__title")?.textContent).toBe(TRANSLATIONS.titles["반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충"]);
    // Each edit reads in English, with the aligned official Korean kept under its KOR switch.
    const chips = [...container.querySelectorAll(".ed li")];
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      const [from, to] = [...chip.querySelectorAll(".kor__text .ed__ko [lang='ko']")].map((n) => n.textContent ?? "");
      expect(chip.querySelector(".ed__en")?.textContent).toBe(`${translationOf(from)} → ${translationOf(to)}`);
    }
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: t("explore.play.close") }));
    await userEvent.click(screen.getAllByRole("button", { name: /^Art\. 34 / })[0]!);
    await screen.findByText(/^Art\. 34\. Not found/);
    expect(unmarked(container)).toEqual([]);
  });

  it("leaves no Korean unmarked on the map with an article picked on either strand", async () => {
    const { container } = at(`#/genome/${encodeURIComponent("제15조")}`);
    expect(unmarked(container)).toEqual([]);
    await userEvent.click(screen.getAllByRole("button", { name: /^Law Art\. 23 / })[0]!);
    expect(unmarked(container)).toEqual([]);
  });

  it.each(NEWS.flatMap((f) => f.articles).map((a) => [a.inputId]))("leaves no Korean unmarked on report %s, for any provision picked", async (inputId) => {
    const { container } = at(hrefOf({ page: "news", article: inputId, claim: null }));
    const chips = [...container.querySelectorAll<HTMLButtonElement>(".claimchip")];
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      await userEvent.click(chip);
      expect(unmarked(container), chip.textContent ?? "").toEqual([]);
    }
  });

  it("leaves no Korean unmarked in the Korean case, its nodes and every panel", async () => {
    const { container } = at("#/cases");
    await userEvent.click(screen.getByRole("button", { name: t("mode.kr") }));
    expect(unmarked(container)).toEqual([]);
    const items = [...container.querySelectorAll<HTMLButtonElement>(".node, .label, .not-drawn__open")];
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      await userEvent.click(item);
      expect(unmarked(container), item.textContent ?? "").toEqual([]);
    }
  });

  it("keeps the clause traced as written and gives its English under it, labelled", () => {
    const { container } = at("#/trace/kr15");
    const quote = container.querySelector(".specimen__text")!;
    expect(quote.getAttribute("lang")).toBe("ko");
    const tr = container.querySelector(".specimen .translation")!;
    expect(tr.textContent).toBe(`${t("panel.translation")}${translationOf(quote.textContent)}`);
    // The two aligned texts stay in Korean, each with its English under the track.
    const track = screen.getByRole("region", { name: t("explore.verdict.carried_changed") }).querySelector(".track")!;
    expect(track.querySelectorAll(".track__translations .translation")).toHaveLength(2);
  });

  it("gives each quoted news sentence its English, labelled", () => {
    const { container } = at("#/news/sedaily-20002418");
    const sentences = [...container.querySelectorAll(".sentence__text")].filter((p) => p.querySelector("[lang='ko']"));
    expect(sentences.length).toBeGreaterThan(0);
    for (const s of sentences) expect(s.querySelector(".translation")?.textContent).toContain(t("panel.translation"));
    expect(container.querySelector(".flow__node--news .translation")).not.toBeNull();
  });

  it("shows an excerpt's English as a Translation row in the evidence panel", async () => {
    const { container } = at("#/cases");
    await userEvent.click(screen.getByRole("button", { name: t("mode.kr") }));
    const clause = [...container.querySelectorAll<HTMLButtonElement>(".node--clause")].find((b) => b.textContent?.startsWith("Art. 15"))!;
    await userEvent.click(clause);
    const panel = container.querySelector(".panel")!;
    const rows = [...panel.querySelectorAll(".panel__row")];
    const excerpt = rows.find((r) => r.querySelector("dt")?.textContent === t("panel.excerpt"))!;
    const translation = rows.find((r) => r.querySelector("dt")?.textContent === t("panel.translation"))!;
    expect(excerpt.querySelector("dd [lang='ko']")).not.toBeNull();
    expect(translation.querySelector("dd")!.textContent).toBe(translationOf(excerpt.querySelector("dd")!.textContent));
  });

  it("explains why the examples paste Korean, and gives the clause in English in the result", async () => {
    const { container } = at("#/try");
    expect(screen.getByText(t("explore.try.exampleNote"))).toBeTruthy();
    await userEvent.click(screen.getAllByRole("button", { name: /Art\. 15/ })[0]!);
    await waitFor(() => expect(screen.getByText(t("explore.try.shape.ko-article", { n: 44 }))).toBeTruthy());
    await userEvent.click(screen.getByRole("button", { name: t("explore.try.run") }));
    const found = await screen.findByRole("region", { name: t("explore.try.stamp.found") });
    expect(found.textContent).toContain(`Art. 18 ${nameOf("반도체산업의 발전을 위한 산업기반시설의 설치ㆍ확충")}`);
    expect(found.querySelectorAll(".track__translations .translation")).toHaveLength(2);
    // An example's official text keeps its language mark, in the boxes and in the result.
    expect(unmarked(container)).toEqual([]);
    const [box] = screen.getAllByRole("textbox");
    expect(box!.getAttribute("lang")).toBe("ko");
    await userEvent.click(screen.getAllByRole("button", { name: /Art\. 34/ })[0]!);
    await waitFor(() => expect((container.querySelector("textarea") as HTMLTextAreaElement).value).toContain("근로시간"));
    await userEvent.click(screen.getByRole("button", { name: t("explore.try.run") }));
    const none = await screen.findByRole("region", { name: t("explore.try.stamp.none") });
    expect(none.querySelector(".pass__clause .translation")).not.toBeNull();
    // Once a person edits a box, its text is theirs: no language is claimed for it.
    const [clause] = screen.getAllByRole("textbox");
    await userEvent.type(clause!, " ");
    expect(clause!.getAttribute("lang")).toBeNull();
  });
});

describe("the Korean screen", () => {
  it("shows the records as written, with no translation", () => {
    setLanguage("ko");
    const { container } = at("#/trace/kr15");
    expect(container.querySelector(".translation")).toBeNull();
    expect(container.querySelector(".specimen__where")!.textContent).toContain("제15조(반도체산업 산업기반시설에 대한 지원)");
    expect(container.textContent).not.toContain(t("explore.translated"));
  });
});
