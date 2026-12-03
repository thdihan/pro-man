# ProMan — Project Plan

> Single source of truth for building ProMan (project manager web app + MCP server + agent skills).
> Sources: `IDEA.md` (user story, steps 1–4 complete, step 5 cut off) + decisions/proposals made during setup.
> Items marked **[PROPOSAL]** are suggestions awaiting confirmation. Items marked **[MISSING]** must be filled from the original plan.

---

## 1. Vision

A local-first, dashboard-based project manager for a solo developer who works with AI coding agents (Claude Code, Antigravity, …).
- The **web app** tracks projects through their lifecycle and renders project docs.
- The **MCP server** lets agents connect a local project folder to a ProMan project, sync docs, and change status.
- **Skills** teach agents how to work: `proman-mcp` (how to use ProMan), `project-mentor` (turn ideas into dev-ready docs), `learning-mentor`.
- Docs always live as plain Markdown in the project repo. ProMan is a viewer/index on top — everything must stay usable without it.

## 2. User story (from IDEA.md)

### Step 1 — Dashboard
Overview of: total projects, ongoing, done, in idea; features/slices of recently active projects in progress; important deadlines (project or feature); recent PR reviews.
**Must be highly configurable and open to new widgets later** → widget-based dashboard (see §6).

### Step 2 — Create a project
- Fields: **Name**, **Prefix** (for feature/slice IDs, e.g. `TODO` → `TODO-12`), **unique project ID**.
- Description starts empty. Opening the project shows the initial idea if one was written (this is the idea phase).
- Lifecycle statuses — see §4.

### Step 3 — Connect local project
- User creates the local project structure (manually or via agent), then asks the agent to sync.
- Agent runs a systematic check: MCP connection → find project in app → link it to the local folder → confirm everything is ready.
- (a) Confirmation process → decided in §5.
- (b) Dedicated `proman-mcp` skill, triggered by plain requests like `/proman-mcp check initial setup`. User never has to remember tool names.

### Step 4 — Project docs via `project-mentor`
- Input: anything from a one-line idea to full specs/multiple docs.
- Skill acts as senior software engineer + architect + product manager; organizes everything into industry-standard docs.
- **Fully independent of ProMan**: writes Markdown into the docs folder; works for people without the MCP.
- Only if the MCP is connected: calls ProMan to sync docs and may move status (e.g. → Planning).
- App: docs folder `README.md` = project introduction / primary view; all other docs readable; **"Sync docs" button** (re-sync any time). No AI in the app for now — just Markdown parsing and preview.

### Step 5 — **[MISSING]**
IDEA.md ends at: *"I will then ask the project-mentor skill to …"*. Paste the remainder of the plan (steps 5+, tech stack, milestones) here.

## 3. Docs folder convention **[PROPOSAL]**

Folder name: **`project-docs/`** (visible, self-explanatory, no clash with a generic `docs/` used for public docs or site generators).

```
<repo>/
├── README.md                  # GitHub readme (may equal project-docs/README.md, not required)
└── project-docs/
    ├── README.md              # ENTRY POINT — project intro shown as primary view in ProMan
    ├── .proman.json           # link manifest (written by agent on connect; safe to commit)
    ├── overview/              # vision, scope, personas, glossary
    ├── architecture/          # system design, tech stack, ADRs (adr-0001-*.md)
    ├── features/
    │   ├── README.md          # feature index (table: ID, title, status, priority, due)
    │   └── TODO-1-user-auth.md
    └── planning/              # roadmap, milestones, release plan
```

Feature doc front-matter (parsed by ProMan, readable by humans):
```yaml
---
id: TODO-1
title: User authentication
status: planned        # backlog | planned | in-progress | in-review | done | dropped
priority: high         # low | medium | high | urgent
due: 2027-01-15        # optional — feeds the dashboard "deadlines" widget
---
```

## 4. Project lifecycle statuses **[PROPOSAL]**

| Status | Meaning |
|---|---|
| `idea` | Captured; maybe an initial idea note only |
| `planning` | Shaping design, features, docs, dev plan |
| `ready` | Docs complete, ready for development |
| `in_development` | Active development |
| `in_review` | Feature-complete; testing / QA / PR review |
| `done` | Released / shipped |
| `maintenance` | Live, only fixes and small improvements |
| `on_hold` | Paused (side state — remembers the previous status) |
| `archived` | Dropped or retired |

Feature/slice statuses: `backlog → planned → in_progress → in_review → done` (+ `dropped`).

