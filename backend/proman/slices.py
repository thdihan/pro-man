"""Slices (board cards) and features (state derived from their slices)."""

import os
from typing import Any

from . import db
from .constants import DOCS_DIR, SLICE_STATUSES
from .errors import ProManError
from .frontmatter import parse_doc, set_front_matter_field
from .projects import get_project
from .reviews import get_slice_reviews
from .sync import get_doc
from .util import hash_of, inside, now_iso, read_text, write_text


def is_slice_status(s: str) -> bool:
    return s in SLICE_STATUSES


def _order(s: dict[str, Any]) -> tuple[int, int]:
    """Natural order: development-plan order first, then ID number."""
    return (s["sortOrder"] if s["sortOrder"] is not None else s["seq"], s["seq"])


def list_slices(project_id: str | None = None, status: str | None = None, feature: str | None = None, due_before: str | None = None) -> list[dict[str, Any]]:
    params: list[Any] = []
    where = ""
    if project_id:
        where = "WHERE s.project_id = ?"
        params.append(project_id)
    rows = db.query(
        f"""SELECT s.*, p.name AS project_name, p.prefix AS project_prefix, f.title AS feature_title
            FROM slices s JOIN projects p ON s.project_id = p.id
            LEFT JOIN features f ON f.project_id = s.project_id AND f.slug = s.feature_slug {where}""",
        params,
    )
    latest: dict[str, dict[str, Any]] = {}
    for r in db.query(f"SELECT * FROM reviews {'WHERE project_id = ?' if project_id else ''}", params):
        k = f"{r['projectId']}:{r['sliceKey']}"
        if latest.get(k, {}).get("round", 0) < r["round"]:
            latest[k] = {"round": r["round"], "verdict": r["verdict"], "blocking": r["mustOpen"] + r["shouldOpen"], "mustOpen": r["mustOpen"]}
    out = []
    for s in rows:
        s["review"] = latest.get(f"{s['projectId']}:{s['key']}")
        if status and s["status"] != status:
            continue
        if feature and s["featureSlug"] != feature:
            continue
        if due_before and (s["due"] is None or s["due"] > due_before):
            continue
        out.append(s)
    return sorted(out, key=lambda s: (s["projectPrefix"], *_order(s)))


def get_slice(project: str, key: str) -> dict[str, Any]:
    p = get_project(project)
    row = db.one("SELECT * FROM slices WHERE project_id = ? AND key = ?", (p["id"], key.strip().upper()))
    if not row:
        raise ProManError("not_found", f"No slice {key} in {p['prefix']}. Sync docs if you just created it.")
    doc = get_doc(p["id"], row["docPath"])
    feature = db.one("SELECT * FROM features WHERE project_id = ? AND slug = ?", (p["id"], row["featureSlug"])) if row["featureSlug"] else None
    feature_doc = get_doc(p["id"], feature["docPath"]) if feature else None
    siblings = [s for s in list_slices(project_id=p["id"], feature=row["featureSlug"]) if s["key"] != row["key"]] if row["featureSlug"] else []
    return {
        "project": p,
        "slice": row,
        "content": doc["content"] if doc else "",
        "feature": feature,
        "featureContent": feature_doc["content"] if feature_doc else None,
        "siblings": siblings,
        "reviews": get_slice_reviews(p["id"], row["key"]),
    }


def set_slice_status(project: str, key: str, status: str) -> dict[str, Any]:
    """Changes a slice's status: the slice file is rewritten first (the repo stays the source of truth), then the database."""
    if not is_slice_status(status):
        raise ProManError("invalid", f'Unknown slice status "{status}". Use one of: {", ".join(SLICE_STATUSES)}.')
    r = get_slice(project, key)
    p, s = r["project"], r["slice"]
    if not p["localPath"]:
        raise ProManError("invalid", "Project is not linked to a local folder.")
    root = os.path.realpath(os.path.join(p["localPath"], DOCS_DIR))
    file = os.path.normpath(os.path.join(root, s["docPath"]))
    if not inside(root, file):
        raise ProManError("invalid", "Slice path escapes project-docs/.")
    try:
        raw = read_text(file)
    except OSError:
        raise ProManError("not_found", f"{DOCS_DIR}/{s['docPath']} no longer exists. Sync docs.") from None
    data, _, _ = parse_doc(raw)
    if str(data.get("id") or "").upper() != s["key"]:
        raise ProManError("conflict", f"{DOCS_DIR}/{s['docPath']} no longer has id {s['key']}. Sync docs first.")
    nxt = set_front_matter_field(raw, "status", status)
    if nxt != raw:
        write_text(file, nxt)
    now = now_iso()
    db.run("UPDATE docs SET content = ?, hash = ?, updated_at = ? WHERE project_id = ? AND path = ?", (nxt, hash_of(nxt), now, p["id"], s["docPath"]))
    db.run("UPDATE slices SET status = ?, updated_at = ? WHERE id = ?", (status, now, s["id"]))
    db.run("UPDATE projects SET updated_at = ? WHERE id = ?", (now, p["id"]))
    return db.one("SELECT * FROM slices WHERE id = ?", (s["id"],))  # type: ignore[return-value]


def next_slice_id(project: str) -> str:
    """Reserves the next slice ID, e.g. TODO-13."""
    p = get_project(project)
    row = db.one("UPDATE projects SET feature_seq = feature_seq + 1 WHERE id = ? RETURNING feature_seq, prefix", (p["id"],))
    assert row is not None
    return f"{row['prefix']}-{row['sliceSeq']}"


def derive_feature_state(statuses: list[str]) -> str:
    live = [s for s in statuses if s != "dropped"]
    if not live:
        return "not_planned"
    if all(s == "done" for s in live):
        return "done"
    if any(s not in ("backlog", "todo") for s in live):
        return "in_progress"
    return "planned"


def list_features(project_id: str | None = None) -> list[dict[str, Any]]:
    rows = db.query(
        f"""SELECT f.*, p.name AS project_name, p.prefix AS project_prefix FROM features f
            JOIN projects p ON f.project_id = p.id {'WHERE f.project_id = ?' if project_id else ''}
            ORDER BY f.title ASC""",
        (project_id,) if project_id else (),
    )
    all_slices = db.query("SELECT project_id, feature_slug, status FROM slices")
    out = []
    for f in rows:
        mine = [s["status"] for s in all_slices if s["projectId"] == f["projectId"] and s["featureSlug"] == f["slug"]]
        out.append({
            **f,
            "state": derive_feature_state(mine),
            "sliceCount": sum(1 for s in mine if s != "dropped"),
            "doneCount": sum(1 for s in mine if s == "done"),
        })
    return out
