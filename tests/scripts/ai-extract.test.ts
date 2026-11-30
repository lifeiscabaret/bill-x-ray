import { describe, expect, it } from "vitest";
import {
  extractArticle,
  kstNow,
  parseModelReply,
  run,
  type ArticleInput,
  type ModelClient,
  type RecordedRun,
} from "../../scripts/ai/extract";

// Synthetic articles only; no news text (structure.md). No model is called.
const repoRoot = "/repo-under-test";
const own: ArticleInput = {
  inputId: "own-1",
  language: "ko",
  text: "위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다. 다른 이야기도 했다.",
  ownOutlet: true,
  publisher: "Synthetic Daily",
  title: "Synthetic title",
  url: "https://example.org/a/1",
  date: "2026-11-27",
};
const other: ArticleInput = { ...own, inputId: "other-1", ownOutlet: false, publisher: "Other Synthetic" };
const quote = "위원장은 반도체특별법을 12월 안에 처리하겠다고 말했다.";

const fake = (reply: string | Error): ModelClient => ({
  modelId: "fake-model",
  complete: async () => {
    if (reply instanceof Error) throw reply;
    return reply;
  },
});
const goodReply = JSON.stringify([
  { rawQuote: quote, billNumbers: [], lawNames: ["반도체특별법"], deadline: "12월 안", action: "처리" },
  { rawQuote: "위원장은 반도체특별법을 반드시 처리한다.", lawNames: ["반도체특별법"] }, // not in the text
]);

describe("parseModelReply", () => {
  it("reads an array wrapped in prose", () => {
    const r = parseModelReply(`Here you go:\n${goodReply}\nDone.`);
    expect(r.error).toBeNull();
    expect(r.proposals).toHaveLength(2);
  });

  it("rejects a non-array, invalid JSON and wrong value types without coercing", () => {
    expect(parseModelReply("{\"rawQuote\": \"x\"}").error).toBe("no_json_array");
    expect(parseModelReply("[ {rawQuote: x} ]").error).toBe("invalid_json");
    const typed = parseModelReply(JSON.stringify([{ rawQuote: 3 }, { rawQuote: "ok", lawNames: "not an array" }, { rawQuote: "fine" }]));
    expect(typed.error).toBe("invalid_items:2");
    expect(typed.proposals.map((p) => p.rawQuote)).toEqual(["fine"]);
  });
});

describe("extractArticle", () => {
  it("keeps a guarded own-outlet quote and drops the ungrounded one", async () => {
    const r = await extractArticle(own, fake(goodReply));
    expect(r.ai!.accepted.map((c) => c.rawQuote)).toEqual([quote]);
    expect(r.ai!.dropped.map((d) => d.reason)).toEqual(["quote_not_verbatim"]);
    expect(r.rule.accepted.map((c) => c.rawQuote)).toEqual([quote]);
    expect(r.inputSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("never records another outlet's quote or dropped text", async () => {
    const r = await extractArticle(other, fake(goodReply));
    expect(r.ai!.accepted[0]).toMatchObject({ rawQuote: null, quoteWithheld: "other_outlet" });
    expect(r.rule.accepted[0]).toMatchObject({ rawQuote: null, quoteWithheld: "other_outlet" });
    expect(r.ai!.dropped.every((d) => d.detail === null)).toBe(true);
    expect(JSON.stringify(r)).not.toContain("말했다");
  });

  it("withholds an own-outlet quote longer than 200 characters", async () => {
    const long = `위원장은 반도체특별법을 12월 안에 처리하겠다고 ${"아주 ".repeat(70)}말했다.`;
    const r = await extractArticle({ ...own, text: long }, null);
    expect(r.rule.accepted[0]).toMatchObject({ rawQuote: null, quoteWithheld: "over_200" });
  });

  it("records a failed model call as an error with no proposals", async () => {
    const r = await extractArticle(own, fake(new TypeError("boom")));
    expect(r.ai).toEqual({ accepted: [], dropped: [], error: "model_call_failed:TypeError" });
  });

  it("makes no model call on a dry run", async () => {
    expect((await extractArticle(own, null)).ai).toBeNull();
  });
});

describe("run", () => {
  const files: Record<string, string> = { "/private/in.json": JSON.stringify([own, other]) };
  const written: Record<string, string> = {};
  const deps = {
    repoRoot,
    readFile: (p: string) => files[p]!,
    writeFile: (p: string, t: string) => void (written[p] = t),
    makeClient: async () => fake(goodReply),
    now: new Date("2026-11-27T13:00:00Z"),
  };
  const secretEnv = { AWS_REGION: "us-east-1", BILLXRAY_BEDROCK_MODEL_ID: "fake-model", AWS_SECRET_ACCESS_KEY: "SYNTHETICSECRET123" };

  it("writes a recorded run with the model, the KST time and both extractors", async () => {
    const r = await run(["--in", "/private/in.json", "--out", "/private/out.json"], secretEnv, deps);
    expect(r.code).toBe(0);
    expect(r.out).toBe("extract: 2 article(s); model accepted 2, dropped 2, replies with errors 0; rules accepted 2");
    const rec = JSON.parse(written["/private/out.json"]!) as RecordedRun;
    expect(rec).toMatchObject({ runAt: "2026-11-27T22:00:00+09:00", promptVersion: "extract-v1", model: "fake-model", region: "us-east-1" });
    expect(rec.articles).toHaveLength(2);
  });

  it("never writes or prints an environment secret", async () => {
    const r = await run(["--in", "/private/in.json", "--out", "/private/out2.json"], secretEnv, deps);
    expect(r.out).not.toContain("SYNTHETICSECRET123");
    expect(written["/private/out2.json"]).not.toContain("SYNTHETICSECRET123");
  });

  it("refuses an input file inside the repository", async () => {
    const r = await run(["--in", `${repoRoot}/data/in.json`, "--out", "/private/o.json"], secretEnv, deps);
    expect(r).toEqual({ code: 2, out: "the --in file is inside the repository: refused" });
  });

  it("needs a model and a region unless it is a dry run", async () => {
    expect((await run(["--in", "/private/in.json", "--out", "/private/o.json"], {}, deps)).code).toBe(2);
    const dry = await run(["--in", "/private/in.json", "--out", "/private/o.json", "--dry-run"], {}, deps);
    expect(dry).toEqual({ code: 0, out: "extract: 2 article(s); dry run; rules accepted 2" });
  });

  it("rejects input that does not match the schema", async () => {
    files["/private/bad.json"] = JSON.stringify([{ inputId: "x" }]);
    expect((await run(["--in", "/private/bad.json", "--out", "/private/o.json", "--dry-run"], {}, deps)).code).toBe(2);
  });
});

describe("kstNow", () => {
  it("formats the time in Korea Standard Time", () => {
    expect(kstNow(new Date("2026-12-04T05:00:00Z"))).toBe("2026-12-04T14:00:00+09:00");
  });
});
