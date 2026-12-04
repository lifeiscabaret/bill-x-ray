import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handle } from "../../src/compare/align.worker";
import { setLanguage, t } from "../../src/i18n/t";
import { Explorer } from "../../src/ui/explore/Explorer";

// jsdom has no Worker: the client is replaced by the worker's own pure handler, so the screen
// runs the real engine on what was pasted, the way the worker would.
vi.mock("../../src/compare/alignClient", () => ({
  WORKER_TIMEOUT_MS: 5000,
  alignInWorker: async (source: string, units: { anchor: string; text: string }[]) => handle({ id: 1, source, units }).result,
}));

afterEach(() => {
  cleanup();
  setLanguage("en");
  window.history.replaceState(null, "", "/");
});

const open = () => {
  window.history.replaceState(null, "", "/#/try");
  return render(<Explorer referenceDate="2026-12-02" />);
};

const LAW = ["제1조(목적) 이 법은 산업의 발전을 목적으로 한다.", "제2조(정의) 이 법에서 쓰는 말의 뜻은 다음과 같다.", "제3조(지원) 정부는 전력망과 용수망의 설치에 필요한 사항을 계획에 반영하여야 한다."].join("\n");

describe("Try your own text", () => {
  it("finds the root of a pasted clause among the pasted articles, as an engine candidate only", async () => {
    open();
    const [clause, doc] = screen.getAllByRole("textbox");
    await userEvent.type(clause!, "제9조(기반) 정부는 전력망과 용수망의 설치에 필요한 사항을 계획에 반영하여야 한다.");
    await userEvent.click(doc!);
    await userEvent.paste(LAW);
    expect(screen.getByText(t("explore.try.shape.ko-article", { n: 3 }))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: t("explore.try.run") }));
    const result = await screen.findByRole("region", { name: t("explore.try.stamp.found") });
    expect(result.textContent).toContain(t("explore.try.found", { anchor: "Art. 3", title: "지원" }));
    expect(result.textContent).toContain(t("explore.status.candidate"));
    expect(result.textContent).not.toContain(t("explore.status.checked"));
  });

  it("copies the result as an engine candidate on pasted texts, never as a confirmed record", async () => {
    open();
    const [clause, doc] = screen.getAllByRole("textbox");
    await userEvent.type(clause!, "제9조(기반) 정부는 전력망과 용수망의 설치에 필요한 사항을 계획에 반영하여야 한다.");
    await userEvent.click(doc!);
    await userEvent.paste(LAW);
    await userEvent.click(screen.getByRole("button", { name: t("explore.try.run") }));
    await screen.findByRole("region", { name: t("explore.try.stamp.found") });
    // userEvent installs its own clipboard; this one is put in after it.
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: t("explore.cite.copy") }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain(t("explore.try.found", { anchor: "Art. 3", title: "지원" }));
    expect(text).toContain(t("explore.status.candidate"));
    expect(text).toContain(t("explore.cite.pasted"));
    expect(text).not.toContain(t("explore.status.checked"));
    await waitFor(() => expect(screen.getByRole("button", { name: t("explore.cite.copied") })).toBeTruthy());
  });

  it("says not found when nothing continues, and keeps the run button off until both boxes hold text", async () => {
    open();
    const run = screen.getByRole("button", { name: t("explore.try.run") });
    expect((run as HTMLButtonElement).disabled).toBe(true);
    const [clause, doc] = screen.getAllByRole("textbox");
    await userEvent.type(clause!, "근로시간에 관하여 별도의 기준을 적용할 수 있다.");
    await userEvent.click(doc!);
    await userEvent.paste(LAW);
    await userEvent.click(run);
    expect(await screen.findByRole("region", { name: t("explore.try.stamp.none") })).toBeTruthy();
  });

  it("fills both boxes from an example made of the official texts", async () => {
    open();
    await userEvent.click(screen.getAllByRole("button", { name: /Art\. 15/ })[0]!);
    await waitFor(() => expect(screen.getByText(t("explore.try.shape.ko-article", { n: 44 }))).toBeTruthy());
    await userEvent.click(screen.getByRole("button", { name: t("explore.try.run") }));
    const result = await screen.findByRole("region", { name: t("explore.try.stamp.found") });
    expect(result.textContent).toContain("Art. 18");
  });
});
