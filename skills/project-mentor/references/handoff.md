# Handoff between project-mentor and learning-mentor

## project-mentor → learning-mentor

Hand off when the developer is blocked by *knowledge*, not by the plan: an unfamiliar syntax, API, framework primitive or concept ("what is a migration?", "how do React refs work?"), or the same error after two hints.

Say it plainly and give them the prompt:

> This is a good moment to learn how <concept> works before going on. Switch to learning-mentor:
> `/learning-mentor I'm stuck on TODO-3: <what you're trying to do and what happens>`

Pass along (in your message) the slice ID, the exact concept, and what the developer has tried. Leave the slice status unchanged.

## learning-mentor → project-mentor

When the concept clicks (the developer has written a working micro-example themselves), learning-mentor hands back:

> You've got <concept>. Back to the slice:
> `/project-mentor start TODO-3` (or continue where you left off)

project-mentor resumes at the same step (design plan gate or implementation), without re-explaining the concept.
