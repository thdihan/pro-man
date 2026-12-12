"""ProMan's MCP server: the tools agents use to work with projects, slices and reviews.

Served over streamable HTTP at /mcp by the API (proman.main), or over stdio with `proman-mcp-stdio`
for clients that can only launch a local process.
"""

import functools
import json
from collections.abc import Callable
from typing import Any, Literal

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import Field

from . import VERSION, db
from .constants import PROJECT_STATUSES, SLICE_STATUSES
from .errors import ProManError
from .projects import create_project, get_project, link_project, list_projects, set_project_status, verify_link
from .prompts import project_next_steps
from .reviews import list_reviews, set_review_comment
from .slices import get_slice, list_features, list_slices, next_slice_id, set_slice_status
from .sync import list_docs, sync_docs

ProjectStatus = Literal["idea", "planning", "ready", "in_development", "in_review", "done", "maintenance", "on_hold", "archived"]
SliceStatus = Literal["backlog", "todo", "in_progress", "in_review", "changes_requested", "done", "dropped"]
assert list(ProjectStatus.__args__) == PROJECT_STATUSES and list(SliceStatus.__args__) == SLICE_STATUSES  # type: ignore[attr-defined]

ProjectRef = Field(description="Project id (prj_…) or prefix (e.g. TODO)")

mcp = MCPServer(
    "proman",
    instructions="ProMan: a local-first project manager. Call proman_health first in every session.",
    version=VERSION,
)

# Agents reach the server on localhost only; other Host/Origin headers are refused (DNS rebinding).
TRANSPORT_SECURITY = TransportSecuritySettings(
    enable_dns_rebinding_protection=True,
    allowed_hosts=["localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*", "[::1]:*"],
    allowed_origins=["http://localhost:*", "http://127.0.0.1:*"],
)


def http_app():
    """The streamable-HTTP app (serves /mcp). Stateless JSON responses: no sessions to keep."""
    return mcp.streamable_http_app(stateless_http=True, json_response=True, transport_security=TRANSPORT_SECURITY)

def tool(description: str | None = None) -> Callable[[Callable[..., str]], Callable[..., str]]:
    """Registers a tool; ProMan's own errors reach the agent as readable tool errors, not as a crash."""

    def register(fn: Callable[..., str]) -> Callable[..., str]:
        @functools.wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> str:
            try:
                return fn(*args, **kwargs)
            except ProManError as e:
                raise ToolError(e.message) from e

        mcp.tool(description=description)(wrapper)
        return fn

    return register


TOOLS = [
    "proman_health", "proman_list_projects", "proman_get_project", "proman_create_project", "proman_set_project_status",
    "proman_link_project", "proman_verify_link", "proman_sync_docs", "proman_list_features", "proman_list_slices",
    "proman_get_slice", "proman_next_slice_id", "proman_set_slice_status", "proman_list_reviews",
    "proman_set_review_comment", "proman_next_step",
]


def _json(data: Any) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False)


def _brief(p: dict[str, Any]) -> dict[str, Any]:
    return {k: p[k] for k in ("id", "name", "prefix", "status", "localPath", "lastSyncedAt", "updatedAt")}


def _review_brief(r: dict[str, Any]) -> dict[str, Any]:
    comments = r.get("comments")
    return {
        "slice": r["sliceKey"],
        "round": r["round"],
        "verdict": r["verdict"],
        "commit": r["commit"],
        "date": r["date"],
        "resolved": r["resolved"],
        "open": {"must": r["mustOpen"], "should": r["shouldOpen"], "nit": r["nitOpen"]},
        "comments": [
            {"index": c["index"], "resolved": c["done"], "severity": c["severity"], "location": c["location"], "text": c["text"]} for c in comments
        ] if comments is not None else f"{r['total'] - r['open']}/{r['total']} resolved",
        "file": f"project-docs/{r['docPath']}",
    }