## 5. Connect / sync confirmation process **[PROPOSAL]** (answers 3a)

Two-sided handshake so both the repo and the app agree on the link:

1. `proman_health` — MCP reachable, app version, DB OK.
2. `proman_find_project` — by project ID or prefix (or list and let the user pick).
3. Agent inspects the local folder: `project-docs/README.md` exists? (if not, offer to scaffold).
4. `proman_link_project { projectId, localPath }` — app stores the absolute path, validates it, returns a link token.
5. Agent writes `project-docs/.proman.json` `{ projectId, prefix, linkedAt, server }`.
6. `proman_verify_link` — app re-reads the folder and returns a checklist; agent reports it:

```
✅ MCP connected (ProMan v0.1.0)
✅ Project found: Todo App (TODO, id prj_8f2k…)
✅ Local folder linked: ~/Developer/todo-app
✅ project-docs/README.md found
⚠️ features/ empty — run project-mentor to generate feature docs
→ Ready.
```

Re-running the check is idempotent. Mismatch (manifest says project A, app says B) is reported, never auto-fixed.

## 6. Architecture **[PROPOSAL]**

Local-first, single user, runs on the developer machine (so the app can read linked folders for "Sync docs" without an agent).

```
proman-mcp/ (pnpm monorepo, TypeScript)
├── apps/web          Next.js (App Router) — dashboard UI + REST API routes + user guide (/guide, §9)
├── packages/core     domain logic, DB schema (Drizzle + SQLite), doc parser/sync
├── packages/mcp      MCP server (@modelcontextprotocol/sdk), stdio + Streamable HTTP
└── skills/           agent skills (see §8)
```

- **DB**: SQLite (`~/.proman/proman.db`) via Drizzle ORM. Both the web app and MCP server use `packages/core`, so logic lives in one place.
- **Doc sync**: core reads `<localPath>/project-docs/**/*.md`, parses front-matter (gray-matter) and stores rendered-ready content + hash. Triggered by MCP `proman_sync_docs` or the UI button. Markdown rendered with remark/rehype (GFM, code highlighting, Mermaid later).
- **Dashboard**: widget registry — each widget = `{ id, title, defaultSize, component, dataLoader }`. Layout per user saved in DB; drag/resize via `react-grid-layout`. New widgets = register one module.
- **PR reviews widget**: GitHub via `gh`/token, read-only, later milestone.
- **UI**: Tailwind CSS v4 + shadcn/ui primitives themed with `DESIGN.md` tokens; Inter + JetBrains Mono; lucide icons.

### MCP tools (initial set)
| Tool | Purpose |
|---|---|
| `proman_health` | Connection + version check |
| `proman_list_projects` / `proman_get_project` | Find projects |
| `proman_create_project` | Name, prefix, optional idea |
| `proman_link_project` / `proman_verify_link` | Handshake (§5) |
| `proman_sync_docs` | Re-read `project-docs/` into the app |
| `proman_set_project_status` | Lifecycle transitions |
| `proman_list_features` / `proman_update_feature` | Feature status, due dates |
| `proman_next_feature_id` | Reserve next `PREFIX-n` |

## 7. Design

- Chosen base: **Linear-style** design language from awesome-design-md → `DESIGN.md` (adapted for an app dashboard). Full collection vendored at `design/awesome-design-md/` for reference.
- Why: built for project/issue tracking — dense, calm dark surfaces, one accent, status-chip palette, keyboard-first. Matches a developer dashboard far better than marketing-led systems.
- Impeccable installed (`.claude/skills/impeccable`, `.agent/skills/impeccable`). Next: `/impeccable init` → `PRODUCT.md`; use `critique`, `audit`, `polish` on each screen.

## 8. Skills (`skills/`)

Each skill has a matching page in the user guide (§9).

| Skill | State | Notes |
|---|---|---|
| `proman-mcp` | Built from scratch (draft) | Guideline for agents to use ProMan; tool names finalized as MCP is built |
| `project-mentor` | Awaiting original files | Revised alongside the app; must work without ProMan |
| `learning-mentor` | Awaiting original files | Revised alongside the app |

