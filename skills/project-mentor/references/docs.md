# Writing the project docs

Goal: a doc set a new developer (or another agent) can build from without asking you anything. Plain Markdown, relative links, no tool required.

## Layout

```
project-docs/
├── README.md                 # entry point: what, why, status, links to everything
├── overview/
│   ├── vision.md             # problem, users, goals, non-goals, success measures
│   └── glossary.md           # only if the domain has its own words
├── architecture/
│   ├── stack.md              # layers, choices and why, data model sketch
│   └── adr-0001-<slug>.md    # one per real decision (choice between options)
├── features/
│   ├── README.md             # index: one line per feature
│   └── <slug>.md             # one per feature: what and why, user stories
├── planning/                 # written in mode 2 (development-plan.md)
├── slices/                   # written in mode 2
└── reviews/                  # written in mode 4
```

Slugs are lowercase-kebab (`task-lists`, `offline-sync`). Keep one topic per file; link instead of repeating.

## Turning input into docs

1. **Inventory.** List every fact in the input under: problem, users, goals, constraints, stack, features, non-functional needs (performance, offline, security, accessibility), open questions.
2. **Fill gaps sensibly.** For a one-liner, propose a lean v1: 3–6 features, a boring, well-supported stack that fits the developer's existing projects (check other repos/manifests if visible), and explicit non-goals. Mark each assumption in *Open questions* so it can be challenged.
3. **Organize, don't copy.** If notes exist (root README, scattered .md files, an `ideas.txt`), move their content into the structure and leave a pointer behind only if something else links to the old file.
4. **Feature boundaries.** A feature is a user-visible capability with its own value ("Share a list"), not a layer ("Database"). Cross-cutting work (auth, CI, design system) can be a feature if it is real work.

## Templates

### README.md

```markdown
---
name: Todo App
prefix: TODO
---

# Todo App

One-sentence pitch.

## Why
Two or three sentences on the problem and who has it.

## Goals
- Measurable goal
- Measurable goal

## Docs
- [Vision & scope](overview/vision.md)
- [Tech stack](architecture/stack.md)
- [Features](features/README.md)
- [Development plan](planning/development-plan.md)

## Status
Where the project is, in one or two lines.
```

### overview/vision.md

```markdown
# Vision & scope

## Problem
## Users
## Goals (v1)
## Non-goals (v1)
## Success measures
## Open questions
- Assumption made, and what would change if it's wrong
```

### architecture/stack.md

```markdown
# Tech stack

| Layer | Choice | Why |
|---|---|---|

## Data model
Main entities and relationships (a short list or a code block of types).

## Cross-cutting
Auth, errors, logging, testing, deployment — one line each.
```

### architecture/adr-NNNN-<slug>.md

```markdown
# ADR-0001: <decision>

**Status:** proposed | accepted | superseded by ADR-000N

## Context
## Options considered
## Decision
## Consequences
```

### features/<slug>.md

```markdown
---
title: Task lists
priority: high        # low | medium | high | urgent
due: 2027-01-15       # optional
---

# Task lists

What the feature does and why it matters, in a short paragraph.

## User stories
- As a <user> I can <action> so that <value>.

## Rules & edge cases
## Out of scope
## Open questions
```

Feature docs have **no** `id` or `status`: progress is tracked on slices.

### features/README.md

```markdown
# Features

- [Task lists](task-lists.md): create, rename, reorder and delete lists
```

## Quality bar before you finish

- Every feature has user stories and at least one edge case.
- The stack names versions where it matters and says why for each choice.
- No contradictions between docs (e.g. "offline-first" in vision but no local storage in stack).
- Open questions are real questions, not filler.