def _slice_brief(s: dict[str, Any]) -> dict[str, Any]:
    r = s["review"]
    return {
        "id": s["key"], "title": s["title"], "status": s["status"], "feature": s["featureSlug"], "priority": s["priority"],
        "due": s["due"], "acceptance": f"{s['acDone']}/{s['acTotal']}", "file": f"project-docs/{s['docPath']}",
        "project": s["projectPrefix"],
        "review": {"round": r["round"], "verdict": r["verdict"], "openMustShould": r["blocking"]} if r else None,
    }


def _project_id(project: str | None) -> str | None:
    return get_project(project)["id"] if project else None


@tool()
def proman_health() -> str:
    """Check that ProMan is reachable. Call first in every session. Returns version, database path and the available tools."""
    db.conn()
    return _json({"ok": True, "version": VERSION, "database": db.db_path(), "tools": TOOLS})


@tool()
def proman_list_projects(status: ProjectStatus | None = None) -> str:
    """List projects, newest activity first. Optionally filter by lifecycle status."""
    return _json([_brief(p) for p in list_projects(status)])


@tool()
def proman_get_project(project: str = ProjectRef) -> str:
    """Get one project with its idea note and synced doc list."""
    p = get_project(project)
    return _json({**p, "docs": list_docs(p["id"])})


@tool()
def proman_create_project(
    name: str = Field(min_length=1),
    prefix: str = Field(description="2–8 chars, letter first, e.g. TODO"),
    idea: str | None = Field(default=None, description="Optional initial idea note (Markdown)"),
) -> str:
    """Create a project in the idea phase. The prefix starts every slice ID (TODO → TODO-1)."""
    return _json(_brief(create_project(name, prefix, idea)))


@tool(description=f"Move a project through its lifecycle: {' → '.join(PROJECT_STATUSES)}. Ask the user before archiving or skipping stages.")
def proman_set_project_status(status: ProjectStatus, project: str = ProjectRef) -> str:
    return _json(_brief(set_project_status(get_project(project)["id"], status)))


@tool()
def proman_link_project(project: str = ProjectRef, localPath: str = Field(description="Absolute path to the repo root")) -> str:  # noqa: N803
    """Link a project to its local repository folder (absolute path to the repo root, which contains project-docs/).
    Then write project-docs/.proman.json and call proman_verify_link."""
    linked = link_project(get_project(project)["id"], localPath)
    return _json({
        **_brief(linked),
        "manifest": {"projectId": linked["id"], "prefix": linked["prefix"], "linkedAt": linked["linkedAt"], "server": "proman"},
        "next": "Write `manifest` to project-docs/.proman.json, then call proman_verify_link.",
    })


@tool()
def proman_verify_link(project: str = ProjectRef) -> str:
    """Re-check a project's link and docs folder. Returns a checklist to show the user."""
    r = verify_link(project)
    return _json({"ready": r["ready"], "project": _brief(r["project"]), "checks": r["checks"]})


@tool()
def proman_sync_docs(project: str = ProjectRef) -> str:
    """Re-read project-docs/**/*.md from the linked folder. Feature docs (features/<slug>.md), slices
    (slices/<ID>-<slug>.md with id/feature/status front-matter) and reviews (reviews/<ID>-review-<n>.md with
    slice/round/verdict front-matter) are rebuilt from the files. Returns counts and warnings to show the user."""
    return _json(sync_docs(get_project(project)["id"]))


@tool()
def proman_list_features(project: str | None = Field(default=None, description="Project id (prj_…) or prefix (e.g. TODO)")) -> str:
    """List feature docs with their derived state (not_planned, planned, in_progress, done) and slice counts."""
    return _json([
        {"project": f["projectPrefix"], "slug": f["slug"], "title": f["title"], "state": f["state"],
         "slices": f"{f['doneCount']}/{f['sliceCount']} done", "due": f["due"], "priority": f["priority"], "doc": f"project-docs/{f['docPath']}"}
        for f in list_features(_project_id(project))
    ])


