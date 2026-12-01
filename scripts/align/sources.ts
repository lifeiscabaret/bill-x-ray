import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type SourceFormat, type SourceUnit, unitsOf } from "./units";

// The official documents the alignment reads (spec sequence-alignment, task 2). Each entry is
// fetched by a person with `npm run align:fetch` and pinned in data/sources/manifest.json.

export interface SourceSpec {
  id: string;
  documentId: string;
  versionId: string;
  format: SourceFormat;
  raw: string;
  /** The page a person opens to check the text. */
  url: string;
}

export const SOURCES: SourceSpec[] = [
  {
    id: "us-hr748-ih", documentId: "H.R. 748", versionId: "ih", format: "govinfo-html", raw: "BILLS-116hr748ih.htm",
    url: "https://www.govinfo.gov/content/pkg/BILLS-116hr748ih/html/BILLS-116hr748ih.htm",
  },
  {
    id: "us-hr748-enr", documentId: "H.R. 748", versionId: "enr", format: "govinfo-html", raw: "BILLS-116hr748enr.htm",
    url: "https://www.govinfo.gov/content/pkg/BILLS-116hr748enr/html/BILLS-116hr748enr.htm",
  },
  {
    id: "us-plaw-116-94", documentId: "P.L. 116-94", versionId: "enacted", format: "govinfo-html", raw: "PLAW-116publ94.htm",
    url: "https://www.govinfo.gov/content/pkg/PLAW-116publ94/html/PLAW-116publ94.htm",
  },
  {
    id: "kr-bill-2205453", documentId: "2205453", versionId: "original", format: "likms-viewer-text", raw: "kr-bill-2205453.viewer.json",
    url: "https://likms.assembly.go.kr/bill/bi/common/preview/pdfPreview.do?bookId=06E31630-9160-7D56-B607-81FBD3C80EA2&section=bill&filetype=p",
  },
  {
    id: "kr-law-21337", documentId: "법률 제21337호", versionId: "promulgated", format: "law-go-kr-xml", raw: "kr-law-21337.xml",
    url: "https://www.law.go.kr/lsInfoP.do?lsiSeq=283309",
  },
];

export interface ManifestEntry {
  id: string;
  documentId: string;
  versionId: string;
  format: SourceFormat;
  raw: string;
  url: string;
  fetchedAt: string; // KST date
  sha256: string;
}

export interface Manifest {
  note: string;
  sources: ManifestEntry[];
}

export const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

export interface LoadedSource {
  entry: ManifestEntry;
  units: SourceUnit[];
}

/** Read the manifest and every raw file; fail on a missing file or a changed hash. */
export function loadSources(dir: string): Map<string, LoadedSource> {
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
  const out = new Map<string, LoadedSource>();
  for (const entry of manifest.sources) {
    const raw = readFileSync(join(dir, entry.raw));
    const got = sha256(raw);
    if (got !== entry.sha256) throw new Error(`${entry.raw}: SHA-256 ${got} does not match the manifest ${entry.sha256}`);
    out.set(entry.id, { entry, units: unitsOf(entry.format, raw.toString("utf8")) });
  }
  return out;
}
