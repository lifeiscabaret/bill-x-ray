# How Kiro was used

*Updated 2026-12-04, before the submission (the first revision is of 2026-12-01). It
describes the repository at the commit that adds this revision. It rests on the files and history in this repository and, for the Kiro Crew
section, on the Kiro Crew work ledger, chat history and task reports kept outside it. Every
claim below names a path or a commit hash that can be checked with `git log -- <path>` or
`git show <hash>`.*

The Kiroween 2026 [official rules](https://kiroween.devpost.com/rules) ask for a write-up
of how Kiro was used and list the topics below. Each section answers one topic. A feature
that was not used says "not used". Nothing here is claimed for something that was not done.

## State of the project

- The application exists. It is a static Vite + React + TypeScript app: `src/contract/`
  (data contract), `src/compare/` (text comparison), `src/ui/` (screens) and `src/i18n/`
  (interface strings), with `scripts/` for the command-line checks and `tests/`. Since
  2026-12-01 `src/compare/align.ts` holds the clause alignment engine (D-027). The app is
  online at https://bx.sedaily.ai (D-026). Its sixteenth upload (D-047, pull request #48)
  went online on 2026-12-04; the live `index.html` hash was read back as the signed one
  (`53b0bceb…`). The fifteenth (D-046, pull request #45) had gone online at 11:07 KST.
- Tests: 1,288 tests in 53 test files, run on 2026-12-04 at `55b8499` (the
  first revision of this file counted 1,154 tests in 47 files on 2026-12-01). On role A's
  computer all 1,288 passed with two workers (`vitest run --maxWorkers=2`); with the default
  worker count one test of `tests/ui/form-flow.test.tsx` timed out at its five-second limit
  there and passed when that file ran alone. Checks:
  `npm run validate:data`, `check:copy`, `check:repo`, `check:dist`, `build` and
  `align:demo` (4 of 4).
- Two demo cases are loaded: `data/cases/` and `data/verification/` hold the U.S. and
  Korean cases with their two-role recheck records (roles A and B, 2026-11-30 and 12-01, and
  again on 2026-12-02 for articles 19, 27 and 11 of the Korean case, pull request #21). The
  screens show 18 of the 41 articles as checked.
- Application code was written by Kiro Crew worker chats. Each top-level task of the two
  task lists went to a worker chat, and a few chats also took a follow-up fix or the next
  task (the scan-screen 5 chat also did scan-screen 6, for example). The task lists are
  `.kiro/specs/data-contract/tasks.md` and `.kiro/specs/scan-screen/tasks.md`. Each commit
  subject names its task, for example
  "(data-contract 6)". The repository does not record which Kiro app wrote each file. The
  Kiro Crew chats are recorded in the work ledger, chat history and task reports described
  below.

## Summary

| Topic the rules ask about | Status | Where to check |
|---|---|---|
| Kiro Crew | Used. Its chats are driven through Kiro CLI | The Kiro Crew section below; the commits listed there |
| Kiro IDE | Used on 2026-11-30 and 2026-12-01 by a team member (kyk02405): all five hooks started, the MCP server connected, and the `source-verifier` agent called two of its tools | Records and screenshots kept outside the repository; see "Agent hooks" and "MCP in Kiro IDE" |
| Kiro CLI directly, Kiro Web | No separate record | None |
| Custom agents | One read-only agent defined on 2026-11-27 (D-025): `source-verifier`. Run in Kiro IDE on 2026-12-01 (two MCP tool calls, each approved in Kiro's permission window, answers read back against the repository's source files). The Kiro Crew chats ran on agents that come with Kiro Crew (its conductor and worker agents) | `.kiro/agents/source-verifier.md`; see "Branch feat/ai-mcp-kiro" |
| Agent hooks | Five hooks, all command actions. The first four started in Kiro IDE on an agent edit and were logged as completed on 2026-11-30 (command results not recorded). The fifth, `alignment-check`, started on an agent edit and was logged as completed on 2026-12-01. Rerun by hand on 2026-12-04 at `a83a0ff` and again at `622d6a0`, all five
commands exit 0 (a rerun, not a record of Kiro IDE's run). `tests/kiro/config.test.ts` checks that every hook command is an npm script | `.kiro/hooks/*.json`; see "Agent hooks" |
| Spec-driven development | Used. Four specs: all have requirements, three have a design and a task list. The `sequence-alignment` spec was committed before any of its code | `.kiro/specs/`; see "Spec-driven development" and "Branch feat/sequence-alignment" |
| Steering docs | Used. Eight steering files; `alignment.md` (2026-12-01) is included only for the alignment files | `.kiro/steering/`; see "Steering docs" |
| MCP | One development server defined on 2026-11-27 (D-025): `bill-xray-official-records`. Started by Kiro IDE on 2026-11-30 (connected, tools listed); first tool calls from Kiro IDE on 2026-12-01 through `source-verifier` (`law_text`, `govinfo_document`). Called live through an MCP client on 2026-11-30 and 2026-12-01: `assembly_bill` was fixed to find committee alternatives, and `bigkinds_search` found the Seoul Economic Daily articles of the news trace | `.kiro/settings/mcp.json`, `scripts/mcp/official-records.ts`; see "MCP in Kiro IDE" and the two branch sections |
| Property-based testing | Used. fast-check runs in fifteen test files, including six properties of the alignment engine | `git grep -l fast-check -- tests`; see "Property-based testing" |
| Kiro powers | Not used | No power is configured in the repository |

## Spec-driven development

### Specs

| Spec | Requirements | Design | Tasks |
|---|---|---|---|
| `data-contract` | 9 requirements, `d942285` | yes, `2deea6d` | 15 tasks, `ddd986e` (task 15 is optional) |
| `scan-screen` | 8 requirements, `d942285` | yes, `2deea6d` | 13 tasks, `ddd986e` |
| `research-ingest` | 10 requirements, `d942285` | not written | not written (postponed, D-020) |

Files: [data-contract](../.kiro/specs/data-contract/), [scan-screen](../.kiro/specs/scan-screen/),
[research-ingest](../.kiro/specs/research-ingest/).

**Open boxes, 2026-12-04.** `data-contract` has 64 boxes ticked and 16 open, `scan-screen` 49
ticked and 18 open, `sequence-alignment` 17 ticked and none open. Of the open boxes of
`data-contract`, 8 are marked as work for a person (rechecks of the two cases) and 3 for an
agent, and 3 are optional; of `scan-screen`, 7 are marked for a person (a keyboard check at
360 px, the third-case trial, the rehearsal), 1 for an agent and 1 is optional. The marks
overlap. The two records that tasks 13.4 and 14.5 would write exist in `data/verification/`
(`us-116-hr748.json` and `kr-semiconductor-special-act.json`) and their boxes are not ticked:
the two lists were last edited on 2026-11-24 (`1f9af56`), before the alignment work of
2026-12-01 (D-027) and the explorer. The `sequence-alignment` list was ticked as the work
went (last edit 2026-12-02, `a4f8145`).

How they are structured:

- Each requirement has a user story and numbered acceptance criteria written as "THE
  system SHALL ...". Designs refer back to requirement numbers (for example "Req 4.3"), so
  a design line can be traced to the criterion it serves.
- Each task in the two `tasks.md` files names the requirements and decisions it serves
  (the `_Requirements:_` line), the files it writes, what it depends on, and a "Done when"
  line. A task is finished when that line is true, with its own tests.
- The specs share one data contract. The scan screen reads it, and so will the ingest, so a
  rule changes in one place.
- The designs list correctness properties (for example "one status per path"). They became
  fast-check tests (see "Property-based testing").

### Order of work, from `git log`

| Commit | Date | What it holds |
|---|---|---|
| `6ce6f06` | 2026-11-22 | Repository start with the first steering files and hooks |
| `d22ca5d` | 2026-11-22 | Steering and hooks aligned with the project's source documents |
| `d942285` | 2026-11-22 | Draft requirements for the three specs |
| `07c5d35` | 2026-11-23 | Decisions D-001 to D-004 applied to steering and requirements |
| `3259f93` | 2026-11-23 | Decisions D-005 to D-007 applied to steering and requirements |
| `a1d30f0` | 2026-11-23 | Merge with the public repository's first two commits (the initial commit and its LICENSE update) |
| `f691a5a` | 2026-11-23 | README status and draft mark before the first push |
| `4cd1887` | 2026-11-23 | `.gitignore` for internal material |
| `2deea6d` | 2026-11-23 | Draft designs for `data-contract` and `scan-screen` |
| `d0c9d28` | 2026-11-23 | Decisions D-008 to D-015 applied to the designs |
| `7605eb8` | 2026-11-24 | News excerpt rule and review verdict format (D-016, D-017) |
| `13ca8e9` | 2026-11-24 | Decisions D-018 to D-020 and the pre-existing work section |
| `ddd986e` | 2026-11-24 | Approved task lists for `data-contract` and `scan-screen` |
| `7a6677e` to `174a9ce` | 2026-11-24 | 26 commits that implement the tasks, one task or follow-up each (listed under "Kiro Crew") |

### How this compares with chat-driven work

- **Where a spec was used:** requirements came first, then a design, then a task list, and
  each decision from the product owner was written into [`DECISIONS.md`](DECISIONS.md) and
  then applied to the files it affects. Example: commit `7605eb8` applied D-016 and D-017
  to two hooks, five steering files, five spec files, the README and the decision log in one
  commit, with the decision numbers in the text. D-008 replaced a rule in the first design
  draft, and the design was changed to match (`d0c9d28`). Implementation followed the task
  lists: the commit subjects `Add path status and complete parseCase (data-contract 6)`
  (`3206054`) and `Add the scanner, scan view and not-drawn list (scan-screen 5)` (`982e8db`)
  are two examples.
- **Where chat instructions were used without a spec:** the first steering files and hooks
  arrived as a delivered handoff set and were committed as received, apart from one title
  line (`6ce6f06`); the repository does not show how that set was written. One Kiro Crew
  chat then aligned it with the project's source documents and added the `product`, `tech`
  and `structure` steering files from the product owner's instructions (`d22ca5d`).
  Repository housekeeping was done the same way: the change of commit address to a GitHub
  noreply address, the merge with the public repository, the README edits, the `.gitignore`
  and the rebuild of the unpushed local commits on top of the public `main`. A pre-push
  scan followed each of these before the product owner pushed. None of this is application
  code.
- **What the repository cannot show:** how long either way took, or how many defects either
  way caused. No report records such a comparison, so no claim is made that spec-driven
  work was faster or safer here.

## Steering docs

Eight files in [`.kiro/steering/`](../.kiro/steering/), each with the commits that touched
it (from `git log --reverse -- <path>`):

| File | Inclusion | What it fixes | Commits |
|---|---|---|---|
| `product.md` | always | Scope, users, non-negotiables, decisions not yet made | `d22ca5d` `d942285` `3259f93` `7605eb8` `13ca8e9` |
| `project-context.md` | always | The two paths (number and clause), the representative cases, evidence logic | `6ce6f06` `d22ca5d` `d942285` `7605eb8` |
| `research-data.md` | always | Evidence gate, loading gate, review verdicts, dates, wording, excerpt limits | `6ce6f06` `d22ca5d` `07c5d35` `3259f93` `7605eb8` `13ca8e9` |
| `structure.md` | always | Folder layout and what must never be in the repository | `d22ca5d` `13ca8e9` |
| `tech.md` | always | Stack, rules for pure modules, commands | `d22ca5d` `13ca8e9` `b5ddbd9` |
| `legal-sources.md` | when matching files open | Which sources count as official originals | `6ce6f06` `d22ca5d` `7605eb8` |
| `ui-copy.md` | when matching files open | Record-state wording and what each screen element must show | `6ce6f06` `d22ca5d` `7605eb8` |
| `alignment.md` | when matching files open | The alignment engine's rules: the engine proposes and never confirms, no score leaves it, a root is never chosen by number or title, `no_root` wording, official text only in `data/sources/` (D-027) | `297bc94` |

The three "when matching files open" files are set to apply to files under `src/contract/`,
`src/ingest/`, `scripts/` or `data/` (`legal-sources.md`), under `src/ui/` or
`src/i18n/` (`ui-copy.md`), and under `src/compare/`, `scripts/align/`, `data/alignment/` or
`data/sources/` (`alignment.md`). Files in most of those folders now exist. The repository does not
record whether a given chat loaded them. The strategy behind the files: put each rule in one
place, and let specs, hooks and code point to it. Commit `7605eb8` shows it: one excerpt rule
was changed in the steering file and then carried through specs and hooks. Commit `b5ddbd9`
shows the other direction: while adding `check:copy`, it wrote the `typescript5` alias rule
into `tech.md`.

## Agent hooks

Five hooks in [`.kiro/hooks/`](../.kiro/hooks/). Each runs on `PostFileSave` for files that
match its pattern. Kiro's documentation describes that trigger as firing when the agent
saves or modifies a matching file ([Hook triggers](https://kiro.dev/docs/hooks/types/)), so
the check in Kiro IDE is driven through the agent (steps in `docs/HANDOFF.md`). The hooks
started as agent prompts. Each was switched to a command action
when the script it needed existed, so that it stops using agent credits.

| Hook | Watches | Command now | Added | Switched to a command |
|---|---|---|---|---|
| `research-data-check` | `data/cases/`, `data/verification/` | `npm run --silent validate:data` | `6ce6f06` | `09a58c1` |
| `evidence-gate-check` | `src/contract/`, `src/ingest/` | `npm run --silent test:gate` | `6ce6f06` | `09a58c1` |
| `ui-wording-check` | `src/ui/` components, `src/i18n/` | `npm run --silent check:copy` | `6ce6f06` | `b5ddbd9` |
| `publish-guard` | internal research and handover material, environment files | `npm run --silent check:repo` | `6ce6f06` | `69c411f` |
| `alignment-check` | `src/compare/align*.ts`, `src/compare/units.ts`, `scripts/align/`, `data/alignment/expected.json` | `npm run --silent test:align` | `a90f177` | (a command from the start) |

**Status of all four: each started in Kiro IDE and was logged as completed; whether each
check passed was not recorded.** Kiro Crew does not run a project's hooks, so the Kiro Crew
chats could not have started them; the scripts behind the four commands were run by hand in
those chats, and the task reports record those runs.

The check in Kiro IDE (D-024, steps in `docs/HANDOFF.md`) was done by kyk02405 on
2026-11-30 on their own computer. The Agent Hooks panel listed all four with `PostFileSave`.
The Kiro agent then edited files six times, and each edit started one hook, which Kiro's
session record logged as `ContextualHookInvoked`, `hookActionType=runCommand`,
`status=completed`:

| Time (KST) | Hook | Agent edit |
|---|---|---|
| 11:17:08 | `ui-wording-check` | blank line at the end of `src/ui/App.tsx` |
| 11:19:08 | `evidence-gate-check` | blank line at the end of `src/contract/index.ts` |
| 11:19:13 | `research-data-check` | a test file created in `data/verification/` |
| 11:19:16 | `research-data-check` | second edit of that file |
| 11:19:19 | `publish-guard` | a test environment file created |
| 11:19:27 | `publish-guard` | second edit of that file |

Hooks were paired with edits by time order. The Output panel shows the same six
`ContextualHookInvoked` lines without hook names. This Kiro version kept neither the exit
code nor the printed lines of the hook commands, in the Output panel or on disk, so this
file does not claim that any check passed. A save made by hand in the editor was not tried.
The test files were not committed. The screenshots and the event list are kept outside the
repository.

**The fifth hook, 2026-12-01.** kyk02405 checked `alignment-check` the same way, on `main` at
`8c31ca8`, in Kiro IDE 1.5.49 on Windows. After a full restart Kiro's log recorded five hooks
loaded and registered. At 21:11:58 KST the Kiro agent's file-edit tool added a blank line at
the end of `src/compare/align.ts`, and the session record logged `ContextualHookInvoked` for
`alignment-check` with `hookActionType=runCommand` and `status=completed`; the edit was then
reverted with no commit. As before, Kiro kept neither the exit code nor the printed lines.
Running the same command by hand on the same files gave 34 tests passed and exit code 0; that
is a rerun, not the hook's record. A first attempt at 21:04, where the agent changed the file
through the terminal instead of its file-edit tool, started no hook: `PostFileSave` did not
fire for a change made by a shell command.

**Rerun of all five, 2026-12-04.** On `main` at `a83a0ff`, each hook's command was run by
hand in a shell: `test:align` exit 0 in 1.3 s, `test:gate` exit 0 in 6.2 s, `check:repo`
exit 0 in 0.8 s, `validate:data` exit 0 in 0.9 s and `check:copy` exit 0 in 1.5 s; the
working tree was unchanged afterwards. Run again by hand at `622d6a0`, after the uploads of
that morning, all five exited 0 (`test:align` 40 tests, `test:gate` 605 tests, `check:repo`
232 tracked files with 0 findings, `validate:data` 0 issues, `check:copy` 38 files with 0
findings). These are reruns, not the record of a hook started by Kiro IDE, which still keeps
no exit code.

## MCP in Kiro IDE

On 2026-11-30 at 20:24 KST, after a full restart of Kiro IDE with this repository open,
the MCP Servers panel showed `bill-xray-official-records` with a green check, and Kiro's MCP
log recorded `mcp.connect.ok` and `mcp.listTools.ok` (kyk02405, screenshots kept outside the
repository). Before `main` held `.kiro/settings/mcp.json` on that computer the panel was
empty. No tool of the server was called from Kiro IDE that day, and a connection does not
show that the keys are valid; the live calls of that day are the ones listed under "Branch
feat/ai-mcp-kiro".

**First tool calls from Kiro IDE, 2026-12-01 (kyk02405).** In a Kiro IDE chat on the
`source-verifier` agent:

| Time (KST) | Tool | Asked for | Answer |
|---|---|---|---|
| 21:18:55 | `law_text` | mst 283309, find `제18조(반도체산업의 발전` | HTTP 200, one match. `bodySha256` equals the SHA-256 of `data/sources/kr-law-21337.xml` in the manifest. The API key showed as `***` |
| 21:21:01 | `govinfo_document` | `PLAW-116publ94`, find `SEC. 503` | HTTP 200, two matches: SEC. 503 STATEMENT OF POLICY and SEC. 503 REPEAL OF EXCISE TAX ON HIGH COST EMPLOYER-SPONSORED HEALTH COVERAGE. `bodySha256` equals that of `data/sources/PLAW-116publ94.htm` |

The agent pointed out by itself that the public law has two sections numbered 503 and that
its answer is research material for a person (D-001). Kiro showed a permission window before
each call and both were allowed, although `.kiro/settings/mcp.json` lists `govinfo_document`
under `autoApprove`; why was not looked into. The check found one defect: the answer's
`bodyBytes` counted characters, not bytes (52,904 for the 106,998-byte law page). It now counts
UTF-8 bytes, with a test.

## Kiro Crew

This section records what this project did with Kiro Crew, taken from the Kiro Crew work
ledger, chat history and task reports. They are outside this repository, so only the
commits can be checked here.

**Kiro CLI.** Kiro Crew's documentation says Crew starts `kiro-cli` in ACP mode and drives
it, so the Kiro Crew chats ran through Kiro CLI. `kiro-cli` 3.1.0 is installed on the
machine used. The harness set in this Kiro Crew's configuration today is KAS, described in
the documentation as kiro-cli's v3 engine. Its setting on 2026-11-22 and 2026-11-23 was not
checked. Kiro IDE was used once, for the hook and MCP check below; there is no record of
Kiro Web use.

**Phase 1, 2026-11-22 to the morning of 2026-11-23.** One Kiro Crew chat did the work
directly, with no conductor and no worker chats. That covers the repository start
(`6ce6f06`: the license, README and git settings files, and the delivered handoff steering
files and hooks committed as received), then `d22ca5d`, `d942285`, `07c5d35` and `3259f93`,
the change to a GitHub noreply address, the first merge, the README edits (now in `f691a5a`)
and the writing of both design drafts.

**Phase 2, from the next request on 2026-11-23.**
- A conductor chat split each request into tasks and sent each task to a worker chat.
- Worker chats reported to a work ledger.
- Before the product owner was asked to approve, the conductor re-ran read-only checks:
  remote and local commits, changed files and the pre-push scan.
- The product owner pushed every time personally. No worker pushed.

**Phase 3, 2026-11-24: implementation.** Each top-level task of the two task lists went to
a worker chat, and a few chats also took a follow-up fix or the next task. A worker chat wrote the code and its tests, ran the checks and wrote a
task report. Several reports record a test that was first shown to fail on a deliberate
break and to pass again after the break was reverted. No worker pushed.

Worker-chat rounds that match the history:

| Round | Matching commits and decisions |
|---|---|
| Rebuild of the unpushed local commits on top of the updated public `main` | `6ce6f06` to `f691a5a`, including the merge `a1d30f0`; D-005 |
| `.gitignore` and the checks before the first push | `4cd1887` |
| A worker chat checked and committed the two design drafts, which the single chat had written earlier | `2deea6d` |
| Design decisions D-008 to D-015 | `d0c9d28` |
| News excerpt rule and review verdict format | `7605eb8`, D-016, D-017 |
| The first draft of this file and its two corrections | `aa3ea91`, `d8de120`, `2847448` |
| Deployment, pre-existing work disclosure and order of work | `13ca8e9`, D-018 to D-020 |
| Task lists for the two specs | `ddd986e` |
| Scaffold, contract types, URL and semantic checks, evidence gate, dates, path status, text comparison, regression and property suite (data-contract 1 to 8) | `7a6677e` `a97e5d5` `6f94080` `00e2547` `c765432` `3206054` `1dbac90` `9d960d5` `195b22f` |
| Data tooling: `validate:data` and recheck records, `check:repo`, `check:dist`, the recheck worksheet script, and the hook switches (data-contract 9 to 12) | `09a58c1` `a40635a` `69c411f` `8bf9c6e` `42113c1` |
| Interface strings, layout, connectors, evidence panel, scanner and scan view (scan-screen 1 to 5) | `b5ddbd9` `23b46a8` `d399ae0` `ca92441` `282f410` `982e8db` |
| App shell, sample loading and the "Scan your own bill" form (scan-screen 6 to 8) | `d439b36` `907b4ca` `0d4559b` |
| Deploy runbook (scan-screen 12) | `b1adbb3` `4463b5a` |
| Narrow screens, line label positions and reduced-motion rules (scan-screen 9, partly done; the check by a person is still open) | `174a9ce` |
| Push preparation: README, this file, `docs/HANDOFF.md`, task-list status, decisions D-021 to D-024 | the commits after `174a9ce` |

The pre-push scan is a script kept outside the repository. It checks the working folder and
the history of `main` for secrets, database connection strings, personal data, internal
paths and internal file names.

## Property-based testing

fast-check is a dev dependency (`package.json`). Fifteen test files use it at `622d6a0`
(`tests/ai/properties.test.ts` was added with D-025), and
`tests/helpers/scanModel.ts` holds a generator they share. Run `git grep -l fast-check --
tests` to list them. Since 2026-12-01 `tests/compare/align.properties.test.ts` holds the six
properties of the alignment design (§8): a text aligned with itself is matched whole, spans
start and end on token boundaries, unrelated units do not move the root, segments rebuild
both span texts, the same input gives the same output, and no score field leaves the
engine. All six passed on their first run; the alignment defects of that day were found on
the official texts instead (see "Experiments"). The properties come from the designs: for example, one status per path,
no confirmed path on failing evidence, and joining the `equal` and `delete` segments of a
comparison rebuilds the earlier text. They sit in `tests/contract/properties.test.ts`,
`tests/compare/properties.test.ts`, the gate and recheck tests, and several files under
`tests/ui/` (layout, labels, narrow screens, nodes, panel, difference text and forms). This file does not say whether a property caught a defect
that a unit test did not.

## Team and roles

Contributors are named by GitHub account only, never by real name (D-023), and a
contribution is stated only where a commit, a path or a GitHub record shows it. The display
names that commits carry are not used here.

### seunghow

All commits in the history except two (`2313a53`, `be73511`, see the next account) carry
this account's GitHub noreply address as author and committer. For the commits already on
GitHub, `gh api repos/lifeiscabaret/bill-x-ray/commits/<sha> --jq .author.login` returns
`seunghow`. They were made by Kiro Crew chats on this account's machine, as the Kiro Crew
records described above show.
The repository itself shows only the commit author. The first eight `.kiro` files (the four
hooks and `legal-sources.md`, `project-context.md`, `research-data.md`, `ui-copy.md`) were
committed as received in `6ce6f06`; the repository does not show who wrote them. The work,
by unit:

| Unit | Paths | Commits |
|---|---|---|
| Repository start | `README.md`, `.gitignore`, `.gitattributes`, `LICENSE` (the `LICENSE` conflict was resolved by the merge `a1d30f0`, D-005) | `6ce6f06` `a1d30f0` `f691a5a` `4cd1887` |
| Steering | `.kiro/steering/*.md` | `6ce6f06` `d22ca5d` `d942285` `07c5d35` `3259f93` `7605eb8` `13ca8e9` `b5ddbd9` |
| Specs: requirements | `.kiro/specs/*/requirements.md` | `d942285` `07c5d35` `3259f93` `7605eb8` |
| Specs: designs | `.kiro/specs/data-contract/design.md`, `.kiro/specs/scan-screen/design.md` | `2deea6d` `d0c9d28` `7605eb8` |
| Specs: task lists | `.kiro/specs/data-contract/tasks.md`, `.kiro/specs/scan-screen/tasks.md` | `ddd986e`, then the status commits after `174a9ce` |
| Hooks, including the switch to command actions | `.kiro/hooks/*.json` | `6ce6f06` `d22ca5d` `7605eb8` `b5ddbd9` `69c411f` `09a58c1` |
| Decisions D-001 to D-024 | `docs/DECISIONS.md` (D-001 to D-004 in `07c5d35`, D-005 to D-007 in `3259f93`, D-008 to D-015 in `d0c9d28`, D-016 and D-017 in `7605eb8`, D-018 to D-020 in `13ca8e9`; D-021 to D-024 in the commit that adds this revision). The file records each decision as approved and names no approver | `07c5d35` `3259f93` `d0c9d28` `7605eb8` `13ca8e9` |
| App code: contract and comparison | `src/contract/`, `src/compare/` | `a97e5d5` `6f94080` `00e2547` `c765432` `3206054` `1dbac90` `09a58c1` `a40635a` `9d960d5` |
| App code: screens and strings | `src/ui/`, `src/i18n/`, `src/main.tsx` | `b5ddbd9` `23b46a8` `d399ae0` `ca92441` `282f410` `982e8db` `d439b36` `907b4ca` `0d4559b` |
| Tests | `tests/contract/`, `tests/compare/`, `tests/ui/`, `tests/scripts/`, `tests/copy/`, `tests/fixtures/`, `tests/helpers/` | the same commits as the code they test, plus `195b22f`, `42113c1`, `69c411f`, `8bf9c6e` |
| Scripts and build setup | `scripts/check-copy.ts` (`b5ddbd9`), `scripts/make-worksheet.ts` (`42113c1`), `scripts/check-repo.ts` (`69c411f`), `scripts/check-dist.ts` (`8bf9c6e`, `d439b36`), `scripts/validate-data.ts` (`09a58c1`), `package.json`, `vite.config.ts`, `tsconfig.json` (`7a6677e` and the commits that added scripts) | see the paths |
| Documents | `docs/KIRO_USAGE.md`, `docs/DEPLOY.md` (`b1adbb3` `4463b5a`), `docs/HANDOFF.md`, the README | see the paths |

### lifeiscabaret

- Owner of the GitHub repository (the `owner.login` field of the repository on GitHub).
- Author of two commits, read from GitHub: `2313a53` ("Initial commit", committed through
  GitHub's web interface) and `be73511` ("docs: update LICENSE copyright holder to Seoul
  Economic Daily").
- GitHub's list of repository events shows a push to `main` by this account on 2026-11-23
  and one by `seunghow` on 2026-11-23. The event payload does not say which commits each
  push carried, so this file does not attribute commits to a push.
- Author and committer of the commits on the branch `feat/ai-mcp-kiro` (`5f5d615` to
  `ee8aca2`, read from GitHub), made by a Kiro Crew chat on this account's machine (see
  "Branch feat/ai-mcp-kiro" above). Merged pull requests #1 and #2 into `main` (`c030537`,
  `ccbea21`).
- Author of the commits of `feat/sequence-alignment` other than `4210828`, made the same
  way (see "Branch feat/sequence-alignment"); merged it through pull request #5.
  Role B of the two-role recheck of both demo cases.
- From 2026-12-01, read from GitHub: author of pull requests #11 to #15, #17 to #26, #28,
  #30, #35 and #37 to #40 (#20 and #26 closed, #40 open at this revision). This account
  merged every one of them that was merged except #37 and #38, which kyk02405 merged, and it
  merged kyk02405's #10, #16 and #31. Role B of the two-role recheck of 2026-12-02 (D-037).
  The uploads of D-040, D-044 (built, then replaced before upload) and D-045 were prepared by
  a Kiro Crew chat on this account's machine and uploaded by the product owner.
- Nothing else is claimed for this account.

### kyk02405

- Author and committer of three commits, read from GitHub, merged through pull request #1:
  `f26eede` (README credit line, run steps, the built-code list and the sources list),
  `0b2816b` (the Kiro IDE hook check in `docs/HANDOFF.md` driven through the agent, and the
  matching sentence in this file) and `ede847e` (the accessibility check sheet starts the
  app with `npm run dev:fixtures`).
- Ran the Kiro IDE check of the four hooks and the MCP server on 2026-11-30 (see "Agent
  hooks" and "MCP in Kiro IDE"); the records are kept outside the repository.
- Author of `4210828`: the five official texts in `data/sources/`, fetched with
  `npm run align:fetch`. Author of pull request #4 (D-026, the deployment at
  https://bx.sedaily.ai, signed off by role A), merged by this account. Role A of the
  two-role recheck of both demo cases.
- From 2026-12-01, read from GitHub: author of pull requests #10, #16 (D-035), #27 (open),
  #29, #31, #32, #33, #34 and #36. Pull requests #29, #32, #33, #34 and #36 were merged by
  this account, and so were lifeiscabaret's #37 and #38; #10, #16 and #31 were merged by
  lifeiscabaret. Role A of the two-role recheck of 2026-12-02 (D-037).
- Nothing else is claimed for this account.

## Branch feat/ai-mcp-kiro (2026-11-27, D-025)

Work done by a Kiro Crew chat after D-022, under the new decision D-025, one commit per task.
Each commit ran the full checks: `npm test`, `validate:data`, `check:copy`, `check:repo`,
`build` and `check:dist`. The suite went from 1019 tests in 32 files to 1084 in 40. The branch was merged into `main` by pull request #2.

| Commit | What it adds | Run so far |
|---|---|---|
| `5f5d615` | D-025 in `docs/DECISIONS.md`; the out-of-scope line in `product.md` and the rules in `tech.md` changed to match, before any code | Checks only |
| `4d5fcdf` | `src/ai/`: the extractor interface, a rule-based extractor, replay of recorded output and the guard that drops any proposal whose quote is not in the text word for word or that claims a value its quote does not contain | Unit and property tests |
| `68c340b` | `scripts/ai/extract.ts`: the offline model run (Bedrock Converse behind an injectable client), strict reply parsing, the same guard, quotes of other outlets never written (D-016) | Tests with a fake model. Never run against a model |
| `2d78d72` | `src/ui/CandidateList.tsx`: step 1 (extractor) and step 2 (evidence gate) side by side in the promise section of "Scan your own bill"; a candidate always reads "Not verified", a dropped proposal reads "Blocked" | Component tests. Not checked in a browser |
| `7734ec5` | `scripts/mcp/official-records.ts` and `.kiro/settings/mcp.json`: GovInfo, law.go.kr, 열린국회정보 and BigKinds (metadata only) tools; keys from the environment, hidden in every result | Tests over a fake network and an in-memory MCP client. Called live on 2026-11-30 through an MCP client script (not Kiro IDE): `assembly_bill`, `bigkinds_search`, `law_search` and `law_text` returned results (law.go.kr answers HTTP 200 even when the key is refused, so the status code alone does not show a working key). `assembly_bill` with the default service code found the member bill 2205453 but not the committee alternative 2215103. Started by Kiro IDE on 2026-11-30 without a tool call (see "MCP in Kiro IDE") |
| `0340c5c` | `.kiro/agents/source-verifier.md`: read-only custom agent over the MCP server, no file writes and no shell | Run in Kiro IDE on 2026-12-01 (see "MCP in Kiro IDE") |
| `1064609` | First scene: version nodes drawn above the clause nodes stacked on them at scanner position 0 (D-013 geometry unchanged) | Rule test on `styles.css`. Not checked in a browser |
| `ee8aca2` | `law_text` keeps the article text that the law.go.kr XML holds in CDATA; before the fix the first live call returned the body but no match | A test with a synthetic body, then the live call above |

Two defects were caught by the unit tests written with the code, not by a property: the rule
extractor missed a Korean law name followed by a particle (반도체특별법을), and the sentence
splitter cut "H.R. 748" at the period after "H.R.". Two existing tests also stopped a change:
the count of top-level dictionary groups and the rule that the reduced-motion override stays
the last rule of `styles.css`. The new code was changed to fit them; the tests were not.

## Branch feat/sequence-alignment (2026-12-01, D-027, D-028)

Work of one Kiro Crew chat with role B, and of role A for the person steps, merged into
`main` by pull request #5. The spec came first: `297bc94` holds the requirements, the design,
the task list, the `alignment.md` steering file and D-027, and no code.

| Commit | What it adds | Checked by |
|---|---|---|
| `297bc94` | `.kiro/specs/sequence-alignment/`, `.kiro/steering/alignment.md`, D-027 | Before any code |
| `7c45421` | `src/compare/align.ts`: Smith-Waterman with offsets into the original text; properties 1 to 6 | 17 tests; all 41 original Korean articles give the same root as the Python prototype, in 0.7 s instead of 23 s |
| `a90f177` | `scripts/align/`: splitters for GovInfo HTML, 국가법령정보센터 XML and the 의안정보시스템 viewer text; `align:fetch`, `align:build`, `align:demo`; the `alignment-check` hook; `tests/kiro/config.test.ts` | `align:demo` 4 of 4 on a test fetch outside the repository |
| `d959a8c` | `.gitattributes`: no line-ending conversion in `data/sources/`, so the SHA-256 pins hold on Windows | Before role A's fetch |
| `4210828` | `data/sources/`: the five official texts with URL, date and SHA-256, fetched by role A (kyk02405) with `align:fetch` | Byte for byte the test fetch; `align:build` changed nothing |
| `3dbfcd3`, `655321f` | `data/cases/` and `data/verification/`: both demo cases; all six paths pass the two-role check | `validate:data` 0 issues |
| `e2a3fee` | MCP `assembly_bill` uses the 열린국회정보 service that lists committee alternatives | Live call: 2205453 and 2215103 with the recheck's dates |
| `d9b7d4a` | `src/compare/align.worker.ts`, `alignClient.ts`: alignment off the page, 5 s limit | WebKit, in a throwaway build: root in 89 ms while a page timer ran |
| `9036280` | `scripts/ai/trace-news.ts`, `data/news/`, D-028: a Bedrock model proposes news claims, the verbatim guard keeps quotes found in the article, the alignment finds the bill article, the recheck confirms | 13 tests with a fake model, then seven live runs (below) |
| `579b72f` | `scripts/ai/trace-news.ts`, `data/news/`, D-031: final-law search for claims that the final law holds a provision; `--relocate` reruns the engine step on a published run with no model call | 18 tests with synthetic units; relocation reproduced the published original-bill matches for 14 of 14 claims |
| `64167db` | The explorer after the review of 2026-12-01: the checked absence in three parts, the direct final-law match on the news path, the two H.R. 748 paths, the gene-map table filter, "Human-confirmed: 2 of 41", scan-screen cards that keep their text inside the box | 1,196 tests; screens checked in headless Edge at 1440 and 390 px |

### Experiments

**Alignment against simpler baselines (2026-12-01, prototype, 41 Korean articles).** A
word-overlap score picks the same article as the alignment for 38 of the 41; a search for
the section number `4980I` finds SEC. 503 of P.L. 116-94 as the alignment does. The claim is
therefore not that only alignment finds these roots. What alignment adds is the exact span
on both sides, which the screen needs because every mark carries its official text, and
that it needs no search term chosen in advance.

**Defects found on the official texts, not by the tests.** Every unit test and property passed
before the engine met the real documents. Then: a 제31조 title that wraps onto a second line
ended the Korean bill at 제30조; the appropriations divisions of P.L. 116-94 write `Sec. 101.`
and were not split; the word comparison split Korean into syllables and matched the 전 of
전력수급기본계획 with the 전 of 「전기사업법」; the evidence anchor `SEC. 503. …` did not
link to the unit anchor `Div. N SEC. 503`. Each was fixed with a test of its own
(`a90f177`, `3dbfcd3`).

**News trace, seven live runs** (Claude Sonnet 5.5 on Bedrock, `us.anthropic.claude-sonnet-5-5`,
us-east-1; two Seoul Economic Daily articles of 2026-01-29, one Korean and one English; 14
calls, 12,083 input and 13,329 output tokens in total, plus one connection check).
Runs 1 to 4 used one search phrase per claim: the English "52-hour workweek exemption"
claim reached 제34조 in 2 of 4 runs, and one Korean run lost a correct claim because the model
named the law from the headline. The model rejects a `temperature` setting, so runs vary.
Three changes followed: up to three phrases per claim with a majority vote, rarer and
shorter-article words weighted higher, and law names not in the quote removed instead of
dropping the claim. In runs 5 to 7 the four claims that two roles had checked (52-hour
exemption and power and water supply, in both languages) reached the checked articles
every time. Broader claims ("designating clusters", "fiscal support") still point at
different articles from run to run and stay engine candidates on screen. Run 7 is published
in `data/news/`.

**A provision that is only in the final law (2026-12-02, D-031).** A review of the explorer
found the claim "규제 개선을 신청할 수 있도록" linked to 원안 제5조 and its root 제9조, the
committee article. The phrases were right; the search was in the wrong document: the provision
is 최종 제23조(규제 개선의 신청 등), which no article of the original bill continues into, so
the best original-bill match was an article that only lists the subject. Claims that the final
law holds a provision are now also searched in the final law itself. `trace-news.ts --relocate`
reran that step on run 7 from its recorded phrases, with no model call: the original-bill
matches came out the same for all 14 claims, the final-law search agreed with the
original-bill path for 10 of the 12 claims it searched, and the two that disagreed are the two
editions of the 제23조 claim, which now point to it directly (an engine candidate, lineage not
verified).

**A title that names the subject (2026-12-02, D-034).** Reading the published run claim by
claim, the claim "반도체클러스터 지정" pointed to 원안 제23조(반도체클러스터의 지정 해제), and its
final-law search to 제12조(… 지정의 변경 및 해제), not to 제19조(반도체클러스터의 지정) and 제11조.
Both titles hold both words; the release article is shorter, and the length scaling favoured
it. The locator now takes an article whose title holds every phrase word first, the one with
the fewest title words beyond the phrase. Before changing it, a scratch script ran the old and
new locator on all 74 recorded phrase searches (37 phrases, original bill and final law): four
changed, all four the cluster phrases, and the other 70 gave the same article. A first idea,
scaling the title match by the share of title words in the phrase, was dropped: it moved
three unrelated searches and left the cluster phrase on 제23조. `--relocate` reran run 7 with
no model call; the two editions of the cluster claim moved to 제19조 → 제11조 and nothing else
changed.

## After the explorer (2026-12-02)

Work of one Kiro Crew chat with role B, on top of the explorer of pull requests #9 and #10.

| Commit | What it adds | What was run |
|---|---|---|
| `14c9961` | Spec task 6, "Try your own text" (`#/try`): the splitters move to `src/compare/units.ts` with a plain-text splitter, and a pasted clause and document align in the Web Worker | 9 new tests; in a production build in WebKit the 제15조 example found 제18조 with the same 6 same stretches and 4 substitutions the build recorded, and 제34조 found no root |
| `500c200` | D-034: the news locator takes an article whose title holds every phrase word first | The old and new locator on all 74 recorded phrase searches (above, "A title that names the subject") |
| `a4f8145` | Spec task 5 marked done | On https://bx.sedaily.ai in WebKit with a page timer running: 19.9 million cells answered in 116 ms, 22 million refused as `too_costly` in 9 ms |

**English for the Korean records (2026-12-02, D-035).** Work of a Kiro Crew chat with role A.
On the English screen the clause texts, article titles and news sentences were still Korean.
The chat wrote a scratch script that read the repository's own data files and wrote
`data/translations/en.json`, keyed by each Korean string exactly as the data holds it, so no
key was typed by hand; the English itself was drafted in the chat, record by record. The
screens look strings up there only in English: names read in English in their place, and a
quoted text keeps the official Korean, marked `lang="ko"`, with the English under it labelled
"Translation". One test walks the routes in English and fails on Korean text that is not
marked as Korean; another fails when a Korean string the screens show has no entry. With the
lookup switched off, 12 of the 22 new tests failed. A headless Edge run of the built site at
1440 and 360 pixels found no unmarked Korean and no sideways overflow, so the 360-pixel
overflow of a news chip found in the D-033 live check is gone.

## The redesign and the sign-off lines (2026-12-02 evening to 2026-12-04 morning)

The explorer was rebuilt twice in this stretch: the instrument at `#/play` (first a Start
button and a fixed first reading, then a board of all 41 articles with one card per article,
then a first-visit helix, a microscope cover, an answer chip above the board, Copy citation
and a link to Try your own text) and the Lab (one top bar, one Root finder, the instrument's
paper and greens). The sign-off lines of the stretch in `docs/DECISIONS.md` are D-036, D-037,
D-038, D-040, D-041, D-042, D-043, D-044 and D-045. D-039 has no line: its sign-off pull
request (#26) was closed, and the chips it named went online with D-040. D-044 was signed and
built but never uploaded: D-045 replaced it the same morning, before the upload. Each line follows `docs/DEPLOY.md`: the commit, the `index.html` hash and
the role that ran the checks; a person uploads and another person checks the live page.

| Pull request | Merge commit on `main` | Title | Sign-off line |
|---|---|---|---|
| #17 | `c74a499` | Instrument prototype at #/play (Start button, bill as keys) | |
| #18 | `8a2bd43` | D-036 sign-off: upload D-034, D-035 and the #/play instrument | D-036 |
| #19 | `7dc999e` | Instrument: English under each mutation chip (D-035) | |
| #21 | `ee57f00` | Two-role recheck: Art. 19→11, 27→31, 11→35 confirmed | |
| #22 | `2cef3d8` | D-037 sign-off: two-role recheck (#21) and chip English (#19) | D-037 |
| #23 | `b20708d` | #/play review fixes: front door, See full trace, edit count | |
| #24 | `7e56002` | D-038 sign-off: #/play as the front door (#23) | D-038 |
| #25 | `4debb0b` | Instrument chips: English first in emphasis, Korean kept as the record | |
| #28 | `e85e6a1` | Play redesign + D-040 sign-off (ninth upload) | D-040, in the pull request |
| #29 | `452d89f` | Lab redesign: one top bar, the instrument's paper and greens on every Lab screen, one Root finder | D-041, in the pull request (`0a077e7`) |
| #30 | `acd27a1` | Play: the board is the front door, and one article opens on its own stamped card | |
| #32 | `4db4ada` | D-042: sign-off for the eleventh upload (Play board and article card, #30) | D-042 |
| #31 | `23707ca` | Gene map: a checked article with no trace page no longer reads as an engine candidate | |
| #33 | `a83a0ff` | Play: a phone held upright gets a way into the Lab next to the turn-your-phone line | |
| #34 | `86612a5` | KIRO_USAGE: bring the write-up of how Kiro was used to 2026-12-04, and drop the draft mark | |
| #35 | `c444924` | Play: a Start over a living strand, and the X-ray lands in a bar under the board | |
| #36 | `8f16ae6` | D-043: sign-off for the twelfth upload (Play cover and reading bar, #35, with #31 and #33) | D-043 |
| #37 | `7895b78` | Play: a phone held upright gets the board, not a request to turn it | |
| #38 | `4769978` | Play: gene helix intro, microscope cover + D-044 | D-044, in the pull request (never uploaded) |
| #39 | `622d6a0` | Play: answer chip above the board, Copy citation, link to Try + D-045 | D-045, in the pull request |

The merge commits are those of `git log --first-parent`. The pull requests #23, #25, #28,
#30, #35 and #37 to #39 are role B's; their own texts name the checks they ran, and this file does not say which
tool wrote them (the lines D-040, D-044 and D-045 say their step 1 checks ran through a Kiro
Crew chat on role B's computer). This stretch records no Kiro IDE session.

Work of a Kiro Crew chat with role B on 2026-12-04 (pull requests #38 and #39), recorded in
the chat history kept outside the repository, with its screen captures.

| Commits | What they hold | What was run |
|---|---|---|
| `2dfdc7e` (#38) | `GeneIntro.tsx`: on a first visit with full motion, a DNA helix whose base pairs turn into the syllables of 원안 제15조 and which unwinds into the board's two strands, about three seconds, skipped by any press or key, never with reduced motion, `?intro` to replay; a lens ring that grows the articles under the pointer before Start; the line "Clause tracing, borrowed from the gene lab" above the question | 1,282 tests (three new: the helix on a first visit, skipped on a press and not shown again; never with reduced motion; the order of the intro block); headless Chrome at 1440×900 and 390×844 at five moments of the helix and on the cover, which led to fewer rungs on a phone and to Hangul-only syllables |
| `d7325f7`, `0ae1de1`, `94bdf32` (#38) | The D-044 sign-off line, the merge with `main` (a conflict in `docs/DECISIONS.md` only, resolved by keeping D-043 before D-044) and a note that the merge builds the same `index.html` | the step 1 checks again on the merge commit: the same `index.html` hash |
| `a388589` (#39) | The answer as a chip above the law's row (two numbers and "Open the card"); `Cite.tsx`: Copy citation on the card and on Try your own text; "Compare your own bill →" in the top bar and on the card | 1,286 tests (four new: what the card's citation holds, Engine candidate and never Confirmed for an unchecked article, the links to Try, and the Try citation as an engine candidate on pasted texts); the copied text read back in a real browser in English and Korean; headless Chrome at 1440×900 and 390×844 in both languages |
| `7de4540` (#39) | The D-045 sign-off line | after the upload the live `index.html` hash was read back as the signed one, and the new assets answered 200 |

Work of Kiro Crew chats with role A (pull requests #29, #31, #32 and #33), recorded in the
chat history and a dev log kept outside the repository. The screen captures and the check
logs are kept there too.

| Commits | What they hold | What was run |
|---|---|---|
| `06532af`, `c74aa5e`, `14d6c98`, `bee2f0c`, `c64650f` (#29) | The Lab redesign: one top bar (`LabBar`), one Root finder, the instrument's paper, type and greens on every Lab screen, the short labels "Bill" and "Law", targets of at least 24 px outside the map | 1,254 tests (main had 1,240); headless Edge at 1440×900, 1024×768, 844×390 and 390×844 in English and Korean (no sideways overflow, no console error); the instrument compared with `main` element by element (130 elements, three sizes): the first version had moved its type and its first-screen padding, and `bee2f0c` put both back |
| `acaa198`, `e50c8bc` (#29) | Labels with a middle dot ("Bill · 2205453", "Law · Act No. 21337"); the string the instrument's legend also shows ("Moved · translocation") restored | The visible text and the screen-reader names of the instrument, English and Korean, compared word for word between `main` and the branch: the legend line was the one visible difference, and `e50c8bc` restored it; the Korean was identical; the seven "only in the final law" boxes now read "Law Art. N" to a screen reader instead of "Final Art. N", which matches their visible label |
| `0a077e7`, `69586ba` (#29) | The D-041 sign-off line, and in its last sentence what happened at the merge | `deploy-bx-aws.ps1` run read-only before and after the merge; after the upload the live `index.html` hash equaled the signed one, and 32 scenes at four window sizes showed no console error and no request to another host |
| `2154232` (#31) | The readout of the gene map no longer says "An engine candidate" under a "Confirmed" chip for the three checked articles without a trace page (11, 19 and 27) | The cards of all 41 articles opened with real mouse clicks on the built site (5 Confirmed, 36 Engine candidate); the test for article 27 was written first and failed before the change |
| `86633f8`, `13a63d1` (#32) | The D-042 sign-off line; the second commit answers a finding of the pull request's automated review by saying what the build changes for the two checks that need the private files: no data file, the data chunk byte for byte the one live under D-041, fifteen interface strings per language, no name | 1,263 tests at `acd27a1`, the same tree as the head of #30 that its own checks ran on; after the upload (2026-12-04 at 00:19 KST) the live hash equaled the signed one, the ten asset files were byte for byte the saved copy, and 39 scenes at four window sizes showed no console error and no request to another host |
| `6853379` (#33) | A phone held upright, where the instrument showed only "Turn your phone sideways.", gets a link "Open the Lab →" | Measured first on the live site at 360 and 390 px (the line and the language switch, nothing else); two tests that failed before the change; in a real browser the link shows at 360, 390 and 430 px held upright, is hidden at 844×390, 768×1024 and 1440×900, and a real click lands on `#/lab` |

## Not used

- **Custom agents beyond one:** only `source-verifier` is defined (run once, above). The Kiro
  Crew chats ran on agents that come with Kiro Crew (its conductor and worker agents).
- **Kiro powers:** not used.
- **Kiro Web:** no record of use.

## To update

- Whether each hook command passes when Kiro IDE starts it: Kiro does not record the exit
  code. The five commands exit 0 when run by hand at `a83a0ff` and again at `622d6a0` (see
  "Agent hooks").
- The first offline model run of `scripts/ai/extract.ts` (the promise extractor; the news
  trace of D-028 is a separate script and has run), and a measured comparison with the
  rule-based extractor on sentences a person labelled.
- Which properties caught a defect that a unit test did not.
- A measured comparison of spec-driven and chat-driven work, if one can be made.