@tool()
def proman_list_slices(
    project: str | None = Field(default=None, description="Project id (prj_…) or prefix (e.g. TODO)"),
    status: SliceStatus | None = None,
    feature: str | None = Field(default=None, description="Feature slug, e.g. task-lists"),
    dueBefore: str | None = Field(default=None, description="ISO date, e.g. 2027-01-31"),  # noqa: N803
) -> str:
    """List slices (units of work on the Kanban board) in plan order. Filter by project, status, feature slug or due date."""
    return _json([_slice_brief(s) for s in list_slices(_project_id(project), status, feature, dueBefore)])


@tool()
def proman_get_slice(project: str = ProjectRef, slice: str = Field(description="Slice ID, e.g. TODO-12")) -> str:
    """Get one slice with its full Markdown (instructions, acceptance criteria) and its feature doc. Read this before starting or reviewing a slice."""
    r = get_slice(project, slice)
    s, f = r["slice"], r["feature"]
    nxt = (r["reviews"][0]["round"] if r["reviews"] else 0) + 1
    return _json({
        "id": s["key"], "title": s["title"], "status": s["status"], "acceptance": f"{s['acDone']}/{s['acTotal']}",
        "file": f"project-docs/{s['docPath']}", "content": r["content"],
        "feature": {"slug": f["slug"], "title": f["title"], "file": f"project-docs/{f['docPath']}", "content": r["featureContent"]} if f else None,
        "otherSlicesInFeature": [{"id": x["key"], "title": x["title"], "status": x["status"]} for x in r["siblings"]],
        "reviews": [_review_brief(x) for x in r["reviews"]],
        "nextReview": {"round": nxt, "file": f"project-docs/reviews/{s['key']}-review-{nxt}.md"},
    })


@tool()
def proman_next_slice_id(project: str = ProjectRef) -> str:
    """Reserve the next slice ID for a project (e.g. TODO-13). Use it as `id` in the new slice file's front-matter and in its file name."""
    return _json({"id": next_slice_id(project)})


@tool(description=(
    f"Move a slice on the board: {' | '.join(SLICE_STATUSES)}. Rewrites the status line in the slice file, then updates ProMan. "
    "Typical flow: todo → in_progress → in_review → changes_requested ↔ in_review → done."
))
def proman_set_slice_status(slice: str, status: SliceStatus, project: str = ProjectRef) -> str:
    s = set_slice_status(project, slice, status)
    return _json({"id": s["key"], "status": s["status"], "file": f"project-docs/{s['docPath']}"})


@tool()
def proman_list_reviews(
    project: str | None = Field(default=None, description="Project id (prj_…) or prefix (e.g. TODO)"),
    slice: str | None = Field(default=None, description="Slice ID, e.g. TODO-12"),
    openOnly: bool | None = Field(default=None, description="Only reviews with open must/should comments"),  # noqa: N803
) -> str:
    """List review rounds (newest first). A review is resolved when no must/should comment is open. Use openOnly to find reviews that still need work."""
    return _json([
        {"project": r["projectPrefix"], "sliceTitle": r["sliceTitle"], **_review_brief(r)}
        for r in list_reviews(_project_id(project), slice, bool(openOnly))
    ])


@tool()
def proman_set_review_comment(
    project: str = ProjectRef,
    slice: str = Field(description="Slice ID, e.g. TODO-12"),
    round: int = Field(ge=1),
    index: int = Field(ge=0),
    resolved: bool = Field(),
) -> str:
    """Mark one review comment resolved (or open again). Rewrites the checkbox in the review file, then updates ProMan.
    Comment indexes come from proman_get_slice (reviews[].comments[].index)."""
    return _json(_review_brief(set_review_comment(project, slice, round, index, resolved)))


@tool()
def proman_next_step(project: str = ProjectRef, limit: int | None = Field(default=None, ge=1, le=10)) -> str:
    """Suggest what the user should do next in a project, most important first, based on its connection, docs, slices
    and reviews. Each suggestion includes the ready-to-use prompt the app shows. Use it for 'what should I work on next?'."""
    return _json(project_next_steps(project, limit or 3))


def run_stdio() -> None:
    mcp.run("stdio")


if __name__ == "__main__":
    run_stdio()
