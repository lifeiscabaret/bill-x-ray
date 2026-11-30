import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// First scene (D-013, docs/HANDOFF.md known issue): at scanner position 0 a column's clause nodes
// sit on that column's version node. The layout keeps that (tests/ui/layout.test.ts); the drawing
// order decides who is readable. jsdom does not apply stylesheets, so the rules are read from the
// file, as tests/ui/motion.test.ts does.

const css = readFileSync(join(import.meta.dirname, "..", "..", "src", "ui", "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The z-index declared for a selector, or null when the selector sets none. */
function zIndexOf(selector: string): number | null {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = m[1]!.split(",").map((s) => s.trim());
    if (!selectors.includes(selector)) continue;
    const z = /z-index:\s*(-?\d+)/.exec(m[2]!);
    if (z) return Number(z[1]);
  }
  return null;
}

describe("first scene drawing order", () => {
  it("draws version nodes above clause nodes, so a version's name and dates stay readable at position 0", () => {
    const version = zIndexOf(".node--version");
    expect(version).not.toBeNull();
    expect(zIndexOf(".node--clause") ?? 0).toBeLessThan(version!);
  });

  it("brings a focused clause node above version nodes and path labels, so keyboard focus stays visible", () => {
    const focused = zIndexOf(".node--clause:focus-visible");
    expect(focused).not.toBeNull();
    expect(focused!).toBeGreaterThan(zIndexOf(".node--version")!);
    expect(focused!).toBeGreaterThan(zIndexOf(".label")!);
    expect(zIndexOf(".node--clause:focus")).toBe(focused);
  });

  it("keeps labels above version nodes, as before", () => {
    expect(zIndexOf(".label")!).toBeGreaterThan(zIndexOf(".node--version")!);
  });
});
