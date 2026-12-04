import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../../src/i18n/t";
import { mutationCounts } from "../../src/ui/explore/AlignTrack";
import { type AlignClause, ALIGNMENTS, directOf, genomeOf, mutationOf, NEWS, verdictOf } from "../../src/ui/explore/data";
import { Explorer } from "../../src/ui/explore/Explorer";
import { relatedOf } from "../../src/ui/explore/GeneMap";
import { artName, docName } from "../../src/ui/explore/names";
import { relationOf } from "../../src/ui/explore/NewsPage";
import { hrefOf, parseRoute } from "../../src/ui/explore/router";

// The explorer reads the real bundled cases, data/alignment/ and data/news/ (no network).

afterEach(() => {
  cleanup();
  setLanguage("en");
  window.sessionStorage.clear();
  delete document.documentElement.dataset.motion;
  window.history.replaceState(null, "", "/");
});

const REF = "2026-12-01";
const at = (hash: string) => {
  window.history.replaceState(null, "", `/${hash}`);
  return render(<Explorer referenceDate={REF} />);
};

describe("routes", () => {
  it("parses every feature route and writes it back", () => {
    for (const r of [
      { page: "home" },
      { page: "genome", anchor: null },
      { page: "genome", anchor: "제15조" },
      { page: "genome", anchor: "to:제8조" },
      { page: "trace", id: "kr34" },
      { page: "news", article: "sedaily-20002418", claim: 3 },
      { page: "news", article: null, claim: null },
      { page: "try" },
      { page: "play" },
      { page: "root", id: "kr15" },
      { page: "root", id: null },
      { page: "cases" },
    ] as const)
      expect(parseRoute(hrefOf(r))).toEqual(r);
  });

  it("still opens the earlier tab addresses, and the bare or an unknown address opens the instrument", () => {
    expect(parseRoute("#news")).toEqual({ page: "news", article: null, claim: null });
    expect(parseRoute("#map")).toEqual({ page: "genome", anchor: null });
    expect(parseRoute("#cases")).toEqual({ page: "cases" });
    expect(parseRoute("#/nowhere")).toEqual({ page: "play" });
    expect(parseRoute("")).toEqual({ page: "play" });
    expect(parseRoute("#/")).toEqual({ page: "play" });
    expect(parseRoute("#/lab")).toEqual({ page: "home" });
    expect(parseRoute("#/genome/%E0%A4%A")).toEqual({ page: "genome", anchor: null });
  });
});

