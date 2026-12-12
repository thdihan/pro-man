"""Projects: create, update, lifecycle status, and the link to a local repo folder."""

import os
import re
import secrets
from typing import Any

from . import db
from .constants import DOCS_DIR, PROJECT_STATUSES
from .errors import ProManError
from .util import now_iso

_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz"
_PREFIX_RE = re.compile(r"^[A-Z][A-Z0-9]{1,7}$")


def _new_id() -> str:
    return "prj_" + "".join(secrets.choice(_ALPHABET) for _ in range(10))


def normalize_prefix(prefix: str) -> str:
    p = prefix.strip().upper()
    if not _PREFIX_RE.match(p):
        raise ProManError("invalid", "Prefix must be 2–8 characters: a letter, then letters or digits (e.g. TODO).")
    return p


def is_project_status(s: str) -> bool:
    return s in PROJECT_STATUSES


def list_projects(status: str | None = None) -> list[dict[str, Any]]:
    if status:
        return db.query("SELECT * FROM projects WHERE status = ? ORDER BY updated_at DESC", (status,))
    return db.query("SELECT * FROM projects ORDER BY updated_at DESC")


def projects_by_name() -> list[dict[str, Any]]:
    return db.query("SELECT * FROM projects ORDER BY name ASC")


def get_project(id_or_prefix: str) -> dict[str, Any]:
    key = id_or_prefix.strip()
    if key.startswith("prj_"):
        row = db.one("SELECT * FROM projects WHERE id = ? LIMIT 1", (key,))
    else:
        row = db.one("SELECT * FROM projects WHERE prefix = ? LIMIT 1", (key.upper(),))
    if not row:
        raise ProManError("not_found", f'No project with id or prefix "{id_or_prefix}".')
    return row


def create_project(name: str, prefix: str, idea: str | None = None) -> dict[str, Any]:
    name = name.strip()
    if not name:
        raise ProManError("invalid", "Name is required.")
    prefix = normalize_prefix(prefix)
    if db.one("SELECT id FROM projects WHERE prefix = ?", (prefix,)):
        raise ProManError("conflict", f"Prefix {prefix} is already used.")
    pid = _new_id()
    db.run("INSERT INTO projects (id, name, prefix, idea) VALUES (?, ?, ?, ?)", (pid, name, prefix, (idea or "").strip() or None))
    return get_project(pid)


_PATCHABLE = {"name": "name", "idea": "idea", "dueDate": "due_date"}


def update_project(pid: str, patch: dict[str, Any]) -> dict[str, Any]:
    """Updates name, idea and/or dueDate; only keys present in `patch` change."""
    sets = [(col, patch[k]) for k, col in _PATCHABLE.items() if k in patch]
    if "name" in patch and not str(patch["name"] or "").strip():
        raise ProManError("invalid", "Name is required.")
    cols = ", ".join(f"{c} = ?" for c, _ in sets)
    params = [v.strip() if c == "name" else v for c, v in sets]
    cur = db.run(f"UPDATE projects SET {cols + ', ' if cols else ''}updated_at = ? WHERE id = ?", (*params, now_iso(), pid))
    if cur.rowcount == 0:
        raise ProManError("not_found", f"No project {pid}.")
    return get_project(pid)


def set_project_status(pid: str, status: str) -> dict[str, Any]:
    if not is_project_status(status):
        raise ProManError("invalid", f'Unknown status "{status}".')
    current = get_project(pid)
    db.run(
        "UPDATE projects SET status = ?, previous_status = ?, updated_at = ? WHERE id = ?",
        (status, current["status"], now_iso(), current["id"]),
    )
    return get_project(current["id"])


def delete_project(pid: str) -> None:
    db.run("DELETE FROM projects WHERE id = ?", (pid,))


def link_project(pid: str, local_path: str) -> dict[str, Any]:
    if not os.path.isabs(local_path):
        raise ProManError("invalid", "localPath must be an absolute path.")
    path = os.path.normpath(local_path)
    if not os.path.isdir(path):
        raise ProManError("invalid", f"Folder not found: {path}")
    p = get_project(pid)
    clash = db.one("SELECT * FROM projects WHERE local_path = ?", (path,))
    if clash and clash["id"] != p["id"]:
        raise ProManError("conflict", f"Folder is already linked to {clash['name']} ({clash['prefix']}).")
    now = now_iso()
    db.run("UPDATE projects SET local_path = ?, linked_at = ?, updated_at = ? WHERE id = ?", (path, now, now, p["id"]))
    return get_project(p["id"])


def verify_link(pid: str) -> dict[str, Any]:
    p = get_project(pid)
    checks: list[dict[str, Any]] = [{"ok": True, "level": "ok", "label": f"Project: {p['name']} ({p['prefix']} · {p['id']})"}]

    def check(ok: bool, miss_level: str, label: str) -> None:
        checks.append({"ok": ok, "level": "ok" if ok else miss_level, "label": label})

    if not p["localPath"]:
        checks.append({"ok": False, "level": "error", "label": "Not linked to a local folder"})
        return {"project": p, "ready": False, "checks": checks}
    check(os.path.exists(p["localPath"]), "error", f"Linked folder: {p['localPath']}")
    docs_dir = os.path.join(p["localPath"], DOCS_DIR)
    readme = os.path.exists(os.path.join(docs_dir, "README.md"))
    check(readme, "error", f"{DOCS_DIR}/README.md {'found' if readme else 'missing'}")
    manifest = os.path.exists(os.path.join(docs_dir, ".proman.json"))
    check(manifest, "warn", f"{DOCS_DIR}/.proman.json {'found' if manifest else 'missing'}")
    for d in ("features", "slices"):
        found = os.path.exists(os.path.join(docs_dir, d))
        check(found, "warn", f"{DOCS_DIR}/{d}/ {'found' if found else 'missing'}")
    return {"project": p, "ready": all(c["level"] != "error" for c in checks), "checks": checks}
