import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../../src/i18n/t";
import { Explorer } from "../../src/ui/explore/Explorer";
import { relationOf } from "../../src/ui/explore/NewsView";
import { verdictOf, type AlignClause } from "../../src/ui/explore/data";

// The explorer reads the real bundled cases, data/alignment/ and data/news/ (no network).

afterEach(() => {
  cleanup();
  setLanguage("en");
});

const REF = "2026-12-01";

describe("Explorer", () => {
  it("opens on the questions and answers the first one from the engine and the checked path", () => {
    render(<Explorer referenceDate={REF} />);
    const answer = screen.getByRole("region", { name: t("explore.verdict.carried_changed") });
    expect(answer.textContent).toContain("제18조");
    expect(answer.textContent).toContain(t("explore.check.confirmed"));
    expect(answer.querySelectorAll("del").length).toBeGreaterThan(0);
    expect(answer.querySelectorAll("ins").length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/%|similar|score\b/i);
  });

  it("answers 제34조 as not found, with the checked absence and its search term", async () => {
    render(<Explorer referenceDate={REF} />);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(t("explore.q.kr34").slice(0, 20)) }));
    const answer = screen.getByRole("region", { name: t("explore.verdict.not_found") });
    expect(answer.textContent).toContain(t("explore.check.absence", { terms: "근로시간" }));
  });

  it("answers H.R. 748 with no root in the enrolled bill and the same words in a separate law", async () => {
    render(<Explorer referenceDate={REF} />);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(t("explore.q.us2").slice(0, 20)) }));
    expect(screen.getByRole("region", { name: t("explore.verdict.not_found") }).textContent).toContain("H.R. 748");
    const sep = screen.getByRole("region", { name: t("explore.verdict.separate_law") });
    expect(sep.textContent).toContain("Div. N SEC. 503");
    expect(sep.textContent).toContain(t("explore.check.confirmed"));
  });

  it("shows checked news claims first, and every other claim as a candidate", async () => {
    render(<Explorer referenceDate={REF} />);
    await userEvent.click(screen.getByRole("button", { name: t("explore.tab.news") }));
    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(2);
    for (const a of articles) {
      const items = within(a).getAllByRole("listitem");
      expect(items[0]!.textContent).toContain(t("explore.news.relation.same"));
      expect(items.some((li) => li.textContent?.includes(t("explore.news.candidate")))).toBe(true);
    }
  });

  it("maps all 41 original articles, with counts and the two checked rows", async () => {
    render(<Explorer referenceDate={REF} />);
    await userEvent.click(screen.getByRole("button", { name: t("explore.tab.map") }));
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(41);
    expect(screen.getByText(t("explore.map.stats", { found: 37, kept: 5, none: 4, checked: 2 }))).toBeTruthy();
    expect(rows.filter((r) => r.textContent?.includes(t("explore.map.checked")))).toHaveLength(2);
  });

  it("keeps the earlier scan screen and the form in the last tab", async () => {
    render(<Explorer referenceDate={REF} />);
    await userEvent.click(screen.getByRole("button", { name: t("explore.tab.cases") }));
    expect(screen.getByRole("button", { name: t("mode.own") })).toBeTruthy();
  });
});

describe("record-state rules", () => {
  const clause = (over: Partial<AlignClause>): AlignClause => ({
    from: { documentId: "A", versionId: "v", anchor: "제1조" }, searched: [], result: "root_found", to: null, segments: [["same", "x"]], texts: null, verifiedPathId: null, ...over,
  });
  it("names the verdict from the result and the checked path kind", () => {
    expect(verdictOf(clause({ result: "no_root" }), undefined)).toBe("not_found");
    expect(verdictOf(clause({}), "same_outcome_separate_law")).toBe("separate_law");
    expect(verdictOf(clause({ segments: [["changed", "a", "b"]] }), "carried")).toBe("carried_changed");
    expect(verdictOf(clause({}), "carried")).toBe("carried");
  });
  it("compares a report with the record only when both say something", () => {
    const c = (claimByModel: "included" | "not_included" | "unclear", finalResult: "root_found" | "no_root" | null) =>
      ({ quote: null, provision: "p", claimByModel, located: { anchor: "x", title: null, finalResult, finalAnchor: null, verifiedPathId: null } }) as const;
    expect(relationOf(c("not_included", "no_root"))).toBe("same");
    expect(relationOf(c("included", "no_root"))).toBe("different");
    expect(relationOf(c("unclear", "no_root"))).toBeNull();
    expect(relationOf(c("included", null))).toBeNull();
  });
});
