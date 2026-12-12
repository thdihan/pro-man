"""Docs sync: reads <repo>/project-docs/**.md into the database.

Files are the source of truth: docs, features (features/*.md), slices (slices/*.md) and review
rounds (reviews/*.md) are rebuilt from them on every sync.
"""

import os
import re
from typing import Any

from . import db
from .constants import DOCS_DIR, PRIORITIES, REVIEW_VERDICTS, SLICE_STATUSES
from .errors import ProManError
from .frontmatter import as_date, parse_doc
from .review_parse import count_comments, parse_review_comments
from .util import hash_of, now_iso, read_text


def _walk(root: str) -> list[str]:
    out: list[str] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if not d.startswith(".") and d != "node_modules"]
        for name in filenames:
            if not name.startswith(".") and name.lower().endswith(".md"):
                out.append(os.path.join(dirpath, name))
    return out


def _title_of(body: str, data: dict[str, Any], path: str) -> str:
    t = data.get("title")
    if isinstance(t, str) and t.strip():
        return t.strip()
    h1 = re.search(r"^#\s+(.+)$", body, re.M)
    if h1:
        return h1.group(1).strip()
    return re.sub(r"\.md$", "", path.split("/")[-1], flags=re.I)


def _as_priority(v: Any) -> str | None:
    return v if isinstance(v, str) and v in PRIORITIES else None


def feature_slug_of(v: Any) -> str | None:
    """Feature slug from a `feature:` value: "task-lists", "features/task-lists.md" or "../features/task-lists.md"."""
    if not isinstance(v, str) or not v.strip():
        return None
    return re.sub(r"\.md$", "", v.strip().split("/")[-1], flags=re.I).lower()


def acceptance_progress(body: str) -> dict[str, int]:
    """Checklist items under "## Acceptance criteria" (or the whole body when there's no such section)."""
    section = re.search(r"^##\s+acceptance criteria\s*$(.*?)(?=^##\s|\Z)", body, re.I | re.M | re.S)
    text = section.group(1) if section else body
    items = re.findall(r"^\s*[-*]\s+\[( |x|X)\]", text, re.M)
    return {"total": len(items), "done": sum(1 for m in items if m != " ")}


def _js_str(v: Any) -> str:
    """String(v) as JavaScript would print it, for warnings that quote front-matter values."""
    if v is True:
        return "true"
    if v is False:
        return "false"
    if v is None:
        return "null"
    return str(v)


