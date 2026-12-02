// MCP server for fetching official legislative records during development (D-025).
// Node only, stdio transport; never part of the deployed app and never imported by src/.
//
// Start: npx tsx scripts/mcp/official-records.ts   (Kiro starts it from .kiro/settings/mcp.json)
//
// Keys come from environment variables of the process that starts the server; none is in this
// repository, and every URL in a result has its key replaced by "***".
//   ASSEMBLY_OPEN_API_KEY    열린국회정보 Open API key (assembly_bill)
//   ASSEMBLY_BILL_SERVICE    optional service code for the bill list (default below; check it on
//                            open.assembly.go.kr before relying on it)
//   LAW_GO_KR_OC             국가법령정보 공동활용 OpenAPI user id (law_search, law_text)
//   BIGKINDS_ACCESS_KEY      BigKinds API access key (bigkinds_search)
//   BIGKINDS_API_URL         optional BigKinds endpoint (default below)
// govinfo_document needs no key: it reads the public GovInfo content page.
//
// Every result carries the source URL, the fetch time in KST and the SHA-256 of the response body,
// so a person can open the same page and compare. A result is research material, never a
// recheck record (D-001, D-002, D-006). BigKinds results carry metadata only, never article text
// (D-016).
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

export const SERVER_NAME = "bill-xray-official-records";
export const SERVER_VERSION = "0.1.0";
// TVBPMBILL11 (의안정보 통합) lists member bills and committee alternatives alike. The first
// default, nzmimeepazxkubdpn, lists member bills only: called live on 2026-12-01 it found
// 2205453 but answered "해당하는 데이터가 없습니다" for the committee alternative 2215103.
export const DEFAULT_ASSEMBLY_BILL_SERVICE = "TVBPMBILL11";
export const DEFAULT_BIGKINDS_API_URL = "https://tools.kinds.or.kr/search/news";
export const DEFAULT_MAX_CHARS = 20_000;
const SECRET_PARAMS = ["KEY", "OC", "api_key", "access_key"];

export type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export interface Deps {
  fetch: FetchLike;
  env: Record<string, string | undefined>;
  now?: () => Date;
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
}

export const TOOLS: readonly ToolDef[] = [
  {
    name: "govinfo_document",
    description:
      "Fetch a U.S. bill version or public law from the public GovInfo content page (no key). packageId like BILLS-116hr748ih, BILLS-116hr748enr or PLAW-116publ94. Optional `find` returns only the passages around each match.",
    inputSchema: {
      type: "object",
      properties: {
        packageId: { type: "string", pattern: "^(BILLS|PLAW)-[0-9A-Za-z]+$" },
        find: { type: "string", minLength: 2 },
        maxChars: { type: "integer", minimum: 500, maximum: 200000 },
      },
      required: ["packageId"],
      additionalProperties: false,
    },
  },
  {
    name: "law_search",
    description: "Search Korean statutes by name on the National Law Information Center OpenAPI (needs LAW_GO_KR_OC). Returns the raw JSON list.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", minLength: 1 }, maxChars: { type: "integer", minimum: 500, maximum: 200000 } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "law_text",
    description:
      "Fetch the text of one Korean statute version by its MST (법령일련번호) from the National Law Information Center OpenAPI (needs LAW_GO_KR_OC). Optional `find` returns only the passages around each match.",
    inputSchema: {
      type: "object",
      properties: {
        mst: { type: "string", pattern: "^[0-9]{1,10}$" },
        find: { type: "string", minLength: 1 },
        maxChars: { type: "integer", minimum: 500, maximum: 200000 },
      },
      required: ["mst"],
      additionalProperties: false,
    },
  },
  {
    name: "assembly_bill",
    description:
      "Look up a Korean National Assembly bill by its 7-digit bill number on the 열린국회정보 Open API (needs ASSEMBLY_OPEN_API_KEY): member bills and committee alternatives, with proposal and decision dates and the detail page link. Returns the raw JSON rows.",
    inputSchema: {
      type: "object",
      properties: {
        billNo: { type: "string", pattern: "^[0-9]{7}$" },
        age: { type: "integer", minimum: 1, maximum: 30 },
      },
      required: ["billNo"],
      additionalProperties: false,
    },
  },
  {
    name: "bigkinds_search",
    description:
      "Search BigKinds news metadata (needs BIGKINDS_ACCESS_KEY). Returns title, outlet, date and link only, never article text (D-016).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1 },
        from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        until: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        size: { type: "integer", minimum: 1, maximum: 100 },
      },
      required: ["query", "from", "until"],
      additionalProperties: false,
    },
  },
];

export interface ToolResult {
  [key: string]: unknown; // the SDK's CallTool result type is open
  isError: boolean;
  content: Array<{ type: "text"; text: string }>;
}

