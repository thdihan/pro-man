"""Manual mode: everything an agent does through MCP, available to the app's forms.

Every function writes Markdown into the linked repo first, then syncs, so the files stay the source
of truth.
"""

import json
import os
import re
import unicodedata
from typing import Any

from . import db
from .constants import DOCS_DIR, PRIORITIES, SLICE_STATUSES
from .errors import ProManError
from .projects import get_project, link_project, verify_link
from .slices import next_slice_id
from .sync import sync_docs
from .util import hash_of, inside, now_iso, read_text, write_text

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", s))[:60]


def _docs_root(p: dict[str, Any]) -> str:
    if not p["localPath"]:
        raise ProManError("invalid", "Project is not linked to a local folder. Link it in Settings first.")
    return os.path.normpath(os.path.join(p["localPath"], DOCS_DIR))


def _clean_rel(path: str) -> str:
    return re.sub(r"^/+", "", path.strip()).replace("\\", "/")


def _doc_file(p: dict[str, Any], path: str) -> tuple[str, str, str]:
    """(root, file, rel) for a Markdown path inside project-docs/; refuses anything that escapes it."""
    root = _docs_root(p)
    rel = _clean_rel(path)
    if not rel or not rel.lower().endswith(".md"):
        raise ProManError("invalid", "The path must end in .md, e.g. notes/meeting.md.")
    file = os.path.normpath(os.path.join(root, rel))
    if not inside(root, file):
        raise ProManError("invalid", f"The path must stay inside {DOCS_DIR}/.")
    return root, file, rel


