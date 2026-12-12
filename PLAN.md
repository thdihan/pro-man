# ProMan — Project Plan

> Single source of truth for building ProMan: a personal, Jira-like project manager for local projects built with AI agents (web app + MCP server + agent skills).
> Source: `IDEA.md` (steps 1–9 + skill instructions), plus decisions made while building. Last revised 2026-12-04.

---

## 1. Vision

A local-first, dashboard-based project manager for a solo developer who works with AI coding agents (Claude Code, Antigravity, …).

- **Web app**: tracks projects through their lifecycle, renders project docs, manages slices on a Kanban board, shows code reviews, and offers copyable prompts for every step.
- **MCP server**: lets the agent connect a local repo to a project, sync docs, plan slices, move statuses and record reviews. The agent drives the MCP when you prompt it; the app never talks to the agent directly.
- **Skills**: `proman-mcp` (how to use ProMan), `project-mentor` (senior engineer + architect + PM), `learning-mentor` (senior engineer as a teacher).
- **Repo first.** Everything ProMan shows comes from plain Markdown in the repo's `project-docs/` folder. Anyone can read and work from those files without ProMan or the MCP. ProMan indexes, displays and edits them; it never becomes the only copy.

## 2. User story (IDEA.md)

| # | Step | Where it's handled |
|---|---|---|
| 1 | **Dashboard**: totals (all, ongoing, done, idea), slices in progress, important deadlines, recent reviews. Highly configurable; new widgets easy to add. | §7 widgets |
| 2 | **Create a project**: name, prefix (for slice IDs), unique ID. Lifecycle statuses. Starts in the idea phase with an optional idea note. | §5 |
| 3 | **Connect the local repo**: agent checks MCP → finds project → links folder → confirms (a: handshake, §6). (b: `proman-mcp` skill so no tool names to remember, e.g. `/proman-mcp check initial setup`.) | §6, §9 |
| 4 | **Project docs** via `project-mentor`: one line to full specs → organized, industry-standard docs in `project-docs/`. Works without the MCP; syncs only if connected; may move status to Planning. App shows `project-docs/README.md` as the project's main page; all docs readable; **Sync docs** button. No AI in the app. | §4, §7 |
| 5 | **Ready for development**: `project-mentor` writes a development plan, broken into **slices**. Each slice belongs to a feature (feature doc viewable in the app) and has instructions, status and acceptance criteria. If connected, slices are parsed into ProMan. **Kanban board** to manage them. | §4, §7 |
| 6 | **Review**: after you commit a slice, `project-mentor` moves it to *In review*, reviews the code like a senior engineer and writes review comments and suggestions, all visible in the app. | §4 reviews, §7 |
| 7 | **Push**: once every review comment is resolved, `project-mentor` suggests pushing to GitHub. | §9 |
| 8 | **Stuck**: switch to `learning-mentor` for help and ideas. | §9 |
| 9 | **Prompt templates**: the agent drives the MCP only when you prompt it, so every step offers a copyable prompt. | §8 |

## 3. Concepts

- **Project**: name, prefix (`TODO`), ID (`prj_…`), lifecycle status, optional idea note and deadline, linked repo folder.
- **Feature**: a capability described in one doc, `project-docs/features/<slug>.md` (what and why, requirements). Identified by its slug (`task-lists`). Its status is **derived** from its slices.
- **Slice**: one unit of work, small enough to build, commit and review in one go. Has an ID from the project prefix (`TODO-12`), belongs to one feature, and has instructions, acceptance criteria and a status. Slices are the cards on the board.
- **Review**: one review round of one slice by `project-mentor`, with a verdict and comments.
- **Development plan**: `project-docs/planning/development-plan.md`, the human-readable order of slices (milestones/phases), written by `project-mentor`.

## 4. The `project-docs/` folder

