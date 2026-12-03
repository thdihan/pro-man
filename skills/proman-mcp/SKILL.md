---
name: proman-mcp
description: Use ProMan (the local project manager) through its MCP server. Trigger on "/proman-mcp", "proman", "check initial setup", "connect/link this project", "sync docs/project", "set project status", "next feature id", or any request to read or update a project, feature, status or deadline in ProMan. Covers the connect handshake, doc sync, status changes and feature tracking, so the user never needs to remember tool names.
---

# ProMan MCP

ProMan tracks the user's projects (lifecycle status, features, deadlines) and shows their Markdown docs. It runs locally. This skill tells you which MCP tool to call for each request and how to report the result.

> Status: **v0.1** — matches the tools implemented in `packages/mcp`. `proman_health` returns the live tool list; trust it over this file if they differ.
>
> Tools: `proman_health`, `proman_list_projects`, `proman_get_project`, `proman_create_project`, `proman_set_project_status`, `proman_link_project`, `proman_verify_link`, `proman_sync_docs`, `proman_list_features`, `proman_next_feature_id`. Every tool that takes `project` accepts the id (`prj_…`) or the prefix (`TODO`).

## Ground rules

1. **Docs live in the repo, not in ProMan.** Write/edit Markdown in `<repo>/project-docs/`; ProMan only reads it on sync. Never try to store doc content via the MCP.
2. **Check before acting.** First call in a session: `proman_health`. If it fails, tell the user ProMan is not reachable (is the app running? is the MCP configured?) and stop — do not invent results.
3. **Never auto-fix mismatches.** If `project-docs/.proman.json` and the app disagree about the project, report both and ask.
4. **Confirm destructive or lifecycle-skipping changes** (archive, unlink, jumping more than one status forward).
5. Report results with the checklist format below — short, ✅/⚠️/❌ per line, ending with a one-line next step.

## Intent → procedure

| User says | Do |
|---|---|
| "check initial setup", "connect this project", "link" | **Connect handshake** below |
| "sync docs", "sync project" | Verify link → `proman_sync_docs { project }` → report counts (docs, features, warnings) |
| "create project X" | `proman_create_project { name, prefix, idea? }` — ask for prefix if not given (2–6 uppercase letters) |
| "move to planning / ready / …" | `proman_set_project_status { project, status }` |
| "new feature …" | `proman_next_feature_id { project }` → create `project-docs/features/<ID>-<slug>.md` with front-matter → `proman_sync_docs` |
| "what's in progress / deadlines" | `proman_list_features { project?, status?, dueBefore? }` |
| "status of project" | `proman_get_project { project }` |

Find the project ID from `project-docs/.proman.json` when present; otherwise `proman_list_projects` and match by name/prefix, asking if ambiguous.

## Connect handshake

1. `proman_health` → ❌ stop if unreachable.
2. Read `project-docs/.proman.json` if it exists.
   - Exists → `proman_get_project { project }`; go to step 5.
   - Missing → `proman_list_projects`; pick the matching project, or ask the user (offer `proman_create_project`).
3. Check `project-docs/README.md` exists. If not, offer to scaffold the folder (see references/docs-convention.md) — create files only after the user agrees.
4. `proman_link_project { project, localPath: <absolute repo root> }` — it returns a `manifest`; write it to `project-docs/.proman.json`:
   ```json
   { "projectId": "prj_…", "prefix": "TODO", "linkedAt": "<ISO date>", "server": "proman" }
   ```
5. `proman_verify_link { project }` and report:
   ```
   ✅ MCP connected (ProMan v0.1.0)
   ✅ Project: Todo App (TODO · prj_8f2k)
   ✅ Linked: ~/Developer/todo-app
   ✅ project-docs/README.md found
   ⚠️ features/ is empty — ask project-mentor to write feature docs
   → Ready.
   ```

## Statuses

Project: `idea → planning → ready → in_development → in_review → done → maintenance`; side states `on_hold`, `archived`.
Feature: `backlog → planned → in_progress → in_review → done` (+ `dropped`). Feature status lives in the feature doc's front-matter; edit the file, then sync.

Typical transitions agents make:
- project-mentor starts organizing docs → `planning`
- docs complete and reviewed → `ready` (ask first)
- first feature moves to `in_progress` → `in_development`

## Working with other skills

`project-mentor` and `learning-mentor` must work without ProMan. When they finish writing docs they may call this skill's **sync** procedure — only if `proman_health` succeeds. Otherwise they finish normally and say "ProMan not connected; docs saved locally".

See `references/docs-convention.md` for the folder layout and front-matter schema.
