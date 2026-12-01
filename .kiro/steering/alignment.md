---
inclusion: fileMatch
fileMatchPattern: ["src/compare/**", "scripts/align/**", "data/alignment/**", "data/sources/**"]
---

# Alignment rules

Spec: `.kiro/specs/sequence-alignment/`. Decision: D-027.

- The engine proposes; it never confirms. A pair is shown as checked only when the case
  file holds a path between the same anchors whose evidence passed the two-role recheck,
  and the alignment file links to it by `verifiedPathId`.
- No score, percentage, rank number or similarity figure leaves the engine (D-012). Not in
  `data/alignment/`, not in the demo output, not on screen.
- `no_root` means "no root found in the units that were searched". Never write "removed",
  "deleted" or "dropped".
- Never choose a root by clause number or title.
- `data/sources/` holds official text only, each file with URL, KST fetch date and SHA-256
  in `manifest.json`. No news text (D-016). A person fetches and records it.
