import os

import pytest

from proman import db
from proman.errors import ProManError
from proman.manual import connect_folder, create_feature, create_slice, read_doc_asset, save_doc, scaffold_docs, unlink_project
from proman.projects import create_project, get_project, link_project, set_project_status, update_project, verify_link
from proman.prompts import project_next_steps
from proman.reviews import list_reviews, set_review_comment
from proman.slices import get_slice, list_features, list_slices, next_slice_id, set_slice_status
from proman.sync import sync_docs
from proman.util import read_text


def linked(repo):
    p = create_project("Todo App", "todo")
    link_project(p["id"], repo)
    return p


def test_create_project_validates():
    p = create_project("  Todo  ", "todo", "idea")
    assert p["prefix"] == "TODO" and p["name"] == "Todo" and p["id"].startswith("prj_") and p["status"] == "idea"
    with pytest.raises(ProManError) as e:
        create_project("Other", "TODO")
    assert e.value.code == "conflict"
    with pytest.raises(ProManError):
        create_project("Bad", "1X")
    assert get_project("todo")["id"] == p["id"]


def test_status_and_update():
    p = create_project("A", "AA")
    p = set_project_status(p["id"], "planning")
    assert p["status"] == "planning" and p["previousStatus"] == "idea"
    p = update_project(p["id"], {"dueDate": "2027-01-01"})
    assert p["dueDate"] == "2027-01-01" and p["idea"] is None


def test_sync_reads_everything(repo):
    p = linked(repo)
    r = sync_docs(p["id"])
    assert (r["docs"], r["features"], r["slices"], r["reviews"]) == (6, 1, 2, 1)
    assert any('unknown status "weird"' in w for w in r["warnings"])
    s1, s2 = list_slices(project_id=p["id"])
    assert s1["key"] == "TODO-1" and (s1["acTotal"], s1["acDone"]) == (2, 1) and s1["sortOrder"] == 1
    assert s1["review"] == {"round": 1, "verdict": "changes_requested", "blocking": 2, "mustOpen": 1}
    assert s2["status"] == "backlog" and s2["featureSlug"] == "task-lists" and s2["title"] == "Rename lists"
    (f,) = list_features(p["id"])
    assert (f["state"], f["due"], f["priority"], f["sliceCount"]) == ("in_progress", "2027-01-15", "high", 2)
    (rv,) = list_reviews(p["id"])
    assert (rv["commit"], rv["date"], rv["mustOpen"], rv["shouldOpen"], rv["nitOpen"], rv["resolved"]) == ("1234567", "2026-12-01", 1, 1, 0, False)
    assert get_project(p["id"])["sliceSeq"] == 2
    # a second sync changes nothing
    again = sync_docs(p["id"])
    assert (again["added"], again["updated"], again["removed"]) == (0, 0, 0)


def test_slice_detail_and_status_write(repo):
    p = linked(repo)
    sync_docs(p["id"])
    d = get_slice("TODO", "todo-1")
    assert d["feature"]["slug"] == "task-lists" and [s["key"] for s in d["siblings"]] == ["TODO-2"]
    (rev,) = d["reviews"]
    assert rev["summary"] == "Close."
    assert [c["severity"] for c in rev["comments"]] == ["must", "nit", "should"]
    assert rev["comments"][0]["location"] == "src/a.ts:3" and rev["comments"][0]["text"] == "Validate input\ncontinues here"
    set_slice_status("TODO", "TODO-1", "done")
    raw = read_text(os.path.join(repo, "project-docs/slices/TODO-1-create-lists.md"))
    assert "status: done\n" in raw and "in_review" not in raw
    with pytest.raises(ProManError):
        set_slice_status("TODO", "TODO-1", "nope")


def test_review_comment_toggle(repo):
    p = linked(repo)
    sync_docs(p["id"])
    r = set_review_comment("TODO", "TODO-1", 1, 0, True, "Validate input\ncontinues here")
    assert r["mustOpen"] == 0 and r["comments"][0]["done"]
    assert "- [x] **must**" in read_text(os.path.join(repo, "project-docs/reviews/TODO-1-review-1.md"))
    with pytest.raises(ProManError) as e:
        set_review_comment("TODO", "TODO-1", 1, 2, True, "stale text")
    assert e.value.code == "conflict"