```
<repo>/
├── README.md                      # GitHub readme (may equal project-docs/README.md; not required)
└── project-docs/
    ├── README.md                  # ENTRY POINT: project intro, ProMan's main page for the project
    ├── .proman.json               # link manifest, written on connect (commit it)
    ├── overview/                  # vision, scope, personas, glossary
    ├── architecture/              # system design, tech stack, ADRs (adr-0001-*.md)
    ├── features/
    │   ├── README.md              # feature index
    │   └── task-lists.md          # one doc per feature
    ├── planning/
    │   └── development-plan.md    # slice breakdown and order
    ├── slices/
    │   └── TODO-12-reorder-lists.md
    └── reviews/
        └── TODO-12-review-1.md
```

### Feature doc (`features/<slug>.md`)
```yaml
---
title: Task lists
priority: high          # low | medium | high | urgent (optional)
due: 2027-01-15         # optional, feeds Deadlines
---
```
Body: problem, user stories, requirements, out of scope, open questions.

### Slice (`slices/<ID>-<slug>.md`)
```yaml
---
id: TODO-12
title: Drag to reorder lists
feature: task-lists     # slug of features/task-lists.md
status: todo            # backlog | todo | in_progress | in_review | changes_requested | done | dropped
priority: medium
order: 12               # position in the development plan (optional)
due: 2027-01-10         # optional
---
## Goal
## Instructions
## Acceptance criteria
- [ ] Lists can be dragged to a new position
- [ ] Order persists after reload
## Notes
```
ProMan shows acceptance-criteria progress (checked/total) on the card.

### Review (`reviews/<slice ID>-review-<n>.md`)
```yaml
---
slice: TODO-12
round: 1
verdict: changes_requested   # changes_requested | approved | commented
commit: 3f2a91c
date: 2027-01-08
---
## Summary
## Comments
- [ ] **must** `src/lists/reorder.ts:42`: index can go out of range when …
- [x] **should** `src/lists/List.tsx:10`: extract the drag handle …
- [ ] **nit** …
```
Unchecked = open, checked = resolved. A review is resolved when every `must`/`should` item is checked.

### Status writes
Files stay the source of truth. When status changes from the board, the slice page or the MCP, core rewrites the `status:` line in the slice file, then updates the database. The agent sees the same state in the repo as the user sees in the app.

## 5. Statuses

**Project lifecycle**

| Status | Meaning |
|---|---|
| `idea` | Captured; maybe an idea note only |
| `planning` | Docs, design and features being prepared |
| `ready` | Slices planned; ready for development |
| `in_development` | Slices being built |
| `in_review` | Feature-complete; final review and QA |
| `done` | Released |
| `maintenance` | Live; fixes and small improvements only |
| `on_hold` | Paused (remembers the previous status) |
| `archived` | Dropped or retired |

**Slice** (Kanban columns): `backlog → todo → in_progress → in_review → changes_requested ↔ in_review → done` (+ `dropped`, hidden from the board).

**Feature** (derived): *Not planned* (no slices) · *Planned* · *In progress* (any slice started) · *Done* (all slices done or dropped).

## 6. Connect handshake (answers 3a)

1. `proman_health`: MCP reachable, version, DB OK.
2. Find the project: from `project-docs/.proman.json` if present, else `proman_list_projects` and match name/prefix (ask if unsure).
3. Check `project-docs/README.md` exists; offer to scaffold if not.
4. `proman_link_project { project, localPath }`: app stores the absolute path, returns a manifest.
5. Agent writes `project-docs/.proman.json`.
6. `proman_verify_link`: app re-reads the folder and returns a checklist, which the agent reports.

Idempotent. Mismatches (manifest says A, request says B) are reported, never auto-fixed.

## 7. Architecture

Local-first, single user, runs on the developer's machine.

```
proman-mcp/ (pnpm monorepo, TypeScript)
├── apps/web          Next.js 16 (App Router): dashboard UI, server actions, user guide (/guide)
├── packages/core     domain logic, SQLite schema (Drizzle + libSQL), docs sync, file writes
├── packages/mcp      MCP server (stdio), thin layer over core
├── tools/screenshots demo data + Playwright screenshot pipeline for the guide
└── skills/           proman-mcp, project-mentor, learning-mentor
```

