# Skills

Agent skills developed alongside ProMan. Edit them here; link them into your agents so changes apply immediately.

| Skill | Purpose |
|---|---|
| `proman-mcp/` | How agents use the ProMan MCP (connect, sync, status, features) |
| `project-mentor/` | Turns ideas into dev-ready docs in `project-docs/` (works without ProMan) |
| `learning-mentor/` | Learning guidance (works without ProMan) |

Install (symlink, so edits here are live):

```bash
for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.claude/skills/$s; done
```