const ok = (payload: unknown): ToolResult => ({ isError: false, content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] });
const fail = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

export function kst(now: Date): string {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(now);
  return `${p.replace(" ", "T")}+09:00`;
}

/** Replace the value of every key-carrying query parameter with "***". */
export function redactUrl(url: string): string {
  const u = new URL(url);
  for (const p of SECRET_PARAMS) if (u.searchParams.has(p)) u.searchParams.set(p, "***");
  return u.toString().replace(/%2A%2A%2A/g, "***");
}

/** Remove one secret value wherever it appears, as a last guard on every output. */
function scrub(text: string, env: Record<string, string | undefined>): string {
  let out = text;
  for (const name of ["ASSEMBLY_OPEN_API_KEY", "LAW_GO_KR_OC", "BIGKINDS_ACCESS_KEY"]) {
    const v = env[name];
    if (v && v.length >= 4) out = out.split(v).join("***");
  }
  return out;
}

/** HTML to plain text, keeping line breaks; good enough to read clause text, not a parser. */
export function htmlToText(html: string): string {
  return html
    // law.go.kr XML puts article text in CDATA; unwrap it and escape its own < > & so the tag
    // strip below keeps marks such as "<개정 2026. 3. 17.>" and the decode step restores them.
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_m, inner: string) =>
      inner.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
    )
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>|<\/(?:p|div|h\d|li|tr|pre)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, "\u00a0")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The passages around each match of `find` (300 characters on each side), or the head of the text. */
export function passages(text: string, find: string | undefined, maxChars: number): { matches: number | null; text: string } {
  if (!find) return { matches: null, text: text.slice(0, maxChars) };
  const parts: string[] = [];
  let at = text.indexOf(find);
  let count = 0;
  while (at >= 0) {
    count++;
    parts.push(`[match ${count} at ${at}] ${text.slice(Math.max(0, at - 300), at + find.length + 300)}`);
    at = text.indexOf(find, at + find.length);
  }
  return { matches: count, text: parts.join("\n---\n").slice(0, maxChars) };
}

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

async function get(deps: Deps, url: string, init?: Parameters<FetchLike>[1]) {
  const res = await deps.fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  const body = await res.text();
  // bytes are the UTF-8 bytes the hash is taken over, not the string length (a Korean page has
  // about two bytes per character more; found in Kiro IDE on 2026-12-01).
  return { status: res.status, contentType: res.headers.get("content-type"), body, sha256: sha256(body), bytes: Buffer.byteLength(body, "utf8") };
}

