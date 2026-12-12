---
name: proman-mcp
description: Use ProMan (the local project manager) through its MCP server. Trigger on "/proman-mcp", "proman", "check initial setup", "connect/link this project", "sync docs/project", "set project status", "next slice id", "move TODO-3 to …", "open reviews", or any request to read or update a project, feature, slice, status or deadline in ProMan. Covers the connect handshake, doc sync, project and slice status changes, reviews, so the user never needs to remember tool names.
---

# ProMan MCP

ProMan tracks the user's projects (lifecycle status, features, slices on a Kanban board, deadlines) and shows their Markdown docs. It runs locally. This skill tells you which MCP tool to call for each request and how to report the result.

> Version **v1**, matching ProMan v0.5.0 (MCP over HTTP at `http://localhost:4318/mcp`, served by `backend/proman`). `proman_health` returns the live tool list; trust it over this file if they differ.
>
> Tools: `proman_health`, `proman_list_projects`, `proman_get_project`, `proman_create_project`, `proman_set_project_status`, `proman_link_project`, `proman_verify_link`, `proman_sync_docs`, `proman_list_features`, `proman_list_slices`, `proman_get_slice`, `proman_next_slice_id`, `proman_set_slice_status`, `proman_list_reviews`, `proman_set_review_comment`, `proman_next_step`. Every tool that takes `project` accepts the id (`prj_…`) or the prefix (`TODO`); slice keys (`TODO-3`) are case-insensitive.

## Ground rules

1. **Docs live in the repo, not in ProMan.** Write/edit Markdown in `<repo>/project-docs/`; ProMan only reads it on sync. Never try to store doc content via the MCP.
2. **Check before acting.** First call in a session: `proman_health`. If it fails, tell the user ProMan is not reachable (is it running? `docker compose up -d` in the ProMan folder starts it; is the MCP server configured at `http://localhost:4318/mcp`?) and stop — do not invent results. Linking needs the repo inside the folder ProMan's container can see (`PROMAN_PROJECTS_ROOT`, default `~/Developer`); on "Folder not found", say so.
3. **Never auto-fix mismatches.** If `project-docs/.proman.json` and the app disagree about the project, report both and ask.
4. **Confirm destructive or lifecycle-skipping changes** (archive, unlink, jumping more than one status forward).
5. **Report tool errors as they are.** A failed call returns a plain message (e.g. "No slice TODO-9 in TODO. Sync docs if you just created it."); show it and follow its advice rather than retrying blindly.
6. Report results with the checklist format below: short, ✅/⚠️/❌ per line, ending with a one-line next step.

## Intent → procedure

| User says | Do |
|---|---|
| "check initial setup", "connect this project", "link" | **Connect handshake** below |
| "sync docs", "sync project" | Verify link → `proman_sync_docs { project }` → report counts (docs, features, slices, reviews) and every warning |
| "create project X" | `proman_create_project { name, prefix, idea? }`; ask for the prefix if not given (2–8 characters: a letter, then letters or digits; unique) |
| "move the project to planning / ready / …" | `proman_set_project_status { project, status }` |
| "list my projects", "what's ongoing" | `proman_list_projects { status? }` |
| "new feature …" | Write `project-docs/features/<slug>.md` (title, priority, due — no id/status) → `proman_sync_docs` |
| "add a slice …" | `proman_next_slice_id { project }` → write `project-docs/slices/<ID>-<slug>.md` (see convention) → `proman_sync_docs` |
| "move TODO-3 to in review", "mark TODO-4 done" | `proman_set_slice_status { project, slice, status }`. It rewrites the file's front-matter and the database together; don't also edit `status:` by hand |
| "what should I work on next?", "what now?" | `proman_next_step { project }` → present the first suggestion's reason and offer to do it; mention the alternatives briefly |
| "what am I working on", "board" | `proman_list_slices { project?, status? }` |
| "what does TODO-3 need", "show TODO-3" | `proman_get_slice { project, slice }`: slice file, feature doc, sibling slices, review rounds with comments |
| "features", "how far is X" | `proman_list_features { project }` (state is derived from slices) |
| "deadlines", "due this week" | `proman_list_slices { dueBefore: "<ISO date>" }` (e.g. today + 7 days) |
| "open reviews", "what do I need to fix" | `proman_list_reviews { project?, openOnly: true }` → for detail, `proman_get_slice` (its `reviews[].comments`) |
| "I fixed the comment about X" | Find it in `proman_get_slice` → `proman_set_review_comment { project, slice, round, index, resolved: true }` |
| writing a review (project-mentor) | `proman_get_slice` → write `nextReview.file` in the review format (see convention) → `proman_sync_docs` → `proman_set_slice_status` to `changes_requested` or `done` |

Prompts that start with `/project-mentor` (start, review, plan) or `/learning-mentor` belong to those skills; they use the tools above at the steps they describe.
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
   ✅ MCP connected (ProMan v0.4.0)
   ✅ Project: Todo App (TODO · prj_8f2k)
   ✅ Linked: ~/Developer/todo-app
   ✅ project-docs/README.md found
   ⚠️ slices/ is empty — ask project-mentor to plan the slices
   → Ready.
   ```

## Statuses

Project: `idea → planning → ready → in_development → in_review → done → maintenance`; side states `on_hold`, `archived`.
Slice: `backlog → todo → in_progress → in_review → done`, with `changes_requested` (review found issues → back to `in_progress`) and `dropped`. Change it with `proman_set_slice_status`.
Feature: no status of its own; derived from its slices (`not_planned`, `planned`, `in_progress`, `done`).

Typical transitions (always ask before changing a **project** status):
- Project: docs being written → `planning`; docs and slices ready → `ready`; first slice started → `in_development`; every slice done → `in_review` or `done`.
- Slice: started → `in_progress`; committed and handed to project-mentor → `in_review`; review has open `must`/`should` → `changes_requested`; approved with none open → `done`.

## Reviews

One file per round: `project-docs/reviews/<slice>-review-<n>.md` with `slice`, `round`, `verdict` (`changes_requested | approved | commented`), `commit`, `date` front-matter, a `## Summary`, and a `## Comments` checklist where each item is ``- [ ] **must|should|nit** `file:line`: text``. Checked = resolved. A review is resolved when no `must`/`should` item is open. Each round is a new file; earlier rounds' comments may be ticked when fixed (`proman_set_review_comment`) but never reworded.

## Prompts

The app shows the user copyable prompts for each step (Prompts page, Next step card, slice page). They start with `/proman-mcp`, `/project-mentor` or `/learning-mentor` and contain a slice ID or prefix. When a prompt arrives that way, the IDs in it are exact: use them directly.

## Working with other skills

`project-mentor` and `learning-mentor` must work without ProMan. When they finish writing docs they may call this skill's **sync** procedure — only if `proman_health` succeeds. Otherwise they finish normally and say "ProMan not connected; docs saved locally".

See `references/docs-convention.md` for the folder layout and front-matter schema.
