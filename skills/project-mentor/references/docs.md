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
├── diagrams/                 # SVG diagrams referenced from the docs (see Diagrams)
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

## Diagrams

Draw a diagram when a picture explains it faster than prose: system context and components (`architecture/stack.md`), the data model, a request or data flow, a state machine (e.g. an order's statuses), a user flow. Skip it for anything a short list says just as well. One to three diagrams per doc set is typical.

**Where and how**
- Write each diagram as a hand-authored SVG file in `project-docs/diagrams/<slug>.svg` (lowercase-kebab, e.g. `system-context.svg`, `task-states.svg`).
- Embed it with a relative Markdown image and a caption line, so it renders on GitHub, in editors and in ProMan:
  ```markdown
  ![System context: the browser talks to the API, which owns the Postgres database](../diagrams/system-context.svg)

  *The API is the only thing that touches the database.*
  ```
- The alt text says what the diagram shows, not "diagram".
- Never paste `<svg>` inline in Markdown: most renderers (including ProMan) drop raw HTML.

**SVG rules** (so it renders everywhere and stays diff-able)
- Root: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H" width="W" height="H" role="img">` with a `<title>` and `<desc>` as the first children. Keep W ≤ 880.
- Self-contained: no `<script>`, no event attributes, no `<foreignObject>`, no external fonts, images or links. Inline attributes or one `<style>` block only.
- Opaque light background (`<rect width="100%" height="100%" fill="#ffffff"/>`) so it reads on dark viewers too; dark text (`#1f2328`), grey lines (`#57606a`), one accent (`#4f5bc4`) for the thing that matters. Text contrast ≥ 4.5:1.
- `font-family="system-ui, -apple-system, Segoe UI, sans-serif"`, 13–14px labels, 12px minimum; leave ≥ 12px padding inside boxes and check every label fits its box (estimate ~7.5px per character at 13px).
- Boxes: `rect` with `rx="6"`; arrows: `line`/`path` with a `marker-end` arrowhead defined in `<defs>`; label each arrow with what flows along it.
- Lay out left-to-right or top-to-bottom on a grid (multiples of 8); no crossing arrows if a reorder avoids it.

**Template**
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 160" width="560" height="160" role="img" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="13">
  <title>System context</title>
  <desc>The browser calls the API over HTTPS; the API reads and writes Postgres.</desc>
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#57606a"/></marker></defs>
  <rect width="100%" height="100%" fill="#ffffff"/>
  <rect x="24" y="56" width="120" height="48" rx="6" fill="#f6f8fa" stroke="#57606a"/>
  <text x="84" y="85" text-anchor="middle" fill="#1f2328">Browser</text>
  <rect x="220" y="56" width="120" height="48" rx="6" fill="#eef0fc" stroke="#4f5bc4"/>
  <text x="280" y="85" text-anchor="middle" fill="#1f2328" font-weight="600">API</text>
  <rect x="416" y="56" width="120" height="48" rx="6" fill="#f6f8fa" stroke="#57606a"/>
  <text x="476" y="85" text-anchor="middle" fill="#1f2328">Postgres</text>
  <line x1="144" y1="80" x2="216" y2="80" stroke="#57606a" marker-end="url(#arrow)"/>
  <text x="180" y="72" text-anchor="middle" fill="#57606a" font-size="12">HTTPS</text>
  <line x1="340" y1="80" x2="412" y2="80" stroke="#57606a" marker-end="url(#arrow)"/>
  <text x="376" y="72" text-anchor="middle" fill="#57606a" font-size="12">SQL</text>
</svg>
```

When the design changes, update the SVG in the same edit as the prose; a stale diagram is worse than none.

## Quality bar before you finish

- Every feature has user stories and at least one edge case.
- The stack names versions where it matters and says why for each choice.
- No contradictions between docs (e.g. "offline-first" in vision but no local storage in stack).
- Open questions are real questions, not filler.
- Every diagram is referenced from a doc, has meaningful alt text, and matches the prose.
