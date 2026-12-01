import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../../src/i18n/t";
import { mutationCounts } from "../../src/ui/explore/AlignTrack";
import { type AlignClause, ALIGNMENTS, genomeOf, mutationOf, verdictOf } from "../../src/ui/explore/data";
import { Explorer } from "../../src/ui/explore/Explorer";
import { relatedOf } from "../../src/ui/explore/GeneMap";
import { artName, docName } from "../../src/ui/explore/names";
import { relationOf } from "../../src/ui/explore/NewsPage";
import { hrefOf, parseRoute } from "../../src/ui/explore/router";

// The explorer reads the real bundled cases, data/alignment/ and data/news/ (no network).

afterEach(() => {
  cleanup();
  setLanguage("en");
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
      { page: "cases" },
    ] as const)
      expect(parseRoute(hrefOf(r))).toEqual(r);
  });

  it("still opens the earlier tab addresses, and anything unknown opens the dashboard", () => {
    expect(parseRoute("#news")).toEqual({ page: "news", article: null, claim: null });
    expect(parseRoute("#map")).toEqual({ page: "genome", anchor: null });
    expect(parseRoute("#cases")).toEqual({ page: "cases" });
    expect(parseRoute("#/nowhere")).toEqual({ page: "home" });
    expect(parseRoute("#/genome/%E0%A4%A")).toEqual({ page: "genome", anchor: null });
  });
});

describe("dashboard", () => {
  it("opens with the question, one link per feature, and counts from the bill-wide map", () => {
    at("");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(t("explore.headline"));
    const nav = screen.getByRole("navigation", { name: t("explore.navLabel") });
    expect(within(nav).getAllByRole("link")).toHaveLength(5);
    expect(within(nav).getByRole("link", { name: t("explore.nav.home") }).getAttribute("aria-current")).toBe("page");
    const kpis = screen.getByRole("region", { name: t("explore.home.kpiLabel") });
    const value = (k: string) => within(kpis).getByText(t(`explore.kpi.${k}`)).nextElementSibling?.textContent;
    expect([value("total"), value("found"), value("moved"), value("none"), value("added"), value("checked")]).toEqual(["41", "37", "32", "4", "7", "2"]);
    expect(document.body.textContent).not.toMatch(/%|similar|score\b/i);
  });

  it("names an article on the map when the pointer is on it", async () => {
    at("");
    const map = screen.getByRole("region", { name: t("explore.home.mapLabel") });
    const band = within(map).getByRole("button", { name: /^Original Art\. 15 / });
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
    expect(answer.textContent).toContain(t("explore.check.absence", { terms: "근로시간" }));
  });

  it("answers H.R. 748 with no root in the enrolled bill and the same words in a separate law", () => {
    at("#/trace/us2");
    expect(screen.getByRole("region", { name: t("explore.verdict.not_found") }).textContent).toContain("H.R. 748");
    const sep = screen.getByRole("region", { name: t("explore.verdict.separate_law") });
    expect(sep.textContent).toContain("Div. N SEC. 503");
    expect(sep.textContent).toContain(t("explore.check.confirmed"));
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
    at("#/news");
    const path = screen.getByRole("complementary", { name: t("explore.news.pathLabel") });
    expect(path.textContent).toContain(t("explore.news.relation.same"));
    expect(path.textContent).toContain("Art. 34");
    await userEvent.click(screen.getByRole("button", { name: /반도체클러스터 지정/ }));
    expect(path.textContent).toContain(t("explore.news.candidate"));
    expect(path.textContent).not.toContain(t("explore.news.relation.same"));
  });

  it("offers both editions of the report", () => {
    at("#/news");
    const tabs = screen.getByRole("navigation", { name: t("explore.news.articlesLabel") });
    expect(within(tabs).getAllByRole("link")).toHaveLength(2);
  });
});

describe("gene map", () => {
  it("lists all 41 original articles, two of them checked", () => {
    at("#/genome");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(41);
    expect(rows.filter((r) => r.textContent?.includes(t("explore.status.checked")))).toHaveLength(2);
  });

  it("opens the article in the address, and a click on the map picks another", async () => {
    at(`#/genome/${encodeURIComponent("제34조")}`);
    const side = screen.getByRole("complementary", { name: t("explore.genome.sideLabel") });
    expect(side.textContent).toContain(t("explore.gene.fate.none"));
    await userEvent.click(screen.getByRole("button", { name: /^Original Art\. 15 / }));
    expect(side.textContent).toContain("Art. 18");
    expect(decodeURIComponent(window.location.hash)).toBe("#/genome/제15조");
  });

  it("filters the map without changing what it says", async () => {
    at("#/genome");
    await userEvent.click(screen.getByRole("button", { name: new RegExp(t("explore.genome.filter.none")) }));
    expect(screen.getByRole("button", { name: new RegExp(t("explore.genome.filter.none")) }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("cases", () => {
  it("keeps the earlier scan screen and the form on their own route", () => {
    at("#/cases");
    expect(screen.getByRole("button", { name: t("mode.own") })).toBeTruthy();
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
