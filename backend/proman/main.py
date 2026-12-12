"""ProMan's FastAPI app: the REST API the web app uses, plus the MCP server at /mcp.

Run with `proman-api` (or `uvicorn proman.main:app --port 4318`).
"""

import contextlib
import os
from typing import Any

from fastapi import Body, FastAPI, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from . import VERSION, db
from .dashboard import dashboard_stats, get_setting, in_progress_slices, recent_reviews, set_setting, upcoming_deadlines
from .errors import ProManError
from .manual import (connect_folder, create_feature, create_slice, read_doc_asset, rename_project, save_doc, scaffold_docs,
                     unlink_project, write_manifest)
from .mcp_server import TOOLS, http_app, mcp
from .projects import (create_project, delete_project, get_project, link_project, list_projects, projects_by_name,
                       set_project_status, update_project, verify_link)
from .prompts import project_next_steps
from .reviews import list_reviews, set_review_comment
from .slices import get_slice, list_features, list_slices, next_slice_id, set_slice_status
from .sync import get_doc, list_docs, sync_docs

# The MCP transport's session manager can run once per instance, so each app start (including each
# test client) builds a fresh one; requests to /mcp go to the current instance.
_mcp: dict[str, Any] = {"app": http_app()}


async def mcp_asgi(scope, receive, send) -> None:
    await _mcp["app"](scope, receive, send)


@contextlib.asynccontextmanager
async def lifespan(_: FastAPI):
    db.conn()  # create or migrate the schema before the first request
    _mcp["app"] = http_app()
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="ProMan API", version=VERSION, lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")

_STATUS = {"not_found": 404, "invalid": 400, "conflict": 409}


@app.exception_handler(ProManError)
async def _proman_error(_: Request, e: ProManError) -> JSONResponse:
    return JSONResponse({"code": e.code, "message": e.message}, status_code=_STATUS[e.code])


# ---------- bodies ----------


class NewProject(BaseModel):
    name: str
    prefix: str
    idea: str | None = None


class StatusBody(BaseModel):
    status: str


class PathBody(BaseModel):
    localPath: str  # noqa: N815


class NewFeature(BaseModel):
    title: str
    slug: str | None = None
    priority: str | None = None
    due: str | None = None
    summary: str | None = None


class NewSlice(BaseModel):
    title: str
    feature: str | None = None
    status: str | None = None
    priority: str | None = None
    due: str | None = None
    goal: str | None = None
    scope: str | None = None
    instructions: str | None = None
    criteria: str | None = None
    constraints: str | None = None


class SaveDoc(BaseModel):
    path: str
    content: str
    expectHash: str | None = None  # noqa: N815
    create: bool = False


class CommentBody(BaseModel):
    done: bool
    expectText: str | None = None  # noqa: N815


# ---------- health ----------


@app.get("/api/health")
def health() -> dict[str, Any]:
    db.conn()
    return {"ok": True, "version": VERSION, "database": db.db_path(), "tools": TOOLS}


# ---------- projects ----------


@app.get("/api/projects")
def api_list_projects(status: str | None = None, order: str | None = None) -> list[dict[str, Any]]:
    return projects_by_name() if order == "name" else list_projects(status)


@app.post("/api/projects", status_code=201)
def api_create_project(body: NewProject) -> dict[str, Any]:
    return create_project(body.name, body.prefix, body.idea)


@app.get("/api/projects/{ref}")
def api_get_project(ref: str) -> dict[str, Any]:
    return get_project(ref)


@app.patch("/api/projects/{ref}")
def api_update_project(ref: str, patch: dict[str, Any] = Body(...)) -> dict[str, Any]:
    pid = get_project(ref)["id"]
    if "name" in patch:
        rename_project(pid, str(patch["name"] or ""))
    rest = {k: v for k, v in patch.items() if k in ("idea", "dueDate")}
    return update_project(pid, rest) if rest else get_project(pid)


@app.delete("/api/projects/{ref}", status_code=204)
def api_delete_project(ref: str) -> Response:
    delete_project(get_project(ref)["id"])
    return Response(status_code=204)


@app.put("/api/projects/{ref}/status")
def api_set_project_status(ref: str, body: StatusBody) -> dict[str, Any]:
    return set_project_status(get_project(ref)["id"], body.status)


@app.post("/api/projects/{ref}/link")
def api_link_project(ref: str, body: PathBody) -> dict[str, Any]:
    return link_project(get_project(ref)["id"], body.localPath)


@app.post("/api/projects/{ref}/connect")
def api_connect_folder(ref: str, body: PathBody) -> dict[str, Any]:
    return connect_folder(ref, body.localPath)


@app.post("/api/projects/{ref}/unlink")
def api_unlink(ref: str) -> dict[str, Any]:
    return unlink_project(ref)


