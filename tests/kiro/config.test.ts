import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The Kiro configuration in .kiro/ must point at things that exist: every hook command is an
// npm script of this package, every matcher compiles, the MCP server file is there and every
// steering and agent file names only files of this repository.

const scripts = (JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> }).scripts;
const hookFiles = readdirSync(".kiro/hooks").filter((f) => f.endsWith(".json"));

interface Hook {
  name: string;
  trigger: string;
  matcher: string;
  action: { type: string; command?: string };
  enabled: boolean;
}

describe(".kiro/hooks", () => {
  it("has the five hooks", () => {
    expect(hookFiles.sort()).toEqual(["alignment-check.json", "evidence-gate-check.json", "publish-guard.json", "research-data-check.json", "ui-wording-check.json"]);
  });

  it.each(hookFiles)("%s: v1, PostFileSave, a matcher that compiles, a command that is an npm script", (file) => {
    const doc = JSON.parse(readFileSync(join(".kiro/hooks", file), "utf8")) as { version: string; hooks: Hook[] };
    expect(doc.version).toBe("v1");
    for (const h of doc.hooks) {
      expect(h.name).toBe(file.replace(/\.json$/, ""));
      expect(h.trigger).toBe("PostFileSave");
      expect(() => new RegExp(h.matcher)).not.toThrow();
      expect(h.action.type).toBe("command");
      const m = /^npm run --silent ([\w:-]+)$/.exec(h.action.command ?? "");
      expect(m, `${file}: command "${h.action.command}"`).not.toBeNull();
      expect(Object.keys(scripts)).toContain(m![1]);
    }
  });

  it("alignment-check watches the engine, its scripts and the expected results, nothing else", () => {
    const h = (JSON.parse(readFileSync(".kiro/hooks/alignment-check.json", "utf8")) as { hooks: Hook[] }).hooks[0];
    const re = new RegExp(h.matcher);
    for (const p of ["src/compare/align.ts", "src/compare/align.worker.ts", "src/compare/units.ts", "scripts/align/units.ts", "data/alignment/expected.json", "scripts\\align\\run.ts"]) expect(re.test(p), p).toBe(true);
    for (const p of ["src/compare/diff.ts", "data/alignment/us-116-hr748.json", "scripts/align/notes.md"]) expect(re.test(p), p).toBe(false);
  });
});

describe(".kiro/settings/mcp.json", () => {
  it("starts a server file that exists and takes keys only from the environment", () => {
    const cfg = JSON.parse(readFileSync(".kiro/settings/mcp.json", "utf8")) as { mcpServers: Record<string, { args: string[]; env: Record<string, string> }> };
    for (const s of Object.values(cfg.mcpServers)) {
      expect(s.args.filter((a) => a.endsWith(".ts")).every((a) => existsSync(a))).toBe(true);
      for (const v of Object.values(s.env)) expect(v).toMatch(/^\$\{[A-Z0-9_]+\}$/);
    }
  });
});

describe(".kiro/steering and .kiro/agents", () => {
  const files = [
    ...readdirSync(".kiro/steering").map((f) => join(".kiro/steering", f)),
    ...readdirSync(".kiro/agents").map((f) => join(".kiro/agents", f)),
  ];

  it.each(files)("%s: every file:// resource exists", (file) => {
    const refs = [...readFileSync(file, "utf8").matchAll(/file:\/\/([^\s"')]+)/g)].map((m) => m[1]);
    for (const r of refs) expect(existsSync(r), `${file} -> ${r}`).toBe(true);
  });

  it("the alignment steering applies to the alignment files", () => {
    const head = readFileSync(".kiro/steering/alignment.md", "utf8").split("---")[1];
    expect(head).toContain("inclusion: fileMatch");
    expect(head).toContain("src/compare/**");
  });
});
