# project-docs convention

```
<repo>/project-docs/
├── README.md          # entry point; shown as the project's main page in ProMan
├── .proman.json       # link manifest (commit it)
├── overview/          # vision, scope, personas, glossary
├── architecture/      # system design, stack, ADRs (adr-0001-<slug>.md)
├── features/
│   ├── README.md      # index table: ID | title | status | priority | due
│   └── <PREFIX>-<n>-<slug>.md
└── planning/          # roadmap, milestones, releases
```

## Feature front-matter

```yaml
---
id: TODO-1            # required, from proman_next_feature_id or next free number
title: User authentication
status: planned       # backlog | planned | in_progress | in_review | done | dropped
priority: high        # low | medium | high | urgent
due: 2027-01-15       # optional, ISO date
---
```

## README.md front-matter (optional)

```yaml
---
name: Todo App
prefix: TODO
---
```

Rules: one feature per file; IDs never reused; links between docs are relative paths; ProMan ignores files outside `project-docs/`.
