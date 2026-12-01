import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { kst } from "../mcp/official-records";
import { type Manifest, type ManifestEntry, SOURCES, type SourceSpec, sha256 } from "./sources";

// (person) Fetch the official documents for the alignment into data/sources/ and write
// manifest.json with URL, KST date and SHA-256 (spec sequence-alignment, task 2.1).
// Needs LAW_GO_KR_OC for the law.go.kr text. The key never reaches a file.
// Usage: npm run align:fetch [-- --out <dir>]

const UA = "Mozilla/5.0 (bill-x-ray align:fetch)";

async function text(url: string, init: RequestInit = {}): Promise<{ body: string; res: Response }> {
  const res = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  return { body: await res.text(), res };
}

/** The 의안정보시스템 viewer: open the preview page, ask for the document id, read each page's text. */
async function likmsViewer(spec: SourceSpec): Promise<string> {
  const page = await text(spec.url);
  const cookies = page.res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const csrf = /name="_csrf" value="([^"]+)"/.exec(page.body)?.[1];
  if (!csrf) throw new Error("likms: no CSRF token on the preview page");
  const q = new URL(spec.url).searchParams;
  const form = new URLSearchParams({ _csrf: csrf, section: q.get("section") ?? "bill", bookId: q.get("bookId") ?? "", filetype: q.get("filetype") ?? "p", atchFileId: "", fileSn: "" });
  const conv = await text("https://likms.assembly.go.kr/bill/bi/common/preview/previewConverter.do", {
    method: "POST",
    body: form,
    headers: { Cookie: cookies, "X-CSRF-TOKEN": csrf, "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/x-www-form-urlencoded" },
  });
  const id = (JSON.parse(conv.body) as { secureId?: string }).secureId;
  if (!id) throw new Error("likms: the converter returned no document id");
  const pages: unknown[] = [];
  for (let p = 0; p < 300; p++) {
    const res = await fetch(`https://likms.assembly.go.kr/billpdf/v4/documents/${id}/texts/${p}`, { headers: { "User-Agent": UA, Cookie: cookies } });
    if (!res.ok) break;
    const body = await res.text();
    let lines: unknown;
    try { lines = JSON.parse(body); } catch { break; }
    if (!Array.isArray(lines)) break;
    pages.push(lines);
  }
  if (pages.length === 0) throw new Error("likms: no page text");
  return JSON.stringify(pages);
}

async function lawGoKr(spec: SourceSpec): Promise<string> {
  const oc = process.env.LAW_GO_KR_OC;
  if (!oc) throw new Error("LAW_GO_KR_OC is not set");
  const mst = new URL(spec.url).searchParams.get("lsiSeq");
  const { body } = await text(`https://www.law.go.kr/DRF/lawService.do?OC=${encodeURIComponent(oc)}&target=law&MST=${mst}&type=XML`);
  if (body.includes(oc)) throw new Error("law.go.kr: the response holds the key; not saved");
  return body;
}

async function fetchOne(spec: SourceSpec): Promise<string> {
  if (spec.format === "likms-viewer-text") return likmsViewer(spec);
  if (spec.format === "law-go-kr-xml") return lawGoKr(spec);
  return (await text(spec.url)).body;
}

async function main() {
  const i = process.argv.indexOf("--out");
  const dir = i > 0 ? process.argv[i + 1] : "data/sources";
  mkdirSync(dir, { recursive: true });
  const entries: ManifestEntry[] = [];
  for (const spec of SOURCES) {
    const raw = await fetchOne(spec);
    writeFileSync(join(dir, spec.raw), raw);
    const { id, documentId, versionId, format, url } = spec;
    entries.push({ id, documentId, versionId, format, raw: spec.raw, url, fetchedAt: kst(new Date()).slice(0, 10), sha256: sha256(Buffer.from(raw, "utf8")) });
    console.log(`${spec.raw}: ${raw.length} characters`);
  }
  const manifest: Manifest = {
    note: "Official texts for the clause alignment, fetched by a person with npm run align:fetch. Do not edit the raw files; a changed byte fails the SHA-256 check.",
    sources: entries,
  };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}

main().catch((e: Error) => { console.error(`align:fetch: ${e.message}`); process.exit(1); });
