# project-docs convention

```
<repo>/project-docs/
├── README.md          # entry point; shown as the project's main page in ProMan
├── .proman.json       # link manifest (commit it)
├── overview/          # vision, scope, personas, glossary
├── architecture/      # system design, stack, ADRs (adr-0001-<slug>.md)
├── features/
│   ├── README.md      # index of features
│   └── <slug>.md      # one per feature: what and why
├── planning/
│   └── development-plan.md   # slices in build order, linking to slice files
├── slices/
│   └── <PREFIX>-<n>-<slug>.md  # one per slice: a card on the board
└── reviews/
    └── <PREFIX>-<n>-review-<round>.md  # one per review round of a slice
```

## Feature front-matter

The file name is the feature's slug (`features/task-lists.md` → `task-lists`). Features carry no id or status; their state comes from their slices.

```yaml
---
title: Task lists
priority: high        # optional: low | medium | high | urgent
due: 2027-01-15       # optional, ISO date
---
```

## Slice file

```markdown
---
id: TODO-3            # required, from proman_next_slice_id
title: Drag to reorder lists
feature: task-lists   # slug of a doc in features/
status: todo          # backlog | todo | in_progress | in_review | changes_requested | done | dropped
priority: high        # low | medium | high | urgent (default medium)
order: 3              # optional, position within a column
due: 2027-01-15       # optional
---

# Drag to reorder lists

## Goal
One or two sentences: what the user can do when this is done.

## Instructions
1. Concrete steps, in order

## Acceptance criteria
- [ ] Testable statement; ProMan counts these checkboxes
```

## Review file

```markdown
---
slice: TODO-3
round: 1                     # 1, 2, … one file per round; never rewrite an earlier round
verdict: changes_requested   # changes_requested | approved | commented
commit: 3f2a91c              # commit reviewed
date: 2027-01-08
---

# TODO-3 review, round 1

## Summary
What was reviewed and the overall verdict, in two or three sentences.

## Comments
- [ ] **must** `src/lists/reorder.ts:42`: index can go out of range when the list is empty
- [ ] **should** `src/lists/List.tsx:10`: extract the drag handle into its own component
- [ ] **nit**: rename `idx` to `position`
```

Only checklist items under `## Comments` count; checked = resolved. Severity: `must` blocks approval, `should` is expected before merging, `nit` is optional (no severity = `should`). A review is resolved when no `must`/`should` item is open. Indented lines under an item continue it.

## README.md front-matter (optional)

```yaml
---
name: Todo App
prefix: TODO
---
```

Rules: one slice per file, small enough to build, commit and review in one go; IDs never reused; links between docs are relative paths; ProMan ignores files outside `project-docs/`.
