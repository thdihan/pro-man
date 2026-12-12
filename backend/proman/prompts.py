"""Prompt templates and next-step suggestions. Wording is kept identical to packages/core/src/prompts.ts,
which the web app uses to show the same prompts."""

import re
from typing import Any

PROMPTS: list[dict[str, str]] = [
    {"id": "connect", "title": "Connect this repo", "text": "/proman-mcp check initial setup for {prefix}"},
    {"id": "sync", "title": "Sync docs", "text": "/proman-mcp sync docs for {prefix}"},
    {"id": "write-docs", "title": "Write the project docs", "text": "/project-mentor prepare the project docs for {prefix} from this idea: …"},
    {"id": "review-docs", "title": "Check the docs are ready", "text": "/project-mentor review the docs of {prefix} and tell me what is missing before development"},
    {"id": "plan-slices", "title": "Plan the slices", "text": "/project-mentor make {prefix} ready for development: write the development plan and slices"},
    {"id": "add-slice", "title": "Add a slice", "text": "/project-mentor add a slice to {feature} in {prefix}: …"},
    {"id": "next-slice", "title": "What should I work on?", "text": "/proman-mcp what should I work on next in {prefix}?"},
    {"id": "start-slice", "title": "Start a slice", "text": "/project-mentor start {slice}: read the slice and its feature doc, then guide me through the instructions"},
    {"id": "request-review", "title": "Request a review", "text": "/project-mentor review {slice}: I've committed my work"},
    {"id": "address-review", "title": "Review my fixes", "text": "/project-mentor I've fixed the review comments on {slice}; review again"},
    {"id": "push", "title": "Push approved work", "text": "/project-mentor {slice} is approved; check everything is resolved and help me push"},
    {"id": "project-status", "title": "Move the project forward", "text": "/proman-mcp {prefix} is finished with this phase; suggest the next project status and set it if I agree"},
    {"id": "stuck", "title": "I'm stuck", "text": "/learning-mentor I'm stuck on {slice}: …"},
    {"id": "learn-slice", "title": "Teach me what this slice needs", "text": "/learning-mentor teach me what I need to know to build {slice}, step by step"},
]


def get_prompt(pid: str) -> dict[str, str]:
    for p in PROMPTS:
        if p["id"] == pid:
            return p
    raise KeyError(f'Unknown prompt "{pid}"')


def fill_prompt(text: str, vars: dict[str, str | None]) -> str:
    """Fills {prefix}, {slice}, {feature}; missing variables are left as written."""
    return re.sub(r"\{(prefix|slice|feature)\}", lambda m: vars.get(m.group(1)) or m.group(0), text)


def suggest_next_steps(s: dict[str, Any], limit: int = 3) -> list[dict[str, Any]]:
    """What to ask the agent next, most important first: connection, docs, then slices
    (changes requested → in review → in progress → to do → backlog), then shipping."""
    out: list[dict[str, Any]] = []

    def add(prompt_id: str, reason: str, sl: dict[str, Any] | None = None) -> None:
        key = sl["key"] if sl else None
        if any(o["promptId"] == prompt_id and o.get("slice") == key for o in out):
            return
        t = get_prompt(prompt_id)
        step = {
            "promptId": prompt_id,
            "title": t["title"],
            "reason": reason,
            "prompt": fill_prompt(t["text"], {"prefix": s["prefix"], "slice": key, "feature": sl["featureSlug"] if sl else None}),
        }
        if key:
            step["slice"] = key
        out.append(step)

    def by(status: str) -> list[dict[str, Any]]:
        return sorted((x for x in s["slices"] if x["status"] == status), key=lambda x: x["order"])

    if s["status"] in ("archived", "on_hold"):
        return out
    open_ = [x for x in s["slices"] if x["status"] not in ("done", "dropped")]
    if s["status"] in ("done", "maintenance") and not open_:
        add("plan-slices", "The project is finished. When there's new work, plan it as slices.")
        add("add-slice", "Or add a single slice for a fix.")
        return out[:limit]
    if not s["linked"]:
        add("connect", "This project isn't linked to a folder yet. Open the repo in your agent and connect it.")
        add("write-docs", "Then turn the idea into docs.")
        return out[:limit]
    if not s["synced"] or not s["hasReadme"]:
        add("write-docs", "The repo is linked but has no project docs yet.")
        add("sync", "If the docs already exist, sync them.")
        return out[:limit]
    if not s["slices"]:
        add("review-docs", "Docs are in. Check nothing important is missing.")
        add("plan-slices", "Then break the work into slices for the board.")
        return out[:limit]

    for x in by("changes_requested"):
        add("address-review", f"{x['key']} has review comments to fix. When they're fixed, ask for the next round.", x)
    for x in by("in_review"):
        r = x.get("review")
        if r and r["verdict"] == "approved" and r["blocking"] == 0:
            add("push", f"{x['key']} is approved.", x)
        else:
            add("request-review", f"{x['key']} is waiting for review.", x)
    for x in by("in_progress"):
        add("request-review", f"When {x['key']} is built and committed, ask for a review.", x)
    in_progress = by("in_progress")
    if in_progress:
        add("stuck", f"Stuck on {in_progress[0]['key']}? Ask learning-mentor.", in_progress[0])
    nxt = (by("todo") or by("backlog") or [None])[0]
    if nxt:
        add("start-slice", f"{nxt['key']} is next on the board.", nxt)
    live = [x for x in s["slices"] if x["status"] != "dropped"]
    if live and all(x["status"] == "done" for x in live):
        add("project-status", "Every slice is done.")
        add("plan-slices", "Or plan the next round of slices.")
    return out[:limit]


def project_next_steps(project: str, limit: int = 3) -> list[dict[str, Any]]:
    from .projects import get_project
    from .slices import list_slices
    from .sync import get_doc

    p = get_project(project)
    slices = list_slices(project_id=p["id"])
    return suggest_next_steps(
        {
            "prefix": p["prefix"],
            "status": p["status"],
            "linked": bool(p["localPath"]),
            "synced": bool(p["lastSyncedAt"]),
            "hasReadme": get_doc(p["id"], "README.md") is not None,
            "slices": [
                {
                    "key": x["key"],
                    "title": x["title"],
                    "status": x["status"],
                    "order": x["sortOrder"] if x["sortOrder"] is not None else x["seq"],
                    "featureSlug": x["featureSlug"],
                    "review": {"verdict": x["review"]["verdict"], "blocking": x["review"]["blocking"]} if x["review"] else None,
                }
                for x in slices
            ],
        },
        limit,
    )
