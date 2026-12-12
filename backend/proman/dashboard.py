"""Dashboard data: counts, slices in flight, recent reviews, deadlines, and stored settings."""

import json
from typing import Any

from . import db
from .projects import list_projects
from .reviews import list_reviews
from .slices import list_features, list_slices

ACTIVE = ("planning", "ready", "in_development", "in_review")


def dashboard_stats() -> dict[str, Any]:
    projects = list_projects()
    by_status: dict[str, int] = {}
    for p in projects:
        by_status[p["status"]] = by_status.get(p["status"], 0) + 1
    return {
        "total": len(projects),
        "ongoing": sum(1 for p in projects if p["status"] in ACTIVE),
        "done": sum(1 for p in projects if p["status"] in ("done", "maintenance")),
        "ideas": sum(1 for p in projects if p["status"] == "idea"),
        "byStatus": by_status,
    }


def in_progress_slices(limit: int = 12) -> list[dict[str, Any]]:
    rows = [s for s in list_slices() if s["status"] in ("in_progress", "in_review", "changes_requested")]
    return sorted(rows, key=lambda s: s["updatedAt"], reverse=True)[:limit]


def recent_reviews(limit: int = 8) -> list[dict[str, Any]]:
    """Latest review round per slice: open ones first, then newest."""
    latest: dict[str, dict[str, Any]] = {}
    for r in list_reviews():
        k = f"{r['projectId']}:{r['sliceKey']}"
        if k not in latest or r["round"] > latest[k]["round"]:
            latest[k] = r
    rows = sorted(latest.values(), key=lambda r: r["date"] or r["updatedAt"], reverse=True)
    return sorted(rows, key=lambda r: r["resolved"])[:limit]


def upcoming_deadlines(limit: int = 10) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for p in list_projects():
        if p["dueDate"] and p["status"] not in ("done", "archived", "maintenance"):
            items.append({"kind": "project", "key": p["prefix"], "title": p["name"], "due": p["dueDate"], "projectId": p["id"], "href": f"/projects/{p['id']}"})
    for f in list_features():
        if f["due"] and f["state"] != "done":
            from urllib.parse import quote

            items.append({"kind": "feature", "key": f["slug"], "title": f["title"], "due": f["due"], "projectId": f["projectId"],
                          "href": f"/projects/{f['projectId']}/docs?path={quote(f['docPath'], safe='')}"})
    for s in list_slices():
        if s["due"] and s["status"] not in ("done", "dropped"):
            items.append({"kind": "slice", "key": s["key"], "title": s["title"], "due": s["due"], "projectId": s["projectId"],
                          "href": f"/projects/{s['projectId']}/slices/{s['key']}"})
    return sorted(items, key=lambda i: i["due"])[:limit]


def get_setting(key: str, fallback: Any = None) -> Any:
    row = db.one("SELECT value FROM settings WHERE key = ?", (key,))
    if not row:
        return fallback
    try:
        return json.loads(row["value"])
    except ValueError:
        return fallback


def set_setting(key: str, value: Any) -> None:
    db.run(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, json.dumps(value, separators=(",", ":"), ensure_ascii=False)),
    )
