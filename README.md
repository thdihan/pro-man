<div align="center">

# ProMan

**A local-first project manager for developers who build with AI agents.**

Plan in Markdown, track slices on a Kanban board, review code in rounds, and let your agent do the bookkeeping over MCP, or do all of it by hand in the app.

[![Version](https://img.shields.io/badge/version-0.5.0-5e6ad2?style=flat-square)](#release)
[![Status](https://img.shields.io/badge/status-pre--release-c08532?style=flat-square)](#roadmap)
[![Docker](https://img.shields.io/badge/Docker-compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![Python](https://img.shields.io/badge/Python-3.12-3776ab?style=flat-square&logo=python&logoColor=white)](https://www.python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![MCP](https://img.shields.io/badge/MCP-streamable%20HTTP-8b5cf6?style=flat-square)](https://modelcontextprotocol.io)

[Features](#features) · [Install](#install) · [Connect an agent](#connect-the-mcp-server-to-your-agent) · [Skills](#install-the-skills) · [Usage](#usage) · [Development](#development)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/guide/screens/dashboard-dark.jpg" />
  <img alt="ProMan dashboard with project counts, slices in progress and upcoming deadlines" src="apps/web/public/guide/screens/dashboard-light.jpg" width="100%" />
</picture>

</div>

---

## Why ProMan

AI agents write code fast, but the plan, the progress and the review history usually live in a chat that disappears. ProMan keeps all of it in **plain Markdown inside your repo** (`project-docs/`) and gives you a fast local dashboard on top:

- **Files are the source of truth.** Docs, slices and review rounds are Markdown with front-matter. Read them on GitHub, edit them in your editor, commit them with your code.
- **Agent-ready, not agent-dependent.** An MCP server and three agent skills let Claude Code, Codex, Gemini, Cursor, Antigravity and others drive the workflow. Every action also has a button in the app.
- **Local-first.** One SQLite file at `~/.proman/proman.db`. No account, no cloud, no telemetry.

## Features

| | |
|---|---|
| 🗂️ **Projects** | Idea → planning → in development → done, with deadlines, prefixes (`TODO-3`) and a linked repo folder. |
| 📄 **Docs reader & editor** | Renders `project-docs/` with syntax highlighting and diagrams; edit any doc with a stale-file guard. |
| 🧩 **Features & slices** | Break work into vertical slices with goals, scope, instructions and acceptance criteria. |
| 📋 **Kanban board** | Per project and across all projects. Drag a card and its status is written back to the slice file. |
| 🔍 **Code reviews** | Review rounds with `must` / `should` / `nit` comments, tracked until resolved. |
| 🧭 **Next step & prompts** | Always tells you what to do next, with a copyable prompt for your agent. |
| ⌘ **Command palette** | <kbd>⌘</kbd> <kbd>K</kbd> to jump to any project, slice or guide page, or run an action. |
| 📊 **Dashboard** | Configurable widgets: progress, slices in flight, deadlines, open reviews. |
| 🌗 **Light & dark** | Follows your system or pick one; works on mobile too. |
| 📘 **Built-in guide** | Step-by-step user guide with diagrams and screenshots at `/guide`. |

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/guide/screens/board-dark.jpg" />
        <img alt="Project Kanban board with slices grouped by status" src="apps/web/public/guide/screens/board-light.jpg" />
      </picture>
      <p align="center"><sub><b>Kanban board</b>: status changes are written to the slice file</sub></p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/guide/screens/slice-review-dark.jpg" />
        <img alt="Slice page with a review round and must, should and nit comments" src="apps/web/public/guide/screens/slice-review-light.jpg" />
      </picture>
      <p align="center"><sub><b>Review rounds</b>: comments tracked until resolved</sub></p>
    </td>
  </tr>
</table>

## How it fits together

```text
                     docker compose
 ┌──────────────┐  ┌────────────────────────────────────────────┐   ┌──────────────────────┐
 │  Your agent  │──┼─▶ api  :4318  (Python · FastAPI)            │   │  your-repo/          │
 │  + skills    │  │    ├─ /mcp   MCP server (streamable HTTP)  │   │  └─ project-docs/    │
 └──────────────┘  │    ├─ /api   REST API ─────────────── sync ─┼──▶│     ├─ README.md     │
                   │    └─ SQLite ~/.proman/proman.db (volume)  │   │     ├─ features/     │
 ┌──────────────┐  │          ▲                                 │   │     ├─ slices/       │
 │     You      │──┼─▶ web  :4317  (Next.js) ── HTTP ──┘        │   │     └─ reviews/      │
 └──────────────┘  └────────────────────────────────────────────┘   └──────────────────────┘
```

The API container mounts your repos folder **at the same absolute path** as on your machine, so paths you and your agent use work unchanged inside it.

| Part | What it is |
|---|---|
| [`backend`](backend) | Python 3.12 + FastAPI: domain logic, SQLite, docs sync, REST API at `/api` and the MCP server at `/mcp` |
| [`apps/web`](apps/web) | Next.js dashboard at <http://localhost:4317>, talks to the API over HTTP |
| [`packages/core`](packages/core) | Shared TypeScript types, constants, prompts and the typed API client |
| [`skills/`](skills) | Agent skills: `proman-mcp`, `project-mentor`, `learning-mentor` |
| [`tools/screenshots`](tools/screenshots) | Demo data and guide screenshot generator |

## Install

### Requirements

| Tool | Version | Check |
|---|---|---|
| [Docker](https://docs.docker.com/get-docker/) with Compose | Docker Desktop, OrbStack, Colima or Docker Engine | `docker compose version` |
| [Git](https://git-scm.com) | any recent | `git --version` |
| [Node.js](https://nodejs.org) + [pnpm](https://pnpm.io) *(optional)* | 22+ / 10+ | for `pnpm start`, `pnpm demo` and development |

### 1. Clone

```bash
git clone https://github.com/thdihan/pro-man.git
```

```bash
cd pro-man
```

### 2. Point ProMan at your repos

The API container sees one folder of repos, mounted at the same path as on your machine. The default is `~/Developer`. If your repos live elsewhere:

```bash
cp .env.example .env
```

and set `PROMAN_PROJECTS_ROOT` in `.env`. Only repos inside this folder can be linked.

### 3. Start

```bash
docker compose up -d --build
```

Or `pnpm start`, which does the same and passes your timezone to the app. Open **<http://localhost:4317>**. The database is created on first start at `~/.proman/proman.db`. Both ports are bound to `127.0.0.1` only.

| Command | |
|---|---|
| `pnpm start` / `docker compose up -d --build` | Start (and rebuild) |
| `pnpm stop` / `docker compose down` | Stop; data is kept |
| `pnpm logs` / `docker compose logs -f` | Follow logs |

### 4. (Optional) Load demo data

```bash
pnpm install && pnpm demo
```

With ProMan running, this adds **Demo: Todo App** (`DEMO`, with docs, slices and reviews) and **Demo: Recipe Box** (`RECIPE`, an idea for trying the manual setup). `pnpm demo --reset` replaces them.

### Configuration

Set these in `.env` (see [`.env.example`](.env.example)):

| Variable | Default | Purpose |
|---|---|---|
| `PROMAN_PROJECTS_ROOT` | `~/Developer` | Folder of repos mounted into the API container |
| `PROMAN_TZ` | `UTC` (`pnpm start` uses your system's) | Timezone for due dates |
| `PROMAN_UID` / `PROMAN_GID` | `0` | Linux: run the API as you so files it writes are yours |
| `PROMAN_WEB_PORT` / `PROMAN_API_PORT` | `4317` / `4318` | Published ports |

### Updating

```bash
git pull && docker compose up -d --build
```

Your data is kept; the API migrates the database on startup.

## Connect the MCP server to your agent

> [!NOTE]
> Optional. Without an agent you can link folders, write docs, create features and slices, and move cards from the app. See **Guide → Using ProMan without an agent**.

ProMan's MCP server runs inside the `api` container and speaks **streamable HTTP** at:

```text
http://localhost:4318/mcp
```

ProMan must be running (`docker compose ps`). Nothing to install in the agent; just give it the URL.

<details open>
<summary><b>Claude Code</b></summary>

```bash
claude mcp add --transport http proman --scope user http://localhost:4318/mcp
```

`--scope user` makes ProMan available in every repo. Check with `claude mcp list` (or `/mcp` in a session).
</details>

<details>
<summary><b>OpenAI Codex CLI</b></summary>

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.proman]
url = "http://localhost:4318/mcp"
```
</details>

<details>
<summary><b>Gemini CLI</b></summary>

```bash
gemini mcp add --transport http --scope user proman http://localhost:4318/mcp
```

Or in `~/.gemini/settings.json`: `"mcpServers": { "proman": { "httpUrl": "http://localhost:4318/mcp" } }`.
</details>

<details>
<summary><b>Cursor</b></summary>

Add to `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project):

```json
{
  "mcpServers": {
    "proman": { "url": "http://localhost:4318/mcp" }
  }
}
```
</details>

<details>
<summary><b>Antigravity</b></summary>

Agent panel → **…** → **MCP Servers** → **Manage MCP Servers** → **View raw config**, then add inside `mcpServers`:

```json
"proman": { "serverUrl": "http://localhost:4318/mcp" }
```
</details>

<details>
<summary><b>VS Code (GitHub Copilot agent mode)</b></summary>

Add to `.vscode/mcp.json` in your project:

```json
{
  "servers": {
    "proman": { "type": "http", "url": "http://localhost:4318/mcp" }
  }
}
```
</details>

<details>
<summary><b>Clients that only support stdio</b></summary>

Run the server inside the container:

```json
{
  "command": "docker",
  "args": ["compose", "-f", "/path/to/pro-man/docker-compose.yml", "exec", "-T", "api", "proman-mcp-stdio"]
}
```
</details>

**Test it.** Ask your agent: *"Call proman_health and show me the result."* You should see `"ok": true` and `"version": "0.5.0"`.

<details>
<summary>MCP tools (16)</summary>

| Area | Tools |
|---|---|
| Health | `proman_health` |
| Projects | `proman_list_projects` · `proman_get_project` · `proman_create_project` · `proman_set_project_status` |
| Connect | `proman_link_project` · `proman_verify_link` · `proman_sync_docs` |
| Features & slices | `proman_list_features` · `proman_list_slices` · `proman_get_slice` · `proman_next_slice_id` · `proman_set_slice_status` |
| Reviews | `proman_list_reviews` · `proman_set_review_comment` |
| Guidance | `proman_next_step` |
</details>

## Install the skills

Skills teach your agent the ProMan workflow so you can say *"sync the docs"* instead of naming tools.

| Skill | Role | Needs ProMan |
|---|---|---|
| [`proman-mcp`](skills/proman-mcp/SKILL.md) | Drives the MCP: connect a repo, sync, slices, reviews, statuses, deadlines | Yes |
| [`project-mentor`](skills/project-mentor/SKILL.md) | Tech lead: idea → docs (with SVG diagrams) → slices → design-plan gate → code review → push | No, syncs when connected |
| [`learning-mentor`](skills/learning-mentor/SKILL.md) | Mentor when you're stuck: hints and examples, never the finished solution | No |

Install them as **symlinks** so a `git pull` updates your agent immediately. Run these from your ProMan folder.

<details open>
<summary><b>Claude Code</b>: <code>~/.claude/skills/</code></summary>

```bash
mkdir -p ~/.claude/skills && for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.claude/skills/$s; done
```

Start a new session and type `/proman-mcp`.
</details>

<details>
<summary><b>OpenAI Codex CLI</b>: <code>~/.codex/skills/</code></summary>

```bash
mkdir -p ~/.codex/skills && for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.codex/skills/$s; done
```

Restart Codex; mention the skill by name (e.g. *"use project-mentor to plan the slices"*).
</details>

<details>
<summary><b>Gemini CLI</b>: <code>~/.gemini/skills/</code></summary>

```bash
mkdir -p ~/.gemini/skills && for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.gemini/skills/$s; done
```

Restart Gemini CLI and check with `/skills list`.
</details>

<details>
<summary><b>Cursor</b>: <code>~/.cursor/skills/</code></summary>

```bash
mkdir -p ~/.cursor/skills && for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.cursor/skills/$s; done
```
</details>

<details>
<summary><b>Antigravity</b>: <code>.agent/skills/</code> per workspace</summary>

From the root of each project you manage (replace the path with your ProMan folder):

```bash
mkdir -p .agent/skills && for s in proman-mcp project-mentor learning-mentor; do ln -sfn /path/to/pro-man/skills/$s .agent/skills/$s; done
```

Add `.agent/skills/` to that project's `.gitignore`; the links only exist on your machine.
</details>

<details>
<summary><b>Agents without skill support</b></summary>

Each skill is a self-contained folder with a `SKILL.md` entry point. Point the agent at it from your project's `AGENTS.md` (or equivalent rules file), for example:

```markdown
For project planning and reviews, follow /path/to/pro-man/skills/project-mentor/SKILL.md and the files it references.
```
</details>

> [!TIP]
> Skill folder locations change between agent releases. If a skill doesn't show up, check your agent's docs for where it loads `SKILL.md` skills from and link the same folders there.

## Usage

### With an agent

Open a project repo in your agent and go from idea to shipped code:

```text
/proman-mcp check initial setup
/project-mentor prepare the project docs for TODO from this idea: a todo app with shared lists
/project-mentor make TODO ready for development
/project-mentor start TODO-1
/project-mentor review TODO-1: I've committed my work
/project-mentor I've fixed the review comments on TODO-1; review again
/project-mentor TODO-1 is approved; help me push
```

Every prompt is also on the **Prompts** page and on each project's **Next step** card.

### Without an agent

1. **New project** in the app → open **Settings** → link your repo folder.
2. **Create project-docs** writes the skeleton; **New feature** and **New slice** write the Markdown files.
3. Drag cards on the **Board**; edit any doc in the built-in editor.

### Docs convention

```text
your-repo/project-docs/
├── README.md                     # entry point (front-matter: name, prefix)
├── .proman.json                  # link to the ProMan project (commit it)
├── features/<slug>.md            # one per feature
├── slices/<PREFIX>-<n>-<slug>.md # board cards
├── reviews/<slice>-review-<n>.md # review rounds
└── diagrams/<slug>.svg           # diagrams referenced from docs
```

Full spec: [skills/proman-mcp/references/docs-convention.md](skills/proman-mcp/references/docs-convention.md).

### Keyboard shortcuts

| Keys | Action |
|---|---|
| <kbd>⌘</kbd> <kbd>K</kbd> / <kbd>Ctrl</kbd> <kbd>K</kbd> | Command palette |
| <kbd>/</kbd> | Search |
| <kbd>C</kbd> | New project |
| <kbd>G</kbd> then <kbd>D</kbd> / <kbd>P</kbd> / <kbd>B</kbd> / <kbd>L</kbd> / <kbd>R</kbd> / <kbd>H</kbd> | Dashboard / Projects / Board / Deadlines / Prompts / Guide |

## Development

```bash
pnpm start         # both containers (web :4317, api :4318)
pnpm test:api      # backend tests (pytest, in Docker)
pnpm typecheck     # TypeScript packages
pnpm demo          # demo projects in your database
pnpm screenshots   # regenerate guide screenshots (throwaway DB, API in Docker)
```

For a hot-reloading UI, run only the API in Docker and the web app locally:

```bash
docker compose up -d api && pnpm install && pnpm dev
```

The backend runs without Docker too: `cd backend && uv run proman-api` (Python 3.12+). Interactive API docs are at <http://localhost:4318/api/docs>.

<details>
<summary><b>Add a dashboard widget</b></summary>

Write an async component and add one entry to `WIDGETS` in [`apps/web/src/widgets/registry.tsx`](apps/web/src/widgets/registry.tsx). Users toggle, reorder and resize widgets via **Customize**; the layout is saved in the `settings` table.
</details>

<details>
<summary><b>Add a guide page</b></summary>

Create `apps/web/src/app/guide/<path>/page.mdx` and set `ready: true` for it in [`apps/web/src/lib/guide-nav.ts`](apps/web/src/lib/guide-nav.ts). Available components: `Steps`/`Step`, `Callout`, `Result`, `Screenshot`, `Figure`, `Kbd`, and the diagrams in [`apps/web/src/components/guide/diagrams.tsx`](apps/web/src/components/guide/diagrams.tsx).

After any UI change, run `pnpm screenshots` (uses your installed Google Chrome and a throwaway demo database). Add new shots in [`tools/screenshots/src/run.ts`](tools/screenshots/src/run.ts) and reference them as `<Screenshot name="..." />`.
</details>

Project docs for contributors: [PLAN.md](PLAN.md) (plan and progress log) · [DESIGN.md](DESIGN.md) (UI design system) · [skills/README.md](skills/README.md).

## Roadmap

| Milestone | Scope | State |
|---|---|---|
| M0–M3 | Foundation, projects & connect, docs sync & dashboard, guide | ✅ |
| M4 | Slices & Kanban | ✅ |
| M5 | Reviews | ✅ |
| M6 | Prompts & next step | ✅ |
| M7 | Skills: `project-mentor`, `learning-mentor` | ✅ |
| M8 | Complete user guide | ✅ |
| M9 | Manual mode (no agent needed) | ✅ |
| M10 | Polish & integrations: ⌘K palette and UI audit ✅, GitHub PR widget | 🟡 in progress |
| M11 | Python FastAPI backend, MCP over HTTP, Docker Compose | ✅ |

## Release

| | |
|---|---|
| **Version** | 0.5.0 (reported by `proman_health`) |
| **Channel** | Pre-release, no tagged releases yet |
| **Platforms** | Developed and tested on macOS with Colima; runs anywhere Docker Compose does |
| **Changelog** | Progress log in [PLAN.md](PLAN.md) |

## Developer

Designed and built by **[@thdihan](https://github.com/thdihan)**.

Found a bug or have an idea? [Open an issue](https://github.com/thdihan/pro-man/issues).

## License

No license has been chosen yet, so all rights are reserved by the author for now.

<div align="center">
<br />
<sub>Built with Next.js, FastAPI, SQLite and the Model Context Protocol.</sub>
</div>