def test_manual_mode(tmp_path):
    root = str(tmp_path / "recipes")
    os.makedirs(root)
    p = create_project("Recipe Box", "RB", "Family recipes")
    r = connect_folder(p["id"], root)
    assert r["manifestWritten"] is False
    s = scaffold_docs(p["id"])
    assert "project-docs/README.md" in s["created"] and s["sync"]["docs"] == 5
    assert "Family recipes" in read_text(os.path.join(root, "project-docs/README.md"))
    f = create_feature(p["id"], "Scale servings", priority="high", due="2027-02-01")
    assert f["slug"] == "scale-servings"
    assert "- [Scale servings](scale-servings.md)" in read_text(os.path.join(root, "project-docs/features/README.md"))
    with pytest.raises(ProManError):
        create_feature(p["id"], "Scale servings")
    sl = create_slice(p["id"], "Double a recipe", feature="scale-servings", criteria="- Doubles amounts\n2. Keeps units", instructions="Add button")
    assert sl["key"] == "RB-1"
    raw = read_text(os.path.join(root, "project-docs", sl["path"]))
    assert "- [ ] Doubles amounts\n- [ ] Keeps units" in raw and "1. Add button" in raw and "order: 1" in raw
    assert next_slice_id("RB") == "RB-2"
    with pytest.raises(ProManError):
        create_slice(p["id"], "Bad date", due="tomorrow")
    doc = save_doc(p["id"], "notes/a.md", "# A", create=True)
    assert doc["path"] == "notes/a.md"
    with pytest.raises(ProManError) as e:
        save_doc(p["id"], "notes/a.md", "# B", expect_hash="0000")
    assert e.value.code == "conflict"
    with pytest.raises(ProManError):
        save_doc(p["id"], "../escape.md", "x", create=True)
    steps = project_next_steps("RB")
    assert steps and steps[0]["prompt"].startswith("/project-mentor")
    unlink_project(p["id"])
    assert get_project("RB")["localPath"] is None and list_slices(project_id=p["id"]) == []
    assert verify_link("RB")["ready"] is False


def test_connect_refuses_foreign_manifest(repo):
    other = create_project("Other", "OT")
    os.makedirs(os.path.join(repo, "project-docs"), exist_ok=True)
    with open(os.path.join(repo, "project-docs/.proman.json"), "w") as f:
        f.write('{"projectId": "prj_someoneelse", "prefix": "XX"}')
    with pytest.raises(ProManError) as e:
        connect_folder(other["id"], repo)
    assert e.value.code == "conflict" and "XX" in e.value.message


def test_assets_stay_inside(repo, tmp_path):
    p = linked(repo)
    with open(os.path.join(repo, "project-docs/flow.svg"), "w") as f:
        f.write("<svg/>")
    data, kind = read_doc_asset(p["id"], "flow.svg")
    assert data == b"<svg/>" and kind == "image/svg+xml"
    secret = tmp_path / "secret.png"
    secret.write_bytes(b"x")
    os.symlink(secret, os.path.join(repo, "project-docs/link.png"))
    for bad in ("../../secret.png", "link.png", "README.md"):
        with pytest.raises(ProManError):
            read_doc_asset(p["id"], bad)


def test_migrates_existing_schema(tmp_path, monkeypatch):
    """A v1 database (features with id/status columns) is upgraded: features rebuilt, projects kept, re-sync forced."""
    import sqlite3

    path = tmp_path / "old.db"
    old = sqlite3.connect(path)
    old.executescript("""
        CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, prefix TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'idea',
          previous_status TEXT, idea TEXT, due_date TEXT, local_path TEXT, linked_at TEXT, last_synced_at TEXT,
          feature_seq INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT 'x', updated_at TEXT NOT NULL DEFAULT 'x');
        CREATE TABLE features (id TEXT, status TEXT);
        INSERT INTO projects (id, name, prefix, last_synced_at) VALUES ('prj_old', 'Old', 'OLD', '2026-01-01');
        PRAGMA user_version = 1;
    """)
    old.close()
    monkeypatch.setenv("PROMAN_DB", str(path))
    assert db.one("PRAGMA user_version")["userVersion"] == db.SCHEMA_VERSION
    assert get_project("OLD")["lastSyncedAt"] is None
    assert "slug" in [c["name"] for c in db.query("PRAGMA table_info(features)")]
