import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { guardCandidates, type ExtractInput } from "../../src/ai";
import { CandidateList } from "../../src/ui/CandidateList";
import { statementCandidates } from "../../src/ui/form/PromiseSection";

// Synthetic sentences only (structure.md).
const ko = "위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다.";
afterEach(cleanup);

describe("CandidateList", () => {
  it("shows step 1 and step 2 for each candidate, and the gate never confirms", () => {
    render(<CandidateList result={statementCandidates(ko)!} id="t1" />);
    const list = screen.getByTestId("candidate-list");
    const item = within(list).getAllByRole("listitem")[0]!;
    expect(item.textContent).toContain("Step 1 · Extractor");
    expect(item.textContent).toContain("Candidate from the rule-based extractor");
    expect(item.textContent).toContain("반도체특별법");
    expect(item.textContent).toContain("12월 안");
    expect(item.textContent).toContain("Step 2 · Evidence gate");
    expect(item.textContent).toContain("Evidence gate: Not verified. A candidate is not a link.");
    expect(list.textContent).not.toMatch(/confirmed/i);
  });

  it("does not repeat the statement itself (it may come from another outlet, D-016)", () => {
    render(<CandidateList result={statementCandidates(ko)!} id="t2" />);
    expect(screen.getByTestId("candidate-list").textContent).not.toContain("말했다");
  });

  it("shows a proposal the guard dropped as blocked, with its reason", () => {
    const input: ExtractInput = { inputId: "x", language: "ko", text: ko };
    const result = guardCandidates(
      input,
      [{ rawQuote: ko, fields: { billNumbers: ["의안 2205453"], lawNames: [], deadline: null, action: null } }],
      "ai",
      "fake-model",
    );
    render(<CandidateList result={result} id="t3" />);
    const list = screen.getByTestId("candidate-list");
    expect(list.textContent).toContain("Blocked before step 2");
    expect(list.textContent).toContain("Evidence gate: Blocked");
    expect(list.textContent).toContain("A value is not in the quote: 의안 2205453");
    expect(list.querySelector('[data-gate="blocked"]')).not.toBeNull();
  });

  it("labels an AI candidate with its model", () => {
    const input: ExtractInput = { inputId: "x", language: "ko", text: ko };
    const result = guardCandidates(
      input,
      [{ rawQuote: ko, fields: { billNumbers: [], lawNames: ["반도체특별법"], deadline: null, action: "처리" } }],
      "ai",
      "fake-model",
    );
    render(<CandidateList result={result} id="t4" />);
    expect(screen.getByTestId("candidate-list").textContent).toContain("Candidate from the AI extractor (fake-model)");
  });

  it("says when a text has no candidate", () => {
    render(<CandidateList result={statementCandidates("날씨가 맑았다.")!} id="t5" />);
    expect(screen.getByTestId("candidate-list").textContent).toContain("No candidate in this text");
  });

  it("tells the two steps apart by text and border shape, not colour", () => {
    const { container } = render(<CandidateList result={statementCandidates(ko)!} id="t6" />);
    expect(container.querySelector(".candidate__stage--extractor")).not.toBeNull();
    expect(container.querySelector('.candidate__stage--gate[data-gate="not_verified"]')).not.toBeNull();
  });
});

describe("statementCandidates", () => {
  it("returns nothing for an empty statement and works in English", () => {
    expect(statementCandidates("   ")).toBeNull();
    const en = statementCandidates("The sponsor said H.R. 748 would pass by the end of the year.")!;
    expect(en.accepted[0]!.fields.billNumbers).toEqual(["H.R. 748"]);
  });
});
