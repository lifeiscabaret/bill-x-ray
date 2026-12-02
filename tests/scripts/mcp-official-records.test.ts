import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import {
  TOOLS,
  callTool,
  createServer,
  htmlToText,
  passages,
  redactUrl,
  type Deps,
  type FetchLike,
} from "../../scripts/mcp/official-records";

// No network: every request goes to a fake fetch. Synthetic bodies only.
const NOW = () => new Date("2026-11-27T13:00:00Z");
const SECRET = { ASSEMBLY_OPEN_API_KEY: "ASSEMBLYKEY123", LAW_GO_KR_OC: "lawuserid", BIGKINDS_ACCESS_KEY: "BIGKINDSKEY123" };

function fakeFetch(respond: (url: string, init?: Parameters<FetchLike>[1]) => { status?: number; body: string; type?: string }) {
  const calls: Array<{ url: string; init?: Parameters<FetchLike>[1] }> = [];
  const f: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const r = respond(url, init);
    return { status: r.status ?? 200, headers: { get: () => r.type ?? "text/html" }, text: async () => r.body };
  };
  return { f, calls };
}
const deps = (f: FetchLike, env: Deps["env"] = SECRET): Deps => ({ fetch: f, env, now: NOW });
const payload = (r: { content: Array<{ text: string }> }) => JSON.parse(r.content[0]!.text);

describe("tool list", () => {
  it("offers the five tools with closed input schemas", () => {
    expect(TOOLS.map((t) => t.name)).toEqual(["govinfo_document", "law_search", "law_text", "assembly_bill", "bigkinds_search"]);
    for (const t of TOOLS) expect(t.inputSchema.additionalProperties).toBe(false);
  });
});

describe("govinfo_document", () => {
  const html = "<html><body><pre>SEC. 2. REPEAL OF TAX.\n(a) In General.--Chapter 43 is amended by striking section 4980I.</pre></body></html>";

  it("reads the public content page, returns plain text, the KST time and the body hash", async () => {
    const { f, calls } = fakeFetch(() => ({ body: html }));
    const r = await callTool("govinfo_document", { packageId: "BILLS-116hr748ih" }, deps(f));
    expect(r.isError).toBe(false);
    expect(calls[0]!.url).toBe("https://www.govinfo.gov/content/pkg/BILLS-116hr748ih/html/BILLS-116hr748ih.htm");
    const p = payload(r);
    expect(p.fetchedAt).toBe("2026-11-27T22:00:00+09:00");
    expect(p.bodySha256).toMatch(/^[0-9a-f]{64}$/);
    expect(p.data.text).toContain("striking section 4980I");
    expect(p.data.text).not.toContain("<pre>");
    expect(p.note).toContain("Not a recheck record");
  });

  it("returns only the passages around a match when asked", async () => {
    const { f } = fakeFetch(() => ({ body: html }));
    const p = payload(await callTool("govinfo_document", { packageId: "BILLS-116hr748ih", find: "4980I" }, deps(f)));
    expect(p.data.matches).toBe(1);
    expect(p.data.text.startsWith("[match 1 at")).toBe(true);
  });

  it("counts the body in UTF-8 bytes, the bytes its hash is taken over", async () => {
    const body = "<pre>제18조 전력망</pre>";
    const { f } = fakeFetch(() => ({ body }));
    const p = payload(await callTool("govinfo_document", { packageId: "BILLS-116hr748ih" }, deps(f)));
    expect(p.bodyBytes).toBe(new TextEncoder().encode(body).length);
    expect(p.bodyBytes).toBeGreaterThan(body.length);
  });

  it("refuses a malformed package id without a request", async () => {
    const { f, calls } = fakeFetch(() => ({ body: "" }));
    expect((await callTool("govinfo_document", { packageId: "../etc" }, deps(f))).isError).toBe(true);
    expect(calls).toEqual([]);
  });

  it("reports a non-200 answer as an error", async () => {
    const { f } = fakeFetch(() => ({ status: 404, body: "no" }));
    expect((await callTool("govinfo_document", { packageId: "PLAW-116publ94" }, deps(f))).isError).toBe(true);
  });
});

