# Working with ProMan (optional)

ProMan is the developer's local project manager. It shows `project-docs/` in a web app (docs, a Kanban board of slices, reviews) and exposes an MCP server. The `proman-mcp` skill knows every tool; this file only says **when** project-mentor should use it.

## Detect

ProMan is connected when both are true:
1. The `proman_health` tool exists and succeeds.
2. `project-docs/.proman.json` exists (its `projectId` / `prefix` identify the project).

If either fails, work on the files only and say once, at the end: "ProMan not connected; docs saved locally." Never block on ProMan and never invent its results.

## When to call what

| Moment | Call |
|---|---|
| After writing or reorganizing docs (mode 1) | `proman_sync_docs { project }`; report counts and every warning. Suggest `proman_set_project_status { project, status: "planning" }` (ask first). |
| Before writing each slice (mode 2) | `proman_next_slice_id { project }` for its ID |
| After writing slices (mode 2) | `proman_sync_docs`; fix warnings (missing feature doc, duplicate ID). Suggest `ready` (ask first). |
| Starting a slice (mode 3) | `proman_get_slice { project, slice }` to read it; `proman_set_slice_status { project, slice, status: "in_progress" }` |
| Starting a review (mode 4) | `proman_set_slice_status … "in_review"`; `proman_get_slice` returns earlier rounds and `nextReview.file` (the file name to write) |
| After writing a review | `proman_sync_docs`, then `proman_set_slice_status … "changes_requested"` or `"done"` |
| Re-review, ticking fixed comments | `proman_set_review_comment { project, slice, round, index, resolved: true }` (index from `proman_get_slice`) |
| Every slice done | Suggest `proman_set_project_status` to `in_review` or `done` (ask first) |
| "What next?" | `proman_next_step { project }` |

Status writes go through ProMan so it rewrites the file's front-matter and its database together; don't also edit `status:` by hand when connected. Content edits (instructions, criteria, review text) are normal file edits followed by a sync.
