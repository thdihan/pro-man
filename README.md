# ProMan

Local-first project manager for a developer working with AI agents: a dashboard web app, an MCP server for agents, and agent skills. See [PLAN.md](PLAN.md) for the full plan and [DESIGN.md](DESIGN.md) for the UI system.

```
apps/web        Next.js dashboard (http://localhost:4317)
packages/core   domain logic, SQLite schema (Drizzle + libSQL), docs sync
packages/mcp    MCP server (stdio) — tools for agents
skills/         proman-mcp, project-mentor, learning-mentor
design/         awesome-design-md reference collection
```

## Run

```bash
pnpm install
```

```bash
pnpm dev
```

Data lives in `~/.proman/proman.db` (override with `PROMAN_DB=/path/to.db`). The web app and MCP server share it.

## Try it with demo data

```bash
pnpm demo
```

Adds two projects to your database: **Demo: Todo App** (`DEMO`, linked to `~/.proman/demo/todo-app` with docs, slices and reviews) and **Demo: Recipe Box** (`RECIPE`, an idea with an empty folder for trying the manual setup). `pnpm demo --reset` replaces them; `--dir <path>` puts the files elsewhere.

## Without an agent

The agent and MCP server are optional. A project's **Settings** tab links a folder, writes `.proman.json` and creates the `project-docs/` skeleton; **New feature**, **New slice** and the doc editor write the Markdown files for you. See `/guide/app/manual`.

## Connect the MCP server to an agent

Claude Code (user scope, available in every repo):

```bash
claude mcp add proman --scope user -- node /Users/theunknowndev/Developer/Projects/proman-mcp/packages/mcp/bin/proman-mcp.js
```

Any other MCP client (Antigravity, Cursor, …):

```json
{
  "mcpServers": {
    "proman": {
      "command": "node",
      "args": ["/Users/theunknowndev/Developer/Projects/proman-mcp/packages/mcp/bin/proman-mcp.js"]
    }
  }
}
```

Then link the skills (see [skills/README.md](skills/README.md)) and, inside a project repo, ask the agent: `/proman-mcp check initial setup`.

## MCP tools

`proman_health` · `proman_list_projects` · `proman_get_project` · `proman_create_project` · `proman_set_project_status` · `proman_link_project` · `proman_verify_link` · `proman_sync_docs` · `proman_list_features` · `proman_list_slices` · `proman_get_slice` · `proman_next_slice_id` · `proman_set_slice_status` · `proman_list_reviews` · `proman_set_review_comment` · `proman_next_step`

## Docs convention

Each project repo keeps its docs in `project-docs/` (entry point `project-docs/README.md`, features in `project-docs/features/<slug>.md`, slices (board cards) in `project-docs/slices/<PREFIX>-<n>-<slug>.md`, review rounds in `project-docs/reviews/<slice>-review-<n>.md`, all with front-matter). Details: [skills/proman-mcp/references/docs-convention.md](skills/proman-mcp/references/docs-convention.md).

## Adding a dashboard widget

Write an async component and add one entry to `WIDGETS` in [apps/web/src/widgets/registry.tsx](apps/web/src/widgets/registry.tsx). Users toggle, reorder and resize widgets via **Customize**; the layout is saved in the `settings` table.

## User guide

The in-app guide lives at [http://localhost:4317/guide](http://localhost:4317/guide); its pages are MDX files under `apps/web/src/app/guide/`.

- **Add a page:** create `apps/web/src/app/guide/<path>/page.mdx` and set `ready: true` for it in [apps/web/src/lib/guide-nav.ts](apps/web/src/lib/guide-nav.ts). Components available in every page: `Steps`/`Step`, `Callout`, `Result`, `Screenshot`, `Figure`, `Kbd` and the diagrams in [apps/web/src/components/guide/diagrams.tsx](apps/web/src/components/guide/diagrams.tsx).
- **Regenerate screenshots** after any UI change (uses your installed Google Chrome and a throwaway demo database; your real data is untouched):

```bash
pnpm screenshots
```

Add a new shot to the list in [tools/screenshots/src/run.ts](tools/screenshots/src/run.ts), then reference it as `<Screenshot name="..." />`.