@app.get("/api/projects/{ref}/verify")
def api_verify(ref: str) -> dict[str, Any]:
    return verify_link(ref)


@app.post("/api/projects/{ref}/manifest")
def api_write_manifest(ref: str) -> dict[str, str]:
    return {"path": write_manifest(ref)}


@app.post("/api/projects/{ref}/scaffold")
def api_scaffold(ref: str) -> dict[str, Any]:
    return scaffold_docs(ref)


@app.post("/api/projects/{ref}/sync")
def api_sync(ref: str) -> dict[str, Any]:
    return sync_docs(get_project(ref)["id"])


@app.get("/api/projects/{ref}/next-steps")
def api_next_steps(ref: str, limit: int = 3) -> list[dict[str, Any]]:
    return project_next_steps(ref, limit)


@app.post("/api/projects/{ref}/next-slice-id")
def api_next_slice_id(ref: str) -> dict[str, str]:
    return {"id": next_slice_id(ref)}


# ---------- docs ----------


@app.get("/api/projects/{ref}/docs")
def api_list_docs(ref: str) -> list[dict[str, Any]]:
    return list_docs(get_project(ref)["id"])


@app.get("/api/projects/{ref}/doc")
def api_get_doc(ref: str, path: str) -> dict[str, Any] | None:
    return get_doc(get_project(ref)["id"], path)


@app.put("/api/projects/{ref}/doc")
def api_save_doc(ref: str, body: SaveDoc) -> dict[str, Any]:
    return save_doc(ref, body.path, body.content, body.expectHash, body.create)


@app.get("/api/projects/{ref}/asset")
def api_asset(ref: str, path: str) -> Response:
    data, kind = read_doc_asset(ref, path)
    return Response(
        data,
        media_type=kind,
        headers={
            "Cache-Control": "no-cache",
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ---------- features & slices ----------


@app.post("/api/projects/{ref}/features", status_code=201)
def api_create_feature(ref: str, body: NewFeature) -> dict[str, Any]:
    return create_feature(ref, **body.model_dump())


@app.post("/api/projects/{ref}/slices", status_code=201)
def api_create_slice(ref: str, body: NewSlice) -> dict[str, Any]:
    return create_slice(ref, **body.model_dump())


@app.get("/api/projects/{ref}/slices/{key}")
def api_get_slice(ref: str, key: str) -> dict[str, Any]:
    return get_slice(ref, key)


@app.put("/api/projects/{ref}/slices/{key}/status")
def api_set_slice_status(ref: str, key: str, body: StatusBody) -> dict[str, Any]:
    return set_slice_status(ref, key, body.status)


@app.put("/api/projects/{ref}/slices/{key}/reviews/{rnd}/comments/{index}")
def api_set_comment(ref: str, key: str, rnd: int, index: int, body: CommentBody) -> dict[str, Any]:
    return set_review_comment(ref, key, rnd, index, body.done, body.expectText)


@app.get("/api/slices")
def api_list_slices(projectId: str | None = None, status: str | None = None, feature: str | None = None, dueBefore: str | None = None) -> list[dict[str, Any]]:  # noqa: N803
    return list_slices(projectId, status, feature, dueBefore)


@app.get("/api/features")
def api_list_features(projectId: str | None = None) -> list[dict[str, Any]]:  # noqa: N803
    return list_features(projectId)


@app.get("/api/reviews")
def api_list_reviews(projectId: str | None = None, sliceKey: str | None = None, openOnly: bool = False, limit: int | None = None) -> list[dict[str, Any]]:  # noqa: N803
    return list_reviews(projectId, sliceKey, openOnly, limit)


# ---------- dashboard & settings ----------


@app.get("/api/dashboard/stats")
def api_stats() -> dict[str, Any]:
    return dashboard_stats()


@app.get("/api/dashboard/in-progress")
def api_in_progress(limit: int = 12) -> list[dict[str, Any]]:
    return in_progress_slices(limit)


@app.get("/api/dashboard/reviews")
def api_recent_reviews(limit: int = 8) -> list[dict[str, Any]]:
    return recent_reviews(limit)


@app.get("/api/deadlines")
def api_deadlines(limit: int = 10) -> list[dict[str, Any]]:
    return upcoming_deadlines(limit)


@app.get("/api/settings/{key}")
def api_get_setting(key: str) -> Any:
    return get_setting(key)


@app.put("/api/settings/{key}", status_code=204)
def api_set_setting(key: str, value: Any = Body(...)) -> Response:
    set_setting(key, value)
    return Response(status_code=204)


# MCP (streamable HTTP) at /mcp. Mounted last so the API routes above win.
app.mount("/", mcp_asgi)


def run() -> None:
    import uvicorn

    uvicorn.run("proman.main:app", host=os.environ.get("PROMAN_HOST", "127.0.0.1"), port=int(os.environ.get("PROMAN_PORT", "4318")))