def sync_docs(project_id: str) -> dict[str, Any]:
    p = db.one("SELECT * FROM projects WHERE id = ?", (project_id,))
    if not p:
        raise ProManError("not_found", f"No project {project_id}.")
    if not p["localPath"]:
        raise ProManError("invalid", "Project is not linked to a local folder. Link it first.")
    root = os.path.join(p["localPath"], DOCS_DIR)
    if not os.path.exists(root):
        raise ProManError("invalid", f"{DOCS_DIR}/ not found in {p['localPath']}.")

    pid = p["id"]
    prefix = p["prefix"]
    warnings: list[str] = []
    existing = {d["path"]: d for d in db.query("SELECT id, path, hash FROM docs WHERE project_id = ?", (pid,))}
    seen: list[str] = []
    feature_slugs: list[str] = []
    slice_keys: list[str] = []
    slice_feature_refs: list[tuple[str, str]] = []
    review_ids: list[str] = []
    review_refs: list[tuple[str, str]] = []
    added = updated = 0
    max_seq = p["sliceSeq"]
    now = now_iso()

    def is_index(path: str) -> bool:
        return bool(re.search(r"(^|/)readme\.md$", path, re.I))

    c = db.conn()
    c.execute("BEGIN")
    try:
        for file in sorted(_walk(root)):
            path = os.path.relpath(file, root).replace(os.sep, "/")
            raw = read_text(file)
            h = hash_of(raw)
            data, body, ok = parse_doc(raw)
            if not ok:
                warnings.append(f"{path}: invalid front-matter, shown as plain text")
            title = _title_of(body, data, path)
            seen.append(path)

            prev = existing.get(path)
            if not prev:
                c.execute(
                    "INSERT INTO docs (project_id, path, title, content, hash, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (pid, path, title, raw, h, now),
                )
                added += 1
            elif prev["hash"] != h:
                c.execute("UPDATE docs SET title = ?, content = ?, hash = ?, updated_at = ? WHERE id = ?", (title, raw, h, now, prev["id"]))
                updated += 1

            if path.startswith("features/") and not is_index(path):
                slug = re.sub(r"\.md$", "", path[len("features/"):], flags=re.I).lower()
                if "id" in data or "status" in data:
                    warnings.append(f'{path}: feature docs no longer use "id"/"status"; plan the work as slices in slices/ instead')
                c.execute(
                    """INSERT INTO features (project_id, slug, title, priority, due, doc_path, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                       ON CONFLICT(project_id, slug) DO UPDATE SET title = excluded.title, priority = excluded.priority,
                       due = excluded.due, doc_path = excluded.doc_path, updated_at = excluded.updated_at""",
                    (pid, slug, title, _as_priority(data.get("priority")), as_date(data.get("due")), path, now),
                )
                feature_slugs.append(slug)

            if path.startswith("slices/") and not is_index(path):
                key = data["id"].strip().upper() if isinstance(data.get("id"), str) else None
                tail = key.split("-")[-1] if key else ""
                if not key or not re.fullmatch(r"\d+", tail):
                    warnings.append(f'{path}: slice needs an "id" like {prefix}-1 in its front-matter')
                    continue
                seq = int(tail)
                if key in slice_keys:
                    warnings.append(f"{path}: duplicate slice id {key}, skipped")
                    continue
                if not key.startswith(f"{prefix}-"):
                    warnings.append(f"{path}: id {key} does not use prefix {prefix}")
                max_seq = max(max_seq, seq)
                raw_status = data.get("status")
                status = raw_status if isinstance(raw_status, str) and raw_status in SLICE_STATUSES else "backlog"
                if raw_status and status != raw_status:
                    warnings.append(f'{path}: unknown status "{_js_str(raw_status)}", using backlog')
                feature_slug = feature_slug_of(data.get("feature"))
                if not feature_slug:
                    warnings.append(f'{path}: slice {key} has no "feature"')
                else:
                    slice_feature_refs.append((path, feature_slug))
                ac = acceptance_progress(body)
                order = data.get("order")
                sort_order = order if isinstance(order, int) and not isinstance(order, bool) else (
                    int(order) if isinstance(order, str) and re.fullmatch(r"-?\d+", order.strip()) else None
                )
                c.execute(
                    """INSERT INTO slices (project_id, key, seq, title, feature_slug, status, priority, sort_order, due,
                         ac_total, ac_done, doc_path, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                       ON CONFLICT(project_id, key) DO UPDATE SET seq = excluded.seq, title = excluded.title,
                         feature_slug = excluded.feature_slug, status = excluded.status, priority = excluded.priority,
                         sort_order = excluded.sort_order, due = excluded.due, ac_total = excluded.ac_total,
                         ac_done = excluded.ac_done, doc_path = excluded.doc_path, updated_at = excluded.updated_at""",
                    (pid, key, seq, title, feature_slug, status, _as_priority(data.get("priority")) or "medium", sort_order,
                     as_date(data.get("due")), ac["total"], ac["done"], path, now),
                )
                slice_keys.append(key)

            if path.startswith("reviews/") and not is_index(path):
                from_name = re.search(r"([A-Za-z][A-Za-z0-9]*-\d+)-review-(\d+)\.md$", path, re.I)
                key = (data["slice"] if isinstance(data.get("slice"), str) else (from_name.group(1) if from_name else "")).strip().upper()
                raw_round = data.get("round", from_name.group(2) if from_name else None)
                try:
                    rnd = int(raw_round) if not isinstance(raw_round, bool) and str(raw_round).strip().lstrip("-").isdigit() else None
                except (TypeError, ValueError):
                    rnd = None
                if not key or rnd is None or rnd < 1:
                    warnings.append(f'{path}: review needs "slice" and "round" in its front-matter (or a name like {prefix}-1-review-1.md)')
                    continue
                rid = f"{key}#{rnd}"
                if rid in review_ids:
                    warnings.append(f"{path}: duplicate review round {rnd} for {key}, skipped")
                    continue
                raw_verdict = data.get("verdict")
                verdict = raw_verdict if isinstance(raw_verdict, str) and raw_verdict in REVIEW_VERDICTS else "commented"
                if raw_verdict and verdict != raw_verdict:
                    warnings.append(f'{path}: unknown verdict "{_js_str(raw_verdict)}", using commented')
                counts = count_comments(parse_review_comments(raw))
                commit = data.get("commit")
                c.execute(
                    """INSERT INTO reviews (project_id, slice_key, round, verdict, commit_ref, date, total, open, must_open,
                         should_open, nit_open, doc_path, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                       ON CONFLICT(project_id, slice_key, round) DO UPDATE SET verdict = excluded.verdict,
                         commit_ref = excluded.commit_ref, date = excluded.date, total = excluded.total, open = excluded.open,
                         must_open = excluded.must_open, should_open = excluded.should_open, nit_open = excluded.nit_open,
                         doc_path = excluded.doc_path, updated_at = excluded.updated_at""",
                    (pid, key, rnd, verdict, None if commit is None else _js_str(commit), as_date(data.get("date")), counts["total"],
                     counts["open"], counts["mustOpen"], counts["shouldOpen"], counts["nitOpen"], path, now),
                )
                review_ids.append(rid)
                review_refs.append((path, key))

        for path, key in review_refs:
            if key not in slice_keys:
                warnings.append(f"{path}: review is for {key}, but there is no slice with that id")
        for path, slug in slice_feature_refs:
            if slug not in feature_slugs:
                warnings.append(f'{path}: feature "{slug}" has no features/{slug}.md')

        stale = [k for k in existing if k not in seen]
        for k in stale:
            c.execute("DELETE FROM docs WHERE project_id = ? AND path = ?", (pid, k))
        for row in c.execute("SELECT id, slug FROM features WHERE project_id = ?", (pid,)).fetchall():
            if row["slug"] not in feature_slugs:
                c.execute("DELETE FROM features WHERE id = ?", (row["id"],))
        for row in c.execute("SELECT id, key FROM slices WHERE project_id = ?", (pid,)).fetchall():
            if row["key"] not in slice_keys:
                c.execute("DELETE FROM slices WHERE id = ?", (row["id"],))
        for row in c.execute("SELECT id, slice_key, round FROM reviews WHERE project_id = ?", (pid,)).fetchall():
            if f"{row['sliceKey']}#{row['round']}" not in review_ids:
                c.execute("DELETE FROM reviews WHERE id = ?", (row["id"],))
        c.execute("UPDATE projects SET last_synced_at = ?, feature_seq = ?, updated_at = ? WHERE id = ?", (now, max_seq, now, pid))
        c.execute("COMMIT")
    except BaseException:
        c.execute("ROLLBACK")
        raise

    if "README.md" not in seen:
        warnings.append(f"{DOCS_DIR}/README.md is missing; it is the project's entry point")
    return {
        "docs": len(seen),
        "added": added,
        "updated": updated,
        "removed": len(stale),
        "features": len(feature_slugs),
        "slices": len(slice_keys),
        "reviews": len(review_ids),
        "warnings": warnings,
        "syncedAt": now,
    }


def list_docs(project_id: str) -> list[dict[str, Any]]:
    return db.query("SELECT path, title, updated_at FROM docs WHERE project_id = ? ORDER BY path ASC", (project_id,))


def get_doc(project_id: str, path: str) -> dict[str, Any] | None:
    return db.one("SELECT * FROM docs WHERE project_id = ? AND path = ?", (project_id, path))
