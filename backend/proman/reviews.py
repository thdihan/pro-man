"""Review rounds: listing, per-slice detail with parsed comments, and ticking comments in the file."""

import os
from typing import Any

from . import db
from .constants import DOCS_DIR
from .errors import ProManError
from .frontmatter import parse_doc
from .projects import get_project
from .review_parse import count_comments, parse_review_comments, review_summary, set_comment_done
from .sync import get_doc
from .util import hash_of, inside, now_iso, read_text, write_text


def is_resolved(r: dict[str, Any]) -> bool:
    """A review is resolved when no `must` or `should` comment is open."""
    return r["mustOpen"] + r["shouldOpen"] == 0


def list_reviews(project_id: str | None = None, slice_key: str | None = None, open_only: bool = False, limit: int | None = None) -> list[dict[str, Any]]:
    where, params = [], []
    if project_id:
        where.append("r.project_id = ?")
        params.append(project_id)
    if slice_key:
        where.append("r.slice_key = ?")
        params.append(slice_key.strip().upper())
    rows = db.query(
        f"""SELECT r.*, p.name AS project_name, p.prefix AS project_prefix, s.title AS slice_title
            FROM reviews r JOIN projects p ON r.project_id = p.id
            LEFT JOIN slices s ON s.project_id = r.project_id AND s.key = r.slice_key
            {'WHERE ' + ' AND '.join(where) if where else ''}
            ORDER BY r.date DESC, r.updated_at DESC, r.round DESC""",
        params,
    )
    out = [{**r, "resolved": is_resolved(r)} for r in rows]
    if open_only:
        out = [r for r in out if not r["resolved"]]
    return out[:limit] if limit else out


def get_slice_reviews(project_id: str, slice_key: str) -> list[dict[str, Any]]:
    """All review rounds of one slice, newest round first, with parsed comments."""
    rows = sorted(list_reviews(project_id=project_id, slice_key=slice_key), key=lambda r: -r["round"])
    out = []
    for r in rows:
        doc = get_doc(project_id, r["docPath"])
        content = doc["content"] if doc else ""
        out.append({**r, "content": content, "summary": review_summary(parse_doc(content)[1]), "comments": parse_review_comments(content)})
    return out


def set_review_comment(project: str, slice_key: str, rnd: int, index: int, done: bool, expect_text: str | None = None) -> dict[str, Any]:
    """Marks one comment resolved (or open again): the review file first, then the database.

    `expect_text` guards against the file having changed since the page was loaded.
    """
    p = get_project(project)
    if not p["localPath"]:
        raise ProManError("invalid", "Project is not linked to a local folder.")
    key = slice_key.strip().upper()
    row = db.one("SELECT * FROM reviews WHERE project_id = ? AND slice_key = ? AND round = ?", (p["id"], key, rnd))
    if not row:
        raise ProManError("not_found", f"No review round {rnd} for {key}. Sync docs if you just wrote it.")
    root = os.path.realpath(os.path.join(p["localPath"], DOCS_DIR))
    file = os.path.normpath(os.path.join(root, row["docPath"]))
    if not inside(root, file):
        raise ProManError("invalid", "Review path escapes project-docs/.")
    try:
        raw = read_text(file)
    except OSError:
        raise ProManError("not_found", f"{DOCS_DIR}/{row['docPath']} no longer exists. Sync docs.") from None
    comments = parse_review_comments(raw)
    comment = comments[index] if 0 <= index < len(comments) else None
    if not comment or (expect_text is not None and comment["text"] != expect_text):
        raise ProManError("conflict", f"{DOCS_DIR}/{row['docPath']} has changed. Sync docs and try again.")
    nxt = set_comment_done(raw, index, done)
    assert nxt is not None
    if nxt != raw:
        write_text(file, nxt)

    now = now_iso()
    counts = count_comments(parse_review_comments(nxt))
    db.run("UPDATE docs SET content = ?, hash = ?, updated_at = ? WHERE project_id = ? AND path = ?", (nxt, hash_of(nxt), now, p["id"], row["docPath"]))
    db.run(
        "UPDATE reviews SET total = ?, open = ?, must_open = ?, should_open = ?, nit_open = ?, updated_at = ? WHERE id = ?",
        (counts["total"], counts["open"], counts["mustOpen"], counts["shouldOpen"], counts["nitOpen"], now, row["id"]),
    )
    db.run("UPDATE projects SET updated_at = ? WHERE id = ?", (now, p["id"]))
    return next(r for r in get_slice_reviews(p["id"], key) if r["round"] == rnd)