describe("keys never leave the server", () => {
  it("law_text redacts the OC id in the URL and gives the public page", async () => {
    const { f, calls } = fakeFetch(() => ({ body: "<법령><조문>제18조(전력·용수 지원)</조문></법령>", type: "text/xml" }));
    const r = await callTool("law_text", { mst: "123456", find: "제18조" }, deps(f));
    expect(calls[0]!.url).toContain("OC=lawuserid");
    const text = r.content[0]!.text;
    expect(text).not.toContain("lawuserid");
    const p = JSON.parse(text);
    expect(p.sourceUrl).toContain("OC=***");
    expect(p.publicUrl).toBe("https://www.law.go.kr/lsInfoP.do?lsiSeq=123456");
    expect(p.data.matches).toBe(1);
  });

  it("assembly_bill redacts KEY and keeps the JSON rows", async () => {
    const { f, calls } = fakeFetch(() => ({ body: JSON.stringify({ rows: [{ BILL_NO: "2205453" }] }), type: "application/json" }));
    const r = await callTool("assembly_bill", { billNo: "2205453" }, deps(f));
    expect(calls[0]!.url).toContain("/portal/openapi/TVBPMBILL11?KEY=ASSEMBLYKEY123");
    expect(calls[0]!.url).toContain("AGE=22&BILL_NO=2205453");
    expect(r.content[0]!.text).not.toContain("ASSEMBLYKEY123");
    expect(payload(r).data.rows[0].BILL_NO).toBe("2205453");
  });

  it("an error message never carries a key either", async () => {
    const f: FetchLike = async () => {
      throw new Error("connect failed for KEY=ASSEMBLYKEY123");
    };
    const r = await callTool("assembly_bill", { billNo: "2205453" }, deps(f));
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).not.toContain("ASSEMBLYKEY123");
  });

  it("each keyed tool says which variable is missing", async () => {
    const { f, calls } = fakeFetch(() => ({ body: "" }));
    const none = deps(f, {});
    expect((await callTool("law_search", { query: "예금자보호법" }, none)).content[0]!.text).toContain("LAW_GO_KR_OC");
    expect((await callTool("assembly_bill", { billNo: "2205453" }, none)).content[0]!.text).toContain("ASSEMBLY_OPEN_API_KEY");
    expect((await callTool("bigkinds_search", { query: "x", from: "2024-01-01", until: "2024-12-31" }, none)).content[0]!.text).toContain(
      "BIGKINDS_ACCESS_KEY",
    );
    expect(calls).toEqual([]);
  });
});

describe("bigkinds_search", () => {
  it("posts the key in the body and returns metadata only, never article text", async () => {
    const docs = [{ news_id: "n1", title: "Synthetic title", provider: "Synthetic Daily", published_at: "2024-11-28", provider_link_page: "https://example.org/n1", content: "FULL ARTICLE TEXT", hilight: "SNIPPET TEXT" }];
    const { f, calls } = fakeFetch(() => ({ body: JSON.stringify({ result: 0, return_object: { documents: docs } }), type: "application/json" }));
    const r = await callTool("bigkinds_search", { query: "반도체특별법", from: "2024-11-01", until: "2024-12-31" }, deps(f));
    expect(calls[0]!.init!.method).toBe("POST");
    expect(JSON.parse(calls[0]!.init!.body!).access_key).toBe("BIGKINDSKEY123");
    const text = r.content[0]!.text;
    expect(text).not.toContain("FULL ARTICLE TEXT");
    expect(text).not.toContain("SNIPPET TEXT");
    expect(text).not.toContain("BIGKINDSKEY123");
    expect(JSON.parse(text).data.items).toEqual([
      { newsId: "n1", title: "Synthetic title", provider: "Synthetic Daily", publishedAt: "2024-11-28", link: "https://example.org/n1" },
    ]);
  });
});

describe("helpers", () => {
  it("redactUrl hides every key parameter", () => {
    expect(redactUrl("https://x.example/a?KEY=k&OC=o&api_key=a&access_key=b&q=1")).toBe("https://x.example/a?KEY=***&OC=***&api_key=***&access_key=***&q=1");
  });
  it("htmlToText keeps line breaks and entities", () => {
    expect(htmlToText("<p>A&amp;B</p><p>C&nbsp;D</p>")).toBe("A&B\nC\u00a0D");
  });
  it("htmlToText keeps CDATA text, including angle-bracket marks inside it", () => {
    const xml = "<조문단위><조문내용><![CDATA[제9조(가) 본문 <개정 2026. 1. 2.> A&B]]></조문내용></조문단위>";
    expect(htmlToText(xml)).toBe("제9조(가) 본문 <개정 2026. 1. 2.> A&B");
  });
  it("passages counts every match", () => {
    expect(passages("ab ab ab", "ab", 1000).matches).toBe(3);
    expect(passages("abc", undefined, 2)).toEqual({ matches: null, text: "ab" });
  });
});

describe("MCP wiring", () => {
  it("answers tools/list and tools/call over a real MCP client connection", async () => {
    const { f } = fakeFetch(() => ({ body: "<pre>SEC. 1. SHORT TITLE.</pre>" }));
    const server = createServer(deps(f));
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const list = await client.listTools();
    expect(list.tools.map((t) => t.name)).toContain("govinfo_document");
    const res = (await client.callTool({ name: "govinfo_document", arguments: { packageId: "BILLS-116hr748enr" } })) as { content: Array<{ text: string }>; isError?: boolean };
    expect(res.isError).toBe(false);
    expect(JSON.parse(res.content[0]!.text).data.text).toContain("SHORT TITLE");
    await client.close();
  });
});
