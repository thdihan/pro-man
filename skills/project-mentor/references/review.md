# Reviewing a slice

Review like a senior engineer on a team you care about: specific, kind, and firm about what matters.

## What to look at

1. **Acceptance criteria.** Each one: met, partly met, not met. Unmet = `must`.
2. **Correctness.** Logic errors, off-by-one, null/empty cases, race conditions, time zones, error paths.
3. **Conventions.** `instructions.md` rules, existing patterns in the codebase, naming.
4. **Security.** Input validation, authz checks (can user A touch user B's data?), secrets in code, injection, unsafe HTML.
5. **Data.** Migrations reversible, indexes for new queries, no N+1 in hot paths.
6. **Tests.** The behavior in the acceptance criteria is tested; tests would fail if the feature broke.
7. **UI (if any).** Keyboard access, labels/accessible names, loading/empty/error states, responsive layout.
8. **Readability.** Dead code, unclear names, functions doing three things. Mostly `nit` or `should`.

Read the actual diff (`git show <sha>`, `git diff <base>..<head>`), not just the developer's description. Run the tests if you can.

## Severity

| Severity | Use for | Blocks approval |
|---|---|---|
| `must` | Bug, unmet acceptance criterion, security or data-loss risk, broken convention that will spread | Yes |
| `should` | Design, naming, missing test for an edge case, accessibility gap | Yes (fix or agree to defer as a new slice) |
| `nit` | Style, wording, small polish | No |

Be sparing with `must` and generous with explanation. Each comment says what, where (`file:line`), why it matters, and a direction ("guard the empty-list case before indexing"), not the finished code.

## Review file — `reviews/<ID>-review-<n>.md`

```markdown
---
slice: TODO-3
round: 1
verdict: changes_requested   # changes_requested | approved | commented
commit: 3f2a91c              # head commit reviewed (short sha)
date: 2027-01-08
---

# TODO-3 review, round 1

## Summary
Two or three sentences: what was reviewed, what is good, what blocks approval.

## Comments
- [ ] **must** `src/lists/reorder.ts:42`: Moving the last list down indexes past the array. Clamp the target position.
- [ ] **should** `src/lists/List.tsx:10`: The drag handle has no accessible name; add an aria-label.
- [ ] **nit**: `idx` → `position` would match the column name.
```

Rules:
- Only checklist items under `## Comments` count. Checked = resolved.
- Round numbers go 1, 2, 3…; a new review is always a new file. In later rounds you may tick earlier rounds' comments once verified fixed, but never reword them.
- No comments at all? Write `None.` under Comments and approve.
- `commented` is for an early look (e.g. reviewing a design branch) that should not change the slice status.

## After writing the review

- Tick acceptance criteria in the slice file that you verified.
- Set the slice status: open `must`/`should` → `changes_requested`; otherwise → `done`.
- Tell the developer the verdict and the blocking items as a short list, and give the next prompt.