describe("the Lab's top bar", () => {
  it.each(["#/lab", "#/root/kr15", "#/root/kr34", "#/trace/us2", "#/news", "#/genome", "#/try", "#/cases"])("opens %s under the same seven tabs", (hash) => {
    at(hash);
    const nav = screen.getByRole("navigation", { name: t("explore.navLabel") });
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#/play", "#/lab", "#/root/kr15", "#/news", "#/genome", "#/try", "#/cases"]);
    expect(nav.closest(".topbar")).not.toBeNull();
    expect(within(nav).getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page")).toHaveLength(1);
  });

  it("lights Root finder for both of its pages, and leads the wordmark back to the instrument", () => {
    for (const hash of ["#/root/kr34", "#/trace/us2"]) {
      at(hash);
      const nav = screen.getByRole("navigation", { name: t("explore.navLabel") });
      expect(within(nav).getByRole("link", { name: t("explore.nav.trace") }).getAttribute("aria-current")).toBe("page");
      expect(document.querySelector(".topbar__brand")?.getAttribute("href")).toBe("#/play");
      cleanup();
    }
  });

  it("sends every link to a Korean clause's trace to the root page, and the U.S. one to the long page", () => {
    at("#/lab");
    expect(screen.getAllByRole("link", { name: /Trace a clause/ })[0]!.getAttribute("href")).toBe("#/root/kr15");
    cleanup();
    at("#/trace/us2");
    const picker = screen.getByRole("navigation", { name: t("explore.questionsLabel") });
    expect(within(picker).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#/root/kr15", "#/root/kr34", "#/trace/us2"]);
  });

  it("keeps the case tabs of the root page in a row of their own, under the bar", () => {
    at("#/root/kr15");
    const tabs = screen.getByRole("navigation", { name: t("explore.questionsLabel") });
    expect(tabs.closest(".topbar")).toBeNull();
    expect(within(tabs).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#/root/kr15", "#/root/kr34", "#/trace/us2"]);
  });
});

describe("dashboard", () => {
  it("opens with the question, one link per feature, and counts from the bill-wide map", () => {
    at("#/lab");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(t("explore.headline"));
    const nav = screen.getByRole("navigation", { name: t("explore.navLabel") });
    expect(within(nav).getAllByRole("link")).toHaveLength(7);
    expect(within(nav).getByRole("link", { name: t("explore.nav.play") }).getAttribute("href")).toBe("#/play");
    expect(within(nav).getByRole("link", { name: t("explore.nav.home") }).getAttribute("aria-current")).toBe("page");
    const kpis = screen.getByRole("region", { name: t("explore.home.kpiLabel") });
    const value = (k: string) => within(kpis).getByText(t(`explore.kpi.${k}`)).nextElementSibling?.textContent;
    expect([value("total"), value("found"), value("moved"), value("none"), value("added"), value("checked")]).toEqual(["41", "37", "32", "4", "7", "18 of 41"]);
    expect(document.body.textContent).not.toMatch(/%|similar|score\b/i);
  });

  it("keeps the engine's counts apart from the eighteen the people checked (review of 2026-12-01, item 4)", () => {
    at("#/lab");
    const kpis = screen.getByRole("region", { name: t("explore.home.kpiLabel") });
    expect(kpis.textContent).toContain(t("explore.kpi.engine"));
    expect(kpis.textContent).toContain("Human-confirmed: 18 of 41 — the other 23 are engine candidates awaiting a person's check.");
    expect(kpis.textContent).not.toContain("Checked by two");
  });

  it("names an article on the map when the pointer is on it", async () => {
    at("#/lab");
    const map = screen.getByRole("region", { name: t("explore.home.mapLabel") });
    const band = within(map).getByRole("button", { name: /^Bill Art\. 15 / });
    await userEvent.hover(band);
    expect(map.textContent).toContain("Art. 18");
    expect(map.textContent).toContain(t("explore.status.checked"));
  });
});

describe("root finder", () => {
  it("answers 제15조 from the engine and the checked path, with the mutations named", () => {
    at("#/trace/kr15");
    const answer = screen.getByRole("region", { name: t("explore.verdict.carried_changed") });
    expect(answer.textContent).toContain("Art. 18 of Act No. 21337");
    expect(answer.textContent).toContain(t("explore.check.confirmed"));
    expect(answer.textContent).toContain(t("explore.track.count.substitution", { n: 4 }));
    expect(answer.querySelectorAll("del").length).toBeGreaterThan(0);
    expect(answer.querySelectorAll("ins").length).toBeGreaterThan(0);
  });

  it("answers 제34조 as not found, with the checked absence and its search term", () => {
    at("#/trace/kr34");
    const answer = screen.getByRole("region", { name: t("explore.verdict.not_found") });
    expect(answer.textContent).toContain(t("explore.check.absence", { terms: "근로시간 (working hours)" }));
  });

  it("shows the 제34조 absence as the clause, the final law searched as a whole, and how, never the unrelated 제18조 (item 1-1)", () => {
    at("#/trace/kr34");
    const answer = screen.getByRole("region", { name: t("explore.verdict.not_found") });
    const card = answer.querySelector(".checkcard") as HTMLElement;
    expect(card.textContent).toContain(t("explore.check.part.clause"));
    expect(card.textContent).toContain("Art. 34 (Special Provisions on Working Hours, etc.)");
    expect(card.textContent).toContain(t("explore.check.part.searched"));
    expect(card.textContent).toContain("Act No. 21337, the whole text");
    expect(card.textContent).toContain(t("explore.check.part.method"));
    expect(card.textContent).toContain(t("explore.check.method", { terms: "근로시간 (working hours)" }));
    expect(card.textContent).toContain(t("explore.check.wordsOnly"));
    expect(card.textContent).not.toContain("Art. 18");
  });

  it("answers H.R. 748 with no root in the enrolled bill and the same words in a separate law", () => {
    at("#/trace/us2");
    expect(screen.getByRole("region", { name: t("explore.verdict.not_found") }).textContent).toContain("H.R. 748 (Enrolled Bill)");
    const sep = screen.getByRole("region", { name: t("explore.verdict.separate_law") });
    expect(sep.textContent).toContain("Div. N SEC. 503");
    expect(sep.textContent).toContain(t("explore.check.confirmed"));
  });

  it("keeps the bill's path and the clause's path of H.R. 748 apart, with dates from the case and the official links (item 2)", () => {
    at("#/trace/us2");
    const paths = screen.getByRole("region", { name: t("explore.paths.label") });
    const [bill, clause] = within(paths).getAllByRole("listitem");
    expect(bill!.textContent).toContain(t("explore.paths.track.number"));
    expect(bill!.textContent).toContain("H.R. 748 (116th Congress) → CARES Act, March 27, 2020");
    expect(bill!.textContent).toContain(t("explore.status.checked"));
    expect(within(bill!).getByRole("link", { name: t("explore.paths.link.us2Bill") }).getAttribute("href")).toBe("https://www.govinfo.gov/content/pkg/PLAW-116publ136/html/PLAW-116publ136.htm");
    expect(clause!.textContent).toContain(t("explore.paths.track.clause"));
    expect(clause!.textContent).toContain("Tax repeal → separate law, P.L. 116-94 §503, December 20, 2019");
    expect(clause!.textContent).toContain(t("explore.status.checked"));
    expect(within(clause!).getByRole("link", { name: t("explore.paths.link.us2Clause") }).getAttribute("href")).toBe("https://www.govinfo.gov/content/pkg/USCODE-2024-title26/html/USCODE-2024-title26-subtitleD-chap43.htm");
    // Both paths are read from the case file: the number-track path from the traced clause's version, and the checked clause path.
    expect(within(paths).getAllByRole("listitem")).toHaveLength(2);
  });

  it("splits no other trace", () => {
    at("#/trace/kr15");
    expect(screen.queryByRole("region", { name: t("explore.paths.label") })).toBeNull();
  });

  it("offers the three traced clauses, and an unknown id opens the first", () => {
    at("#/trace/nope");
    const picker = screen.getByRole("navigation", { name: t("explore.questionsLabel") });
    const links = within(picker).getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(links[0]!.getAttribute("aria-current")).toBe("page");
  });
});

describe("from the news", () => {
  it("opens on the checked sentence and draws a candidate path for an unchecked one", async () => {
    at("#/news/sedaily-20002418");
    const path = screen.getByRole("complementary", { name: t("explore.news.pathLabel") });
    expect(path.textContent).toContain(t("explore.news.relation.sameAbsence", { terms: "근로시간 (working hours)" }));
    expect(path.textContent).toContain(t("explore.check.wordsOnly"));
    expect(path.textContent).toContain("Art. 34");
    expect(path.textContent).toContain(t("explore.news.votesBill", { n: 3 }));
    await userEvent.click(screen.getByRole("button", { name: /Legal basis for financial support/ }));
    expect(path.textContent).toContain(t("explore.news.candidate"));
    expect(path.textContent).not.toContain(t("explore.status.checked"));
  });

  it("reads Confirmed on the three claims whose paths two roles checked on 2026-12-02", async () => {
    at("#/news/sedaily-20002418");
    const path = screen.getByRole("complementary", { name: t("explore.news.pathLabel") });
    for (const [name, root] of [[/Designating semiconductor clusters/, "Art. 11"], [/Legal basis for tax support/, "Art. 31"], [/Special Account for Strengthening/, "Art. 35"]] as const) {
      const chip = screen.getByRole("button", { name });
      expect(chip.className).toContain("claimchip--checked");
      await userEvent.click(chip);
      expect(path.textContent).toContain(t("explore.status.checked"));
      expect(path.textContent).toContain(root);
    }
  });

  it("links the regulatory-improvement claim to final 제23조 directly, with its lineage Not verified (item 1-2)", async () => {
    at("#/news/sedaily-20002418");
    const chip = screen.getByRole("button", { name: /Allowing requests for related regulatory improvements/ });
    expect(chip.textContent).toContain("Law Art. 23");
    expect(chip.className).not.toContain("claimchip--checked");
    await userEvent.click(chip);
    const path = screen.getByRole("complementary", { name: t("explore.news.pathLabel") });
    expect(path.textContent).toContain(t("explore.news.inLawDirect"));
    expect(path.textContent).toContain("Art. 23 Requests for Regulatory Improvement, etc.");
    expect(path.textContent).toContain(t("explore.news.onlyInFinal", { anchor: "Art. 23" }));
    expect(path.textContent).toContain(t("explore.news.setAside", { bill: "Art. 5", root: "Art. 9", anchor: "Art. 23" }));
    expect(path.textContent).toContain(t("explore.news.votesLaw", { n: 2 }));
    expect(path.textContent).not.toContain(t("explore.news.finalRoot", { anchor: "Art. 9" }));
    expect(path.textContent).toContain(t("explore.news.candidate"));
    expect(within(path).getByRole("link", { name: t("explore.news.openMap") }).getAttribute("href")).toBe(hrefOf({ page: "genome", anchor: "to:제23조" }));
  });

  it("draws the chain through the original bill when the final law, searched directly, agrees", () => {
    const news = NEWS[0]!.articles.flatMap((a) => a.claims);
    const direct = news.filter((c) => directOf(c));
    expect(direct.map((c) => c.final?.anchor)).toEqual(["제23조", "제23조"]);
    expect(news.filter((c) => c.claimByModel === "not_included").every((c) => c.final === null && directOf(c) === null)).toBe(true);
  });

  it("offers both editions of the report", () => {
    at("#/news");
    const tabs = screen.getByRole("navigation", { name: t("explore.news.articlesLabel") });
    expect(within(tabs).getAllByRole("link")).toHaveLength(2);
  });

  it("opens on the edition in the reader's language: English on the English screen, Korean on the Korean one", () => {
    const current = () => {
      const tabs = screen.getByRole("navigation", { name: t("explore.news.articlesLabel") });
      return within(tabs).getAllByRole("link").map((a) => a.getAttribute("aria-current"));
    };
    at("#/news");
    expect(current()).toEqual([null, "page"]);
    cleanup();
    setLanguage("ko");
    at("#/news");
    expect(current()).toEqual(["page", null]);
  });

  it("does not print the name of the model that read the sentences", () => {
    at("#/news");
    expect(document.body.textContent).toContain("2026-12-01");
    expect(document.body.textContent).not.toMatch(/anthropic|claude|sonnet|us\.[a-z]+\./i);
  });
});

describe("gene map", () => {
  it("lists all 41 original articles, eighteen of them checked", () => {
    at("#/genome");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(41);
    expect(rows.filter((r) => r.textContent?.includes(t("explore.status.checked")))).toHaveLength(18);
  });

  it("opens the article in the address, and a click on the map picks another", async () => {
    at(`#/genome/${encodeURIComponent("제34조")}`);
    const side = screen.getByRole("complementary", { name: t("explore.genome.sideLabel") });
    expect(side.textContent).toContain(t("explore.gene.fate.none"));
    await userEvent.click(screen.getByRole("button", { name: /^Bill Art\. 15 / }));
    expect(side.textContent).toContain("Art. 18");
    expect(decodeURIComponent(window.location.hash)).toBe("#/genome/제15조");
  });

  it("says a checked article was checked, also when the case holds no trace page for it", () => {
    at(`#/genome/${encodeURIComponent("제27조")}`);
    const side = screen.getByRole("complementary", { name: t("explore.genome.sideLabel") });
    expect(side.textContent).toContain(t("explore.status.checked"));
    expect(side.textContent).toContain(t("explore.gene.checkedHint"));
    expect(side.textContent).not.toContain(t("explore.gene.candidateHint"));
    expect(side.textContent).not.toContain(t("explore.status.candidate"));
  });

  it("keeps the candidate sentence for an article no person has checked", () => {
    at(`#/genome/${encodeURIComponent("제6조")}`);
    const side = screen.getByRole("complementary", { name: t("explore.genome.sideLabel") });
    expect(side.textContent).toContain(t("explore.status.candidate"));
    expect(side.textContent).toContain(t("explore.gene.candidateHint"));
    expect(side.textContent).not.toContain(t("explore.gene.checkedHint"));
  });

  it("filters the map without changing what it says", async () => {
    at("#/genome");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(t("explore.genome.filter.none")) }));
    expect(screen.getByRole("button", { name: new RegExp(t("explore.genome.filter.none")) }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows in the table only what the picked filter shows, with its name and count (item 3)", async () => {
    at("#/genome");
    const table = () => screen.getByRole("table");
    const body = () => within(table()).getAllByRole("row").slice(1);
    expect(within(table()).getByText("All — 41 articles")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${t("explore.genome.filter.new")}`) }));
    expect(within(table()).getByText("Only in the final law — 7 articles")).toBeTruthy();
    expect(body()).toHaveLength(7);
    expect(body().every((r) => r.textContent?.includes(t("explore.gene.fate.new")))).toBe(true);
    expect(body().some((r) => r.textContent?.includes("Art. 23"))).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${t("explore.genome.filter.none")}`) }));
    expect(within(table()).getByText("Not found — 4 articles")).toBeTruthy();
    expect(body()).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${t("explore.genome.filter.kept")}`) }));
    expect(body()).toHaveLength(5);
  });
});

describe("cases", () => {
  it("keeps the earlier scan screen and the form on their own route", () => {
    at("#/cases");
    expect(screen.getByRole("button", { name: t("mode.own") })).toBeTruthy();
  });

  it("names the record the screen holds, in the reader's language", () => {
    const en = at("#/cases");
    const title = () => en.container.querySelector(".page--cases h1")!;
    expect(title().textContent).toBe(t("explore.cases.title"));
    expect(title().textContent).toBe("The record behind Confirmed");
    cleanup();
    setLanguage("ko");
    const ko = at("#/cases");
    expect(ko.container.querySelector(".page--cases h1")!.textContent).toBe(t("explore.cases.title"));
    expect(ko.container.querySelector(".page--cases h1")!.textContent).toBe("확인됨, 그 뒤의 기록");
  });

  it("names the act on the enrolled bill's card, from the case's own title, and on no other card", async () => {
    const { container } = at("#/cases");
    const names = () => [...container.querySelectorAll(".node--version .node__name")].map((n) => n.textContent);
    expect(names()).toEqual(["CARES Act"]);
    await userEvent.click(screen.getByRole("button", { name: t("mode.kr") }));
    expect(names()).toEqual([]);
  });
});

describe("display names", () => {
  it("writes article and act numbers in the reader's language and leaves other identifiers alone", () => {
    expect([artName("제15조"), artName("제15조의2"), artName("제18조(산업기반시설)"), artName("SEC. 503"), artName(null)]).toEqual(["Art. 15", "Art. 15-2", "Art. 18(산업기반시설)", "SEC. 503", ""]);
    expect([docName("법률 제21337호"), docName("H.R. 748"), docName("2205453")]).toEqual(["Act No. 21337", "H.R. 748", "2205453"]);
    setLanguage("ko");
    expect([artName("제15조의2"), docName("법률 제21337호")]).toEqual(["제15조의2", "법률 제21337호"]);
  });
});

describe("record-state rules", () => {
  const clause = (over: Partial<AlignClause>): AlignClause => ({
    from: { documentId: "A", versionId: "v", anchor: "제1조" }, searched: [], result: "root_found", to: null, toIndex: null, segments: [["same", "x"]], texts: null, verifiedPathId: null, ...over,
  });
  it("names the verdict from the result and the checked path kind", () => {
    expect(verdictOf(clause({ result: "no_root" }), undefined)).toBe("not_found");
    expect(verdictOf(clause({}), "same_outcome_separate_law")).toBe("separate_law");
    expect(verdictOf(clause({ segments: [["changed", "a", "b"]] }), "carried")).toBe("carried_changed");
    expect(verdictOf(clause({}), "carried")).toBe("carried");
  });
  it("compares a report with the record only when both say something", () => {
    const c = (claimByModel: "included" | "not_included" | "unclear", finalResult: "root_found" | "no_root" | null) =>
      ({ quote: null, provision: "p", claimByModel, votes: [] as string[], located: { anchor: "x", title: null, finalResult, finalAnchor: null, verifiedPathId: null } });
    expect(relationOf(c("not_included", "no_root"))).toBe("same");
    expect(relationOf(c("included", "no_root"))).toBe("different");
    expect(relationOf(c("unclear", "no_root"))).toBeNull();
    expect(relationOf(c("included", null))).toBeNull();
  });
  it("names a changed stretch in sequence-alignment terms; whitespace is not a change", () => {
    expect(mutationOf(["changed", "a", "b"])).toBe("substitution");
    expect(mutationOf(["changed", "", "b"])).toBe("insertion");
    expect(mutationOf(["changed", "a", ""])).toBe("fromOnly");
    expect(mutationOf(["space", "a b", "a  b"])).toBeNull();
    expect(mutationCounts([["same", "x"], ["space", " ", "  "], ["changed", "a", "b"]])).toEqual({ same: 1, substitution: 1, insertion: 0, fromOnly: 0 });
  });
  it("lays both documents to scale and counts the map without a person's check", () => {
    const file = ALIGNMENTS.find((a) => a.caseId === "kr-semiconductor-special-act")!;
    const g = genomeOf(file, file.maps[0]!, null);
    expect(g.counts).toMatchObject({ total: 41, found: 37, kept: 5, moved: 32, none: 4, added: 7, checked: 0, toTotal: 44 });
    for (const bands of [g.fromBands, g.toBands]) {
      expect(bands[0]!.a).toBe(0);
      expect(bands.at(-1)!.b).toBeCloseTo(1, 6);
      for (let i = 1; i < bands.length; i++) expect(bands[i]!.a).toBeGreaterThan(bands[i - 1]!.b);
    }
    expect(relatedOf(g, { side: "from", anchor: "제15조" }).to).toEqual(new Set(["제18조"]));
    expect(relatedOf(g, { side: "to", anchor: "제8조" }).from.size).toBe(0);
  });
});

describe("instrument (#/play)", () => {
  const start = () => userEvent.click(screen.getByRole("button", { name: t("explore.play.start") }));
  const more = () => userEvent.click(screen.getByRole("button", { name: t("explore.play.more") }));

  it("is what the bare address opens: one Start over the board, and the Lab is one link away", async () => {
    document.documentElement.dataset.motion = "reduce";
    at("");
    expect(screen.getByRole("link", { name: t("explore.play.lab") }).getAttribute("href")).toBe("#/lab");
    expect(screen.queryAllByRole("button", { name: /^Art\. \d+ / })).toHaveLength(0);
    await start();
    expect(screen.getAllByRole("button", { name: /^Art\. \d+ / })).toHaveLength(41);
  });

  it("opens one article's reading in a bar under the board, and its card only on the bar's button", async () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at("#/play");
    await start();
    await userEvent.click(screen.getAllByRole("button", { name: /^Art\. 15 / })[0]!);
    // The board is still the board: nothing covers it until the reader asks for the card.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(screen.getByRole("status")).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    await more();
    const card = screen.getByRole("dialog");
    expect(within(card).getByText(t("explore.play.moved", { from: "Art. 15", to: "Art. 18" }))).toBeTruthy();
    // The stamp names which side each number is on, and the verdict.
    expect(card.querySelector(".stamp__top")?.textContent).toBe(`${t("explore.play.stampBill", { from: "Art. 15" })} → ${t("explore.play.stampLaw", { to: "Art. 18" })}`);
    expect(card.querySelector(".stamp__word")?.textContent).toBe(t("explore.play.stampMoved"));
    expect(within(card).getByText(t("explore.status.checked"))).toBeTruthy();
    // Art. 15 names its edits in English above the chips, and links to the full trace.
    expect(card.querySelectorAll(".ed li")).toHaveLength(4);
    expect(within(card).getAllByRole("link", { name: t("explore.play.open") })[0]!.getAttribute("href")).toBe("#/root/kr15");
    expect(t("explore.play.open")).not.toMatch(/film/i);
    // On the English screen the official Korean of each edit waits under a KOR switch.
    const kor = within(card).getAllByRole("button", { name: t("explore.kor.button") });
    expect(kor.length).toBeGreaterThanOrEqual(4);
    expect(kor[0]!.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(kor[0]!);
    expect(kor[0]!.getAttribute("aria-expanded")).toBe("true");
    // Closing the card hands the board back with the reading still in its bar, and the count moved.
    await userEvent.click(within(card).getByRole("button", { name: t("explore.play.close") }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(t("explore.play.count", { n: 1, total: 41 }))).toBeTruthy();
    expect(container.querySelector('[data-key="from:제15조"]')!.classList.contains("is-read")).toBe(true);
    expect(document.body.textContent).not.toMatch(/%|similar|score\b|deleted/i);
  });

  it("reads Confirmed on the articles whose paths two roles checked, and Engine candidate on the others", async () => {
    document.documentElement.dataset.motion = "reduce";
    at("#/play");
    await start();
    const keys = () => screen.getAllByRole("button", { name: /^Art\. \d+ / });
    for (const [i, to] of [[18, "Art. 11"], [26, "Art. 31"], [10, "Art. 35"]] as const) {
      await userEvent.click(keys()[i]!);
      expect(within(screen.getByRole("status")).getByText(t("explore.play.moved", { from: `Art. ${i + 1}`, to }))).toBeTruthy();
      await more();
      const card = screen.getByRole("dialog");
      expect(card.querySelector(".play__status")?.textContent).toBe(t("explore.status.checked"));
      await userEvent.click(within(card).getByRole("button", { name: t("explore.play.close") }));
    }
    await userEvent.click(keys()[5]!);
    expect(within(screen.getByRole("status")).getByText(t("explore.play.moved", { from: "Art. 6", to: "Art. 5" }))).toBeTruthy();
    await more();
    expect(screen.getByRole("dialog").querySelector(".play__status")?.textContent).not.toBe(t("explore.status.checked"));
  });
});

describe("root finder (#/root)", () => {
  it("sets Art. 15 against Art. 18 syllable by syllable, with the two roles' stamps", async () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at("#/root/kr15");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(t("explore.root.headFound", { from: "Art. 15", to: "Art. 18" }));
    // 44 articles in the strip, the 18th lit.
    const boxes = container.querySelectorAll(".rscan__box");
    expect(boxes).toHaveLength(44);
    expect(container.querySelector(".rscan__box.is-hit")?.textContent).toBe("18");
    // One screen first: the counts and who checked it; the syllables wait behind one button.
    expect([...container.querySelectorAll(".rfact__n")].map((n) => n.textContent)).toEqual(["6", "4"]);
    expect(container.querySelector(".rfact--who .play__status")?.textContent).toBe(t("explore.status.checked"));
    expect(container.querySelector(".aln")).toBeNull();
    const more = screen.getByRole("button", { name: new RegExp(t("explore.root.openFound")) });
    await userEvent.click(more);
    expect(screen.getByRole("dialog", { name: t("explore.root.detailFound", { from: "Art. 15", to: "Art. 18" }) })).toBeTruthy();
    // Counts only: 6 same stretches, 4 changed, each changed stretch numbered once.
    expect(screen.getByText(t("explore.root.alnSame", { n: 6 }))).toBeTruthy();
    expect(screen.getByText(t("explore.root.alnSub", { n: 4 }))).toBeTruthy();
    expect([...container.querySelectorAll(".aln__n")].map((n) => n.textContent)).toEqual(["1", "2", "3", "4"]);
    // Every syllable of both official texts is in the alignment, in order.
    const c = ALIGNMENTS.find((a) => a.caseId === "kr-semiconductor-special-act")!.clauses.find((x) => x.from.anchor === "제15조" && x.result === "root_found")!;
    const strip = (s: string) => s.replace(/\s/g, "");
    const side = (cls: string) => strip([...container.querySelectorAll(cls)].map((n) => n.textContent).join("").replace(/–/g, ""));
    expect(side(".aln__b")).toBe(strip(c.segments.map((s) => s[1]).join("")));
    expect(side(".aln__l")).toBe(strip(c.segments.map((s) => (s[0] === "same" ? s[1] : s[2])).join("")));
    // Two stamps, and Confirmed only because both roles checked.
    expect(container.querySelectorAll(".rstamp__mark")).toHaveLength(2);
    expect(container.querySelector(".rrec .play__status")?.textContent).toBe(t("explore.status.checked"));
    // The Seoul Economic Daily sentence is a Proposal, under 200 characters.
    const quote = container.querySelector(".rnews__quote")?.textContent ?? "";
    expect(quote.length).toBeGreaterThan(0);
    expect(quote.length).toBeLessThanOrEqual(200);
    expect(screen.getByText(t("explore.root.proposal"))).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/%|similar|score\b|deleted/i);
    // Escape closes the sheet and hands focus back to the button.
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: new RegExp(t("explore.root.openFound")) }));
  });

  it("shows Art. 34 as not found in this final version, with the search both roles ran", async () => {
    document.documentElement.dataset.motion = "reduce";
    const { container } = at("#/root/kr34");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(t("explore.root.headNone", { from: "Art. 34" }));
    expect(container.querySelector(".rscan__box.is-hit")).toBeNull();
    expect(screen.getByText(t("explore.play.noMatch", { n: 44 }))).toBeTruthy();
    expect(container.querySelector(".rfact__terms")?.textContent).toContain("근로시간");
    expect(container.querySelector(".rfact__n--none")?.textContent).toBe("0");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(t("explore.root.openNone")) }));
    expect(container.querySelector(".rsearch__field")?.textContent).toContain("근로시간");
    expect(container.querySelector(".rsearch__n b")?.textContent).toBe("0");
    expect(container.querySelector(".rrec .play__status")?.textContent).toBe(t("explore.status.checked"));
    expect(document.body.textContent).not.toMatch(/deleted|removed|dropped/i);
  });
});
