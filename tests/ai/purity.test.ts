import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// D-025: src/ai/ is pure like src/contract/ (no Node, no DOM, no network, no model client),
// and src/contract/ and src/compare/ never depend on it, so an AI candidate cannot reach the gate.

const root = join(import.meta.dirname, "..", "..");
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

const specifiers = (path: string) =>
  [...stripComments(readFileSync(path, "utf8")).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)].map(
    (m) => m[1]!,
  );

describe("src/ai boundaries", () => {
  it("src/ai imports nothing outside itself", () => {
    const dir = join(root, "src", "ai");
    expect(files(dir).length).toBeGreaterThan(0);
    for (const f of files(dir)) {
      for (const spec of specifiers(f)) expect(spec.startsWith("./"), `${f} imports ${spec}`).toBe(true);
    }
  });

  it("src/ai uses no network, DOM or storage globals", () => {
    for (const f of files(join(root, "src", "ai"))) {
      const code = stripComments(readFileSync(f, "utf8"));
      expect(code, f).not.toMatch(/\b(?:fetch|XMLHttpRequest|WebSocket|document|window|localStorage|process)\b/);
    }
  });

  it("src/contract and src/compare never import src/ai", () => {
    for (const dir of ["contract", "compare"]) {
      for (const f of files(join(root, "src", dir))) {
        for (const spec of specifiers(f)) expect(spec, `${f} imports ${spec}`).not.toMatch(/(^|\/)ai(\/|$)/);
      }
    }
  });
});