ASSET_TYPES = {"svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}
MAX_ASSET_BYTES = 5 * 1024 * 1024


def read_doc_asset(pid: str, path: str) -> tuple[bytes, str]:
    """An image referenced by a doc (e.g. diagrams/data-flow.svg): image types only, inside project-docs/ (symlinks resolved), ≤ 5 MB."""
    p = get_project(pid)
    root = _docs_root(p)
    rel = _clean_rel(path)
    kind = ASSET_TYPES.get(rel.rsplit(".", 1)[-1].lower() if "." in rel else "")
    if not rel or not kind:
        raise ProManError("invalid", "Only SVG, PNG, JPEG, GIF and WebP images can be shown.")
    file = os.path.realpath(os.path.join(root, rel))
    if not inside(os.path.realpath(root), file):
        raise ProManError("invalid", f"The path must stay inside {DOCS_DIR}/.")
    if not os.path.exists(file):
        raise ProManError("not_found", f"{DOCS_DIR}/{rel} doesn't exist.")
    if not os.path.isfile(file):
        raise ProManError("not_found", f"{DOCS_DIR}/{rel} isn't a file.")
    if os.path.getsize(file) > MAX_ASSET_BYTES:
        raise ProManError("invalid", f"{DOCS_DIR}/{rel} is larger than 5 MB.")
    with open(file, "rb") as f:
        return f.read(), kind


def _write_new(file: str, rel: str, content: str) -> None:
    os.makedirs(os.path.dirname(file), exist_ok=True)
    try:
        write_text(file, content, exclusive=True)
    except FileExistsError:
        raise ProManError("conflict", f"{DOCS_DIR}/{rel} already exists.") from None


def _yaml(v: str) -> str:
    return v if re.fullmatch(r"[\w .,()/-]*", v, re.ASCII) and not re.search(r"^\s|\s$", v) else json.dumps(v, ensure_ascii=False)


# ---------- project settings ----------


def rename_project(pid: str, name: str) -> dict[str, Any]:
    n = name.strip()
    if not n:
        raise ProManError("invalid", "Name is required.")
    if db.run("UPDATE projects SET name = ?, updated_at = ? WHERE id = ?", (n, now_iso(), pid)).rowcount == 0:
        raise ProManError("not_found", f"No project {pid}.")
    return get_project(pid)


def manifest_for(p: dict[str, Any]) -> dict[str, Any]:
    return {"projectId": p["id"], "prefix": p["prefix"], "linkedAt": p["linkedAt"] or now_iso(), "server": "proman"}


def write_manifest(pid: str) -> str:
    """Writes project-docs/.proman.json (creating project-docs/ if needed)."""
    p = get_project(pid)
    root = _docs_root(p)
    os.makedirs(root, exist_ok=True)
    write_text(os.path.join(root, ".proman.json"), json.dumps(manifest_for(p), indent=2, ensure_ascii=False) + "\n")
    return f"{DOCS_DIR}/.proman.json"


def connect_folder(pid: str, local_path: str) -> dict[str, Any]:
    """The connect handshake without an agent: link, write the manifest, return the checklist.

    A manifest that names a different project is reported, never overwritten.
    """
    p = get_project(pid)
    local_path = local_path.strip()
    if not os.path.isabs(local_path):
        raise ProManError("invalid", "Use the folder's absolute path, e.g. /Users/you/Developer/todo-app.")
    root = os.path.normpath(local_path)
    manifest_path = os.path.join(root, DOCS_DIR, ".proman.json")
    if os.path.exists(manifest_path):
        try:
            m = json.loads(read_text(manifest_path))
        except (OSError, ValueError):
            m = {}  # unreadable manifest: it gets rewritten below
        if isinstance(m, dict) and m.get("projectId") and m["projectId"] != p["id"]:
            raise ProManError(
                "conflict",
                f"{DOCS_DIR}/.proman.json in that folder belongs to another project ({m.get('prefix') or m['projectId']}). "
                "Delete the file if you really want to link it here.",
            )
    link_project(p["id"], local_path)
    manifest_written = os.path.exists(os.path.join(root, DOCS_DIR))
    if manifest_written:
        write_manifest(p["id"])
    return {**verify_link(p["id"]), "manifestWritten": manifest_written}


def unlink_project(pid: str) -> dict[str, Any]:
    """Removes the link. Synced data is cleared (it can be rebuilt from the files); the files are untouched."""
    p = get_project(pid)
    for table in ("reviews", "slices", "features", "docs"):
        db.run(f"DELETE FROM {table} WHERE project_id = ?", (p["id"],))
    db.run(
        "UPDATE projects SET local_path = NULL, linked_at = NULL, last_synced_at = NULL, updated_at = ? WHERE id = ?",
        (now_iso(), p["id"]),
    )
    return get_project(p["id"])


# ---------- project-docs skeleton ----------


def _skeleton(p: dict[str, Any]) -> dict[str, str]:
    idea = (p["idea"] or "").strip()
    return {
        "README.md": f"---\nname: {_yaml(p['name'])}\nprefix: {p['prefix']}\n---\n\n# {p['name']}\n\n{idea or 'One-sentence pitch.'}\n\n"
        "## Why\nTwo or three sentences on the problem and who has it.\n\n## Goals\n- Measurable goal\n\n## Docs\n"
        "- [Vision & scope](overview/vision.md)\n- [Tech stack](architecture/stack.md)\n- [Features](features/README.md)\n"
        "- [Development plan](planning/development-plan.md)\n\n## Status\nJust started.\n",
        "overview/vision.md": "# Vision & scope\n\n## Problem\n\n## Users\n\n## Goals (v1)\n\n## Non-goals (v1)\n\n## Success measures\n\n## Open questions\n",
        "architecture/stack.md": "# Tech stack\n\n| Layer | Choice | Why |\n|---|---|---|\n|  |  |  |\n\n## Data model\n\n## Cross-cutting\n"
        "Auth, errors, logging, testing, deployment: one line each.\n",
        "features/README.md": "# Features\n\n",
        "planning/development-plan.md": "# Development plan\n\n## Milestones\n\n## Slices in build order\n\n| Slice | Feature | Status |\n|---|---|---|\n",
        "slices/.gitkeep": "",
        "reviews/.gitkeep": "",
    }


def scaffold_docs(pid: str) -> dict[str, Any]:
    """Creates the standard project-docs/ files that are missing (never overwrites), writes the manifest and syncs."""
    p = get_project(pid)
    root = _docs_root(p)
    created = []
    for path, content in _skeleton(p).items():
        file = os.path.join(root, path)
        if os.path.exists(file):
            continue
        os.makedirs(os.path.dirname(file), exist_ok=True)
        write_text(file, content)
        created.append(f"{DOCS_DIR}/{path}")
    write_manifest(p["id"])
    return {"created": created, "sync": sync_docs(p["id"])}


# ---------- features & slices ----------


def _check_due(due: str | None) -> str:
    due = (due or "").strip()
    if due and not _DATE_RE.match(due):
        raise ProManError("invalid", "Due date must look like 2027-01-31.")
    return due


def create_feature(pid: str, title: str, slug: str | None = None, priority: str | None = None, due: str | None = None, summary: str | None = None) -> dict[str, Any]:
    p = get_project(pid)
    title = (title or "").strip()
    if not title:
        raise ProManError("invalid", "Title is required.")
    slug = slugify((slug or "").strip() or title)
    if not slug:
        raise ProManError("invalid", "Use letters or digits in the title or slug.")
    priority = priority if priority in PRIORITIES else None
    due = _check_due(due)
    summary = (summary or "").strip() or "What the feature does and why it matters, in a short paragraph."

    root, file, rel = _doc_file(p, f"features/{slug}.md")
    fm = "\n".join(x for x in [f"title: {_yaml(title)}", priority and f"priority: {priority}", due and f"due: {due}"] if x)
    _write_new(
        file,
        rel,
        f"---\n{fm}\n---\n\n# {title}\n\n{summary}\n\n## User stories\n- As a <user> I can <action> so that <value>.\n\n"
        "## Rules & edge cases\n\n## Out of scope\n\n## Open questions\n",
    )
    index = os.path.join(root, "features", "README.md")
    if os.path.exists(index):
        raw = read_text(index)
        if f"({slug}.md)" not in raw:
            write_text(index, re.sub(r"\s*$", "\n", raw, count=1) + f"- [{title}]({slug}.md)\n")
    return {"slug": slug, "path": f"features/{slug}.md", "sync": sync_docs(p["id"])}


def _lines(s: str | None) -> list[str]:
    out = []
    for l in (s or "").split("\n"):
        l = re.sub(r"^([-*]|\d+[.)])\s+(\[[ x]\]\s+)?", "", l.strip(), flags=re.I)
        if l:
            out.append(l)
    return out


def create_slice(pid: str, title: str, feature: str | None = None, status: str | None = None, priority: str | None = None,
                 due: str | None = None, goal: str | None = None, scope: str | None = None, instructions: str | None = None,
                 criteria: str | None = None, constraints: str | None = None) -> dict[str, Any]:
    p = get_project(pid)
    _docs_root(p)
    title = (title or "").strip()
    if not title:
        raise ProManError("invalid", "Title is required.")
    status = status if status in SLICE_STATUSES else "todo"
    priority = priority if priority in PRIORITIES else "medium"
    due = _check_due(due)
    feature = slugify(feature) if feature else ""

    key = next_slice_id(p["id"])
    order = int(key.split("-")[-1])
    _, file, rel = _doc_file(p, f"slices/{key}-{slugify(title) or 'slice'}.md")
    fm = "\n".join(x for x in [
        f"id: {key}", f"title: {_yaml(title)}", feature and f"feature: {feature}", f"status: {status}",
        f"priority: {priority}", f"order: {order}", due and f"due: {due}",
    ] if x)
    sc, steps, ac, cons = _lines(scope), _lines(instructions), _lines(criteria), _lines(constraints)
    parts = [
        f"# {title}",
        f"## Goal\n{(goal or '').strip() or 'What the user can do when this slice is done.'}",
        "## Scope & boundaries\n" + ("\n".join(f"- {s}" for s in sc) if sc else "- In:\n- Out:"),
        "## Instructions\n" + ("\n".join(f"{i + 1}. {s}" for i, s in enumerate(steps)) if steps else "1. "),
        "## Acceptance criteria\n" + ("\n".join(f"- [ ] {s}" for s in ac) if ac else "- [ ] "),
        ("## Constraints\n" + "\n".join(f"- {s}" for s in cons)) if cons else None,
    ]
    _write_new(file, rel, f"---\n{fm}\n---\n\n" + "\n\n".join(x for x in parts if x) + "\n")
    return {"key": key, "path": rel, "sync": sync_docs(p["id"])}


# ---------- editing docs ----------


def save_doc(pid: str, path: str, content: str, expect_hash: str | None = None, create: bool = False) -> dict[str, Any]:
    """Saves a doc. For an existing file, `expect_hash` is the hash ProMan synced; if the file changed on
    disk since then the save is refused, so an edit made outside the app is never overwritten.
    `create=True` makes a new file (refused if it already exists)."""
    p = get_project(pid)
    _, file, rel = _doc_file(p, path)
    text = content.replace("\r\n", "\n")
    if create:
        _write_new(file, rel, text if text.endswith("\n") else text + "\n")
    else:
        try:
            current = read_text(file)
        except OSError:
            raise ProManError("not_found", f"{DOCS_DIR}/{rel} no longer exists. Sync docs.") from None
        if expect_hash and hash_of(current) != expect_hash:
            raise ProManError("conflict", f"{DOCS_DIR}/{rel} has changed. Sync docs and try again.")
        write_text(file, text)
    return {"path": rel, "sync": sync_docs(p["id"])}
