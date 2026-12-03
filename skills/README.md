# Skills

Agent skills developed alongside ProMan. Edit them here; link them into your agents so changes apply immediately. Each skill's user guide page is in the app at `/guide/skills/<name>`.

| Skill | Role | Needs ProMan |
|---|---|---|
| `proman-mcp/` | Everything an agent needs to talk to the ProMan MCP: intent → tool table, connect handshake, sync, slices, reviews, statuses, report format. | Yes |
| `project-mentor/` | Senior software engineer, architect and product manager (Tech Lead mode): idea → docs, docs → slices, design-plan gate, code review with review files, push. | No; syncs when connected |
| `learning-mentor/` | Senior engineer as a mentor: 4-step teaching loop and a hint ladder when stuck. Never writes the solution. | No; reads slice context when connected |

Install (symlink, so edits here are live):

```bash
for s in proman-mcp project-mentor learning-mentor; do ln -sfn "$PWD/skills/$s" ~/.claude/skills/$s; done
```