function envelope(deps: Deps, tool: string, sourceUrl: string, r: { status: number; contentType: string | null; sha256: string; bytes: number }, data: unknown) {
  return {
    tool,
    sourceUrl: redactUrl(sourceUrl),
    fetchedAt: kst((deps.now ?? (() => new Date()))()),
    httpStatus: r.status,
    contentType: r.contentType,
    bodySha256: r.sha256,
    bodyBytes: r.bytes,
    note: "Research material from an official source. Not a recheck record: a person must open the page and record it (D-001, D-002, D-006).",
    data,
  };
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const int = (v: unknown): number | undefined => (typeof v === "number" && Number.isInteger(v) ? v : undefined);

export async function callTool(name: string, args: Record<string, unknown>, deps: Deps): Promise<ToolResult> {
  try {
    const result = await dispatch(name, args, deps);
    return { ...result, content: result.content.map((c) => ({ ...c, text: scrub(c.text, deps.env) })) };
  } catch (e) {
    return fail(scrub(`${name} failed: ${e instanceof Error ? `${e.name}: ${e.message}` : "unknown error"}`, deps.env));
  }
}

async function dispatch(name: string, args: Record<string, unknown>, deps: Deps): Promise<ToolResult> {
  const maxChars = int(args.maxChars) ?? DEFAULT_MAX_CHARS;
  switch (name) {
    case "govinfo_document": {
      const id = str(args.packageId);
      if (!id || !/^(BILLS|PLAW)-[0-9A-Za-z]+$/.test(id)) return fail("packageId must look like BILLS-116hr748enr or PLAW-116publ94");
      const url = `https://www.govinfo.gov/content/pkg/${id}/html/${id}.htm`;
      const r = await get(deps, url);
      if (r.status !== 200) return fail(`GovInfo answered HTTP ${r.status} for ${url}`);
      return ok(envelope(deps, name, url, r, passages(htmlToText(r.body), str(args.find), maxChars)));
    }
    case "law_search":
    case "law_text": {
      const oc = deps.env.LAW_GO_KR_OC;
      if (!oc) return fail("LAW_GO_KR_OC is not set in the environment of the MCP server");
      let url: string;
      if (name === "law_search") {
        const q = str(args.query);
        if (!q) return fail("query is required");
        url = `https://www.law.go.kr/DRF/lawSearch.do?OC=${encodeURIComponent(oc)}&target=law&type=JSON&query=${encodeURIComponent(q)}`;
      } else {
        const mst = str(args.mst);
        if (!mst || !/^[0-9]{1,10}$/.test(mst)) return fail("mst must be digits");
        url = `https://www.law.go.kr/DRF/lawService.do?OC=${encodeURIComponent(oc)}&target=law&type=XML&MST=${mst}`;
      }
      const r = await get(deps, url);
      if (r.status !== 200) return fail(`law.go.kr answered HTTP ${r.status}`);
      const text = name === "law_text" ? htmlToText(r.body) : r.body;
      const data = name === "law_text" ? passages(text, str(args.find), maxChars) : { text: text.slice(0, maxChars) };
      const publicUrl = name === "law_text" ? `https://www.law.go.kr/lsInfoP.do?lsiSeq=${str(args.mst)}` : null;
      return ok({ ...envelope(deps, name, url, r, data), publicUrl });
    }
    case "assembly_bill": {
      const key = deps.env.ASSEMBLY_OPEN_API_KEY;
      if (!key) return fail("ASSEMBLY_OPEN_API_KEY is not set in the environment of the MCP server");
      const billNo = str(args.billNo);
      if (!billNo || !/^[0-9]{7}$/.test(billNo)) return fail("billNo must be 7 digits");
      const service = deps.env.ASSEMBLY_BILL_SERVICE || DEFAULT_ASSEMBLY_BILL_SERVICE;
      const age = int(args.age) ?? 22;
      const url = `https://open.assembly.go.kr/portal/openapi/${service}?KEY=${encodeURIComponent(key)}&Type=json&pIndex=1&pSize=5&AGE=${age}&BILL_NO=${billNo}`;
      const r = await get(deps, url);
      if (r.status !== 200) return fail(`open.assembly.go.kr answered HTTP ${r.status}`);
      let data: unknown;
      try {
        data = JSON.parse(r.body);
      } catch {
        data = { text: r.body.slice(0, maxChars) };
      }
      return ok(envelope(deps, name, url, r, data));
    }
    case "bigkinds_search": {
      const key = deps.env.BIGKINDS_ACCESS_KEY;
      if (!key) return fail("BIGKINDS_ACCESS_KEY is not set in the environment of the MCP server");
      const query = str(args.query);
      const from = str(args.from);
      const until = str(args.until);
      if (!query || !from || !until) return fail("query, from and until are required");
      const url = deps.env.BIGKINDS_API_URL || DEFAULT_BIGKINDS_API_URL;
      const body = JSON.stringify({
        access_key: key,
        argument: {
          query,
          published_at: { from, until },
          sort: { date: "desc" },
          return_size: int(args.size) ?? 20,
          fields: ["title", "provider", "published_at", "provider_link_page", "news_id"],
        },
      });
      const r = await get(deps, url, { method: "POST", headers: { "content-type": "application/json" }, body });
      if (r.status !== 200) return fail(`BigKinds answered HTTP ${r.status}`);
      let parsed: unknown;
      try {
        parsed = JSON.parse(r.body);
      } catch {
        return fail("BigKinds did not return JSON");
      }
      const docs = ((parsed as { return_object?: { documents?: unknown[] } })?.return_object?.documents ?? []) as Array<Record<string, unknown>>;
      // metadata only: whatever else the API returns (content, hilight, byline text) is dropped (D-016)
      const items = docs.map((d) => ({
        newsId: str(d.news_id) ?? null,
        title: str(d.title) ?? null,
        provider: str(d.provider) ?? null,
        publishedAt: str(d.published_at) ?? null,
        link: str(d.provider_link_page) ?? null,
      }));
      return ok(envelope(deps, name, url, r, { count: items.length, items }));
    }
    default:
      return fail(`unknown tool: ${name}`);
  }
}

/** The MCP server with both handlers registered; the transport is chosen by the caller. */
export function createServer(deps: Deps): Server {
  const server = new Server({ name: SERVER_NAME, version: SERVER_VERSION }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS.map((t) => ({ ...t })) }));
  server.setRequestHandler(CallToolRequestSchema, async (req) =>
    callTool(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>, deps),
  );
  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const server = createServer({ fetch: fetch as unknown as FetchLike, env: process.env });
  server.connect(new StdioServerTransport()).catch((e: unknown) => {
    console.error(`${SERVER_NAME}: failed to start (${e instanceof Error ? e.name : "unknown error"})`);
    process.exit(1);
  });
}
