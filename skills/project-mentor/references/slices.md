# Planning features into slices

A **slice** is one vertical, end-to-end unit of work: small enough to build, commit and review in one sitting (roughly half a day to two days), and it leaves the app working.

## Slicing rules

- **Vertical, not horizontal.** "Create a list (table + API + button + test)" is a slice; "all database tables" is not.
- **Walking skeleton first.** Slice 1 of a new project gets something trivial running end to end (repo, build, deploy/run, one route, one test).
- **Then risk and dependencies.** Next come the slices other slices depend on, and the ones most likely to change the design.
- **Every slice belongs to exactly one feature** (`feature: <slug>` must match `features/<slug>.md`).
- **3–5 acceptance criteria**, each a checkbox a reviewer can verify by reading code or running the app. Avoid "works well"; prefer "Deleting a list shows an Undo toast for 10 seconds".
- **Name constraints explicitly**: rules from `instructions.md` that apply (validation, tenant isolation, error format, accessibility).
- **Split anything that needs more than ~5 instruction steps** or touches more than one feature.
- IDs are `<PREFIX>-<n>`, never reused. With ProMan, reserve each with `proman_next_slice_id`; without it, use the highest number found in `slices/` + 1.

## Slice file — `slices/<ID>-<slug>.md`

```markdown
---
id: TODO-3
title: Drag to reorder lists
feature: task-lists
status: todo            # backlog | todo | in_progress | in_review | changes_requested | done | dropped
priority: high          # low | medium | high | urgent
order: 3                # position in the development plan
due: 2027-01-20         # optional
---

# Drag to reorder lists

## Goal
Users can drag lists into a new order that persists.

## Scope & boundaries
- In: list order in the sidebar, persistence, keyboard alternative
- Out: reordering tasks inside a list (TODO-9)

## Instructions
1. Add a `position` column to lists (migration)
2. Expose an endpoint that saves the new order in one request
3. Make the sidebar sortable with pointer events and arrow-key fallback
4. Test: order survives reload; keyboard reorder works

## Acceptance criteria
- [ ] Lists can be dragged to a new position
- [ ] Order persists after reload
- [ ] Keyboard users can move a list with the arrow keys
- [ ] Saving the order is a single request

## Constraints
- Follow the API error format in instructions.md
```

Instructions describe *what* to do in order, not the code. The first slices of a feature are `todo`; later or optional ones `backlog`.

## Development plan — `planning/development-plan.md`

```markdown
# Development plan

## Milestones
1. **Walking skeleton** — TODO-1
2. **Core lists** — TODO-2 … TODO-4
3. **Reminders** — TODO-5, TODO-6

## Slices in build order

| Slice | Feature | Status |
|---|---|---|
| [TODO-1 Project skeleton](../slices/TODO-1-project-skeleton.md) | [setup](../features/setup.md) | todo |
| [TODO-2 Create and rename lists](../slices/TODO-2-create-and-rename-lists.md) | [task-lists](../features/task-lists.md) | todo |

## Risks
- Risk, and the slice that retires it
```

Keep the status column roughly current when you touch slices, but the slice files are the source of truth.