- **DB**: `~/.proman/proman.db` (override `PROMAN_DB`). Docs, features, slices and reviews tables are **derived** from files and rebuilt on sync, so schema changes can drop and re-sync them safely.
- **Sync**: reads `project-docs/**/*.md`, parses front-matter, upserts docs/features/slices/reviews, reports warnings (missing IDs, unknown feature, duplicate IDs, prefix mismatch).
- **UI**: Tailwind v4 themed from `DESIGN.md`; Inter + JetBrains Mono; lucide icons. Kanban uses native drag and drop plus a keyboard-accessible status menu.

### Screens
| Screen | Contents |
|---|---|
| Dashboard | Widgets: overview, slices in progress, deadlines, recent reviews, recently updated, projects by status, PR reviews (GitHub, later). Customize: show/hide/reorder/resize. |
| Projects | List with status filters; create. |
| Project › Overview | README or idea note, connection checklist, details, **next-step prompt**. |
| Project › Board | Kanban of slices; filter by feature; drag to change status. |
| Project › Features | Feature docs with derived status and slice progress. |
| Project › Docs | File tree + Markdown reader. |
| Slice page | Instructions and acceptance criteria, feature doc link, review rounds with open/resolved comments, status menu, **prompts** (start, request review, address review, I'm stuck). |
| Board (global) | All projects' slices, filter by project. |
| Deadlines | Projects, features and slices with due dates. |
| Prompts | Library of every prompt template, copyable. |
| Guide | User documentation (§10). |

### MCP tools
| Tool | Purpose |
|---|---|
| `proman_health` | Connection, version, tool list |
| `proman_list_projects` · `proman_get_project` · `proman_create_project` | Projects |
| `proman_set_project_status` | Lifecycle transitions |
| `proman_link_project` · `proman_verify_link` | Handshake (§6) |
| `proman_sync_docs` | Re-read `project-docs/` (docs, features, slices, reviews) |
| `proman_list_features` | Features with derived status and slice counts |
| `proman_list_slices` · `proman_get_slice` | Slices (filters: status, feature); slice detail with feature doc and reviews |
| `proman_next_slice_id` | Reserve the next `PREFIX-n` |
| `proman_set_slice_status` | Move a slice (writes the file) |

Reviews are written as files by the agent and picked up by `proman_sync_docs`.

## 8. Prompt templates (story 9)

A shared library in `packages/core` (so the app, the guide and the skills use the same text). Each template has an ID, a title, the step it belongs to, and variables (`{prefix}`, `{slice}`, `{feature}`).

| Step | Example |
|---|---|
| Connect | `/proman-mcp check initial setup for {prefix}` |
| Write docs | `/project-mentor prepare the project docs for {prefix} from this idea: …` |
| Plan slices | `/project-mentor make {prefix} ready for development: write the development plan and slices` |
| Start a slice | `/project-mentor start {slice}: read the slice and its feature doc, then guide me through the instructions` |
| Request review | `/project-mentor review {slice}: I've committed my work` |
| Address review | `/project-mentor I've fixed the review comments on {slice}; review again` |
| Stuck | `/learning-mentor I'm stuck on {slice}: …` |
| Push | `/project-mentor {slice} is approved; check everything is resolved and help me push` |

Shown as: a **Next step** card on the project page and a **Next steps** dashboard widget (chosen from connection, docs, slices and reviews), a status-aware **Prompts** card on the slice page, and a **Prompts** page. The agent gets the same suggestions from `proman_next_step`. (Board cards stay uncluttered; their prompts are one click away on the slice page.)

## 9. Skills (`skills/`)

| Skill | Role | Uses ProMan |
|---|---|---|
| `proman-mcp` | Everything needed to talk to the ProMan MCP: intent → tool table, handshake, sync, slices, statuses, report format. | Always |
| `project-mentor` | Senior software engineer, architect and product manager. Writes and organizes docs (story 4), plans features and slices (5), reviews committed code and writes review files (6), suggests pushing once resolved (7). | Only if connected; otherwise works on files alone |
| `learning-mentor` | Senior engineer as a mentor: explains, gives hints before answers, helps when stuck on a slice (8). | Optional (reads slice context if connected) |

Skills and their guide pages change together. The mentor skills are written from IDEA.md's instructions and build on the developer's earlier Tech Lead / Tutor versions (read-only source, low scaffolding, design-plan gate, 4-step loop).

## 10. User guide (`/guide`)

Built into the Next.js app as MDX pages; works offline; can be exported as a static site. A "Guide" link in the sidebar, plus "?" links from screens to their pages.

| Section | Pages |
|---|---|
| Getting started ✅ | What is ProMan · Install & run · Connect your agent · Install the skills · Your first project |
| Concepts | Projects & prefixes · Features, slices & reviews · Lifecycle statuses · The `project-docs/` folder · How syncing works · Where data lives |
| Using the app | Dashboard & widgets · Creating projects · Project page · Board & slices · Reviews · Prompts · Docs reader · Deadlines |
| Skills | proman-mcp · project-mentor · learning-mentor |
| Reference | MCP tools · File formats · Workflow: idea → done · Troubleshooting & FAQ |

Diagrams are inline SVG (light/dark): architecture, connect handshake, lifecycle, sync flow, slice workflow (plan → build → review → push), skills ↔ agent ↔ MCP. Screenshots come from `pnpm screenshots` (demo data, dark and light).

**Definition of done** for every feature: guide page written or updated, screenshots regenerated, diagrams adjusted.

## 11. Milestones

| # | Milestone | Scope | State |
|---|---|---|---|
| M0 | Foundation | Monorepo, design tokens, app shell, SQLite | ✅ |
| M1 | Projects & connect | Create/list, statuses, idea note, link/verify, MCP server, `proman-mcp` v0.1 | ✅ basic |
| M2 | Docs sync & dashboard | Parser, docs reader, Sync button, configurable widgets, deadlines | ✅ basic |
| M3 | Guide foundation | `/guide` shell, diagrams, screenshot pipeline, Getting started | ✅ |
| M4 | Slices & Kanban | Feature/slice model and parsing, file status writes, project board + global board, slice page, features tab with derived status, MCP slice tools, dashboard/deadlines on slices, demo data, guide updates | ✅ |
| M5 | Reviews | Review files, slice review rounds with open/resolved comments, review widget, status flow in_review ↔ changes_requested → done | ✅ |
| M6 | Prompts | Template library, Next-step card, slice prompt buttons, Prompts page | ✅ |
| M7 | Skills | `project-mentor` and `learning-mentor` v1, `proman-mcp` review pass, skill guide pages | ✅ |
| M8 | Guide complete | Concepts, Using the app, Reference sections; slice workflow + skills diagrams | ✅ |
| M9 | Manual mode (no agent needed) | Everything the agent does can be done in the app: project settings page (edit name, idea, deadline; link, re-link and unlink a local folder; write `.proman.json`; create the `project-docs/` skeleton; delete the project), new feature and new slice forms that write the Markdown files, a Markdown editor for any doc (with the stale-file guard), Next-step card offers the in-app way next to the prompt, `pnpm demo` creates demo projects in your own database, guide pages for the manual path | ✅ |
| **M10** | **Polish & integrations** | ⌘K palette, GitHub PR widget, `/impeccable` critique/audit pass | 🟡 in progress (palette + audit done; PR widget left) |
| **M11** | **Python backend & Docker** | FastAPI backend with MCP over HTTP, Next.js as API client, Docker Compose | ✅ done |

### Manual mode (M9)

ProMan must be fully usable without an agent or the MCP server. The MCP tools and the app call the same core functions, so every agent step has a UI equivalent:

| Agent step | In the app |
|---|---|
| `proman_link_project` + write `.proman.json` + `proman_verify_link` | Project → **Settings** → Local folder: Link (writes the manifest, shows the checklist), Unlink |
| project-mentor scaffolds `project-docs/` | Settings → **Create project-docs** (writes only missing files, never overwrites) |
| project-mentor writes a feature doc | Features tab → **New feature** |
| `proman_next_slice_id` + write slice file | Board → **New slice** (reserves the ID, writes the file, syncs) |
| Editing any doc | Docs reader → **Edit** / **New doc** (refuses if the file changed since the last sync) |
| `proman_set_slice_status`, `proman_set_review_comment`, `proman_sync_docs` | Already in the app (board, review checkboxes, Sync docs) |

The files stay the source of truth: every form writes Markdown into the repo, then syncs.

## 12. Progress log

- 2026-12-03 — M0–M2 scaffold: core, MCP (10 tools, verified over stdio), web app (dashboard, projects, project page, docs reader, features, deadlines).
- 2026-12-04 — M3: `/guide` with Getting started (5 pages), 4 SVG diagrams, screenshot pipeline (11 screens × dark/light), Guide link + contextual help. Initial commit `a6fe5d6`.
- 2026-12-04 — Plan revised for IDEA.md steps 5–9 (slices, Kanban, reviews, push, learning-mentor, prompt templates). Features no longer carry IDs/status; slices do.
- 2026-12-04 — M4: slices in `project-docs/slices/`, derived feature state, schema v2 migration (`PRAGMA user_version`), project + global Kanban (drag, keyboard menu, writes `status:` to the file), slice page, Features tab, MCP tools `proman_list_slices` / `get_slice` / `next_slice_id` / `set_slice_status` (14 tools), dashboard and deadlines on slices. Guide: walkthrough rewritten for slices, new *Board & slices* page, 3 new screenshots (14 × dark/light), sync diagram updated. proman-mcp skill v0.2. Next: M5 Reviews.
- 2026-12-04 — M5: review rounds in `project-docs/reviews/<slice>-review-<n>.md` (verdict, commit, `## Comments` checklist with must/should/nit), schema v3 `reviews` table rebuilt on sync, comment ticking from the app writes `[x]` to the file (with a stale-file check), Reviews section on the slice page, open-comment badge on board cards, Reviews dashboard widget. MCP: `proman_list_reviews`, `proman_set_review_comment`, reviews + next round in `proman_get_slice` (16 tools, v0.3.0). Guide: *Reviews* page, walkthrough step, `slice-review` screenshot. proman-mcp skill v0.3. Next: M6 Prompts.
- 2026-12-04 — M6: prompt library in core (`@proman/core/prompts`, 14 templates in 6 steps, `fillPrompt`, `suggestNextSteps`), copyable `PromptBox`, Prompts page (sidebar, project picker fills the prefix), Next step card on the project overview, Next steps dashboard widget, status-aware Prompts card on the slice page. MCP `proman_next_step` (17 tools, v0.4.0). Guide: *Prompts* page that renders the library itself, walkthrough note, `prompts` screenshot. proman-mcp skill v0.4. Next: M7 Skills.
- 2026-12-04 — M7: `project-mentor` v1 (your Tech Lead skill extended with the IDEA.md roles: write docs, plan slices, start with a design-plan gate, review → review files, re-review, ship; references for docs, slices, review, ProMan, handoff; `templates/instructions.md`), `learning-mentor` v1 (4-step loop kept, plus slice context, hint ladder, "teach me what this slice needs"), `proman-mcp` v1 review pass (fixed `slice` parameter name, ISO `dueBefore`, error reporting, project vs slice transitions). Verified: front-matter parses, every tool and reference file exists, files built from the templates sync with zero warnings. Guide: three skill pages, slice workflow diagram. Next: M8 Guide complete.
- 2026-12-04 — M8: guide complete. Concepts (projects & prefixes, features/slices/reviews, lifecycle statuses, the project-docs folder, how syncing works, where data lives), Using the app (dashboard & widgets, creating projects, the project page, syncing docs with the full warnings table, docs reader, features & deadlines), Reference (all 17 MCP tools with parameters, returns and common errors; workflow idea → done with the prompt for each step; troubleshooting & FAQ). New skills ↔ agent ↔ MCP diagram. Every guide page is now ready; a script checked that all `/guide` links and anchors resolve. Screenshots regenerated, typecheck and build pass. Next: M9 Polish & integrations.
- 2026-12-12 — M11: **Python FastAPI backend and Docker.** All domain logic moved from `packages/core` (Drizzle + libSQL) to `backend/proman` (Python 3.12, stdlib sqlite3, PyYAML), same schema and `PRAGMA user_version` migrations, so existing `~/.proman/proman.db` files open unchanged; a re-sync of the real DB gave identical rows. REST API under `/api` (OpenAPI at `/api/docs`); the MCP server (same 16 tools) is mounted in the same app at `/mcp`, streamable HTTP, stateless, JSON responses, Host/Origin limited to localhost; `proman-mcp-stdio` for stdio-only clients. `packages/mcp` removed; `packages/core` is now types, constants, prompts and a typed `fetch` client (`PROMAN_API_URL`). `docker-compose.yml`: `api` (mounts `~/.proman` and `PROMAN_PROJECTS_ROOT` at the same paths) and `web` (Next standalone build), both on 127.0.0.1, healthchecks, `PROMAN_TZ` for due dates. Screenshot pipeline runs the API in Docker. 11 pytest tests (`pnpm test:api`). Guide: Install & run, Connect your agent, Troubleshooting, Data, MCP tools reference and both architecture diagrams updated; README rewritten for Docker and HTTP MCP configs per agent. Version 0.5.0. Dropped from M10: drizzle-kit migrations (no Drizzle any more).
- 2026-12-04 — M10 (part 1): `/impeccable` audit and polish. Score **12/20 → 17/20** (a11y 2→3, perf 3, theming 3→4, responsive 1→3, anti-patterns 3→4); contrast findings 73 → 0 on 17 pages. **⌘K command palette** (projects, slices, guide pages, project actions such as sync / new slice, theme) plus shortcuts `/`, `C`, `G` then D/P/B/L/R/H. **Light / dark / system theme** switch, kept in localStorage and applied before paint. **Mobile nav drawer**, compact mobile header, skip link, `id="main"` on every page. Status colors became theme tokens (`--st-*`) with light values that pass AA; syntax colors too. 12px text floor, 62ch prose measure, danger button variant, New slice in the board toolbar, guide contents as a disclosure on mobile, sideways-scroll hint and focusable region for diagrams. Guide: new *Search & shortcuts* page, theme FAQ; palette screenshots; DESIGN.md updated. Left in M10: drizzle-kit migrations, GitHub PR widget.
- 2026-12-04 — M9: manual mode. ProMan no longer needs an agent: project **Settings** tab (rename, deadline, idea; link / change / unlink a folder with the manifest check; write `.proman.json`; **Create project-docs** writes only missing files; delete with typed prefix), **New feature** (also updates `features/README.md`), **New slice** (reserves the ID, writes the slice file, opens it), a Markdown **doc editor** (Edit / New doc / Edit file on slices) with the stale-file guard, keeping the user's text and offering *Overwrite the file*; forms submit without resetting so a refused save loses nothing. Next-step card shows a **No agent?** link per step. Core: `manual.ts` (`connectFolder`, `unlinkProject`, `scaffoldDocs`, `createFeature`, `createSlice`, `saveDoc`, `renameProject`, `writeManifest`). `pnpm demo` adds Demo: Todo App (DEMO) and Demo: Recipe Box (RECIPE) to the real database. Guide: new *Project settings* and *Without an agent* pages, two-ways diagram, updates across 10 pages, 3 new screenshots. Verified the whole flow in the browser on a scratch project. Next: M10.

## 13. Open questions
- GitHub PR widget: read via `gh` CLI or a personal token? (M10)
- Single user only, or multi-user later? (assumed single user)