Install for use: symlink `skills/<name>` into `~/.claude/skills/` (and Antigravity's skills dir) so edits here apply immediately.

## 9. User guide (documentation site)

New users need detailed docs for the app, the MCP server and the skills. The guide is part of the product, not an afterthought.

**Where:** a documentation section built into the Next.js app at **`/guide`** (MDX pages, React components). It ships with the app and works offline. The same pages can also be exported as a static site and hosted for people who haven't installed ProMan yet. (`/guide`, not `/docs`, so it isn't confused with a project's synced docs.)

**Access:** a "Guide" link in the app sidebar, plus a contextual "?" link on each screen that opens the matching guide page (e.g. the Sync button links to *Syncing docs*).

### Contents
| Section | Pages |
|---|---|
| Getting started | What ProMan is · Install & run · Connect the MCP server (Claude Code, Antigravity, other clients) · Install the skills · Your first project in 10 minutes |
| Concepts | Projects, prefixes and feature IDs · Lifecycle statuses · The `project-docs/` convention · How syncing works · Where data lives |
| Using the app | Dashboard and customizing widgets · Creating a project and the idea note · Project page and connection checklist · Syncing docs · Docs reader · Features · Deadlines · Settings |
| Skills | `proman-mcp` (triggers, every request it handles, sample conversations) · `project-mentor` (inputs from one line to full specs, what it produces, with/without ProMan) · `learning-mentor` |
| MCP reference | One page per tool: purpose, arguments, example request/response, errors |
| Workflows | End to end: idea → planning → ready → development → done · Adding a feature · Re-syncing after doc edits · Moving a project between machines |
| Troubleshooting & FAQ | MCP not reachable · Link mismatch · Sync warnings · Resetting the database |

### Diagrams (inline SVG React components, light/dark aware)
- System architecture: web app, MCP server, core, SQLite, local repo, agent
- Connect handshake (sequence diagram for §5)
- Project lifecycle state diagram (§4)
- Docs sync flow: `project-docs/` → parser → features/docs → UI
- How skills, agent and MCP interact (project-mentor → files → proman-mcp → sync)

### Screenshots
- Generated by a Playwright script (`scripts/screenshots`) against a seeded demo database, so they can be regenerated whenever the UI changes. Dark and light versions, stored in `apps/web/public/guide/`.
- Annotated where useful (numbered callouts drawn as SVG overlays, not baked into the image).

### Rules
- **Definition of done** for every feature: its guide page is written or updated, with screenshots regenerated and diagrams adjusted if behaviour changed.
- Skill files and their guide pages change together: a change to a skill updates its guide page in the same commit.
- Written for a new user: task-first headings, numbered steps, copyable commands, an expected result after each step.

## 10. Milestones **[PROPOSAL]**

1. **M0 Foundation** — monorepo, design tokens, app shell (sidebar, top bar), SQLite schema.
2. **M1 Projects** — CRUD, prefix/ID, statuses, idea note, project page.
3. **M2 MCP + connect** — MCP server, handshake (§5), `proman-mcp` skill v1.
4. **M3 Docs sync** — parser, docs viewer, Sync button, features from front-matter.
5. **M4 Dashboard** — widget registry, stats, in-progress features, deadlines, configurable layout.
6. **M5 Integrations** — GitHub PR reviews widget, mentor-skill ↔ MCP polish.
7. **M6 User guide** — `/guide` shell (MDX, sidebar, contextual help links), SVG diagram components, Playwright screenshot pipeline, all sections in §9 complete. Pages for M0–M5 features are written as each one lands; M6 finishes and reviews the whole guide.

## 11. Progress

- 2026-12-03 — **M0 scaffold done**: pnpm monorepo; `packages/core` (schema, projects, link/verify, docs sync, dashboard queries); `packages/mcp` (10 tools, verified end-to-end over stdio); `apps/web` (dashboard with configurable widgets, projects list/create, project overview + idea note + connection checklist, docs reader with Sync button, features, deadlines). Also covers most of M1–M4 at a basic level.
- 2026-12-04 — **Guide started (M6)**: `/guide` shell in apps/web (MDX, sidebar with planned pages marked Soon, prev/next, copyable code blocks, steps/callouts/result blocks); 4 SVG diagrams (architecture, connect handshake, lifecycle, docs sync); screenshot pipeline `pnpm screenshots` (demo repos + demo DB, Playwright on installed Chrome, 11 screens × dark/light); Getting started section written (5 pages); Guide link in sidebar + contextual help on the project page.
- Next: drizzle-kit migrations, project edit/delete UI, ⌘K palette, drag-resize dashboard grid, GitHub PR widget (M5), `/impeccable critique` pass on each screen, guide pages for Concepts, Using the app, Skills and MCP reference (M6).

## 12. Open questions
- Remainder of the original plan (step 5+). 
- Confirm stack (§6), docs folder name (§3), statuses (§4).
- Single user only, or multi-user later? (affects auth/DB choice)
