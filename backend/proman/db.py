"""SQLite storage shared by the REST API and the MCP server.

The database file is $PROMAN_DB or ~/.proman/proman.db. Each thread gets its own connection in
autocommit mode; the schema is created or migrated on first use. Rows come back as dicts with the
camelCase keys the web app has always used (local_path → localPath, feature_seq → sliceSeq, …).
"""

import os
import sqlite3
import threading
from typing import Any

SCHEMA_VERSION = 3

# Derived tables (docs, features, slices, reviews) can be dropped freely: the next sync rebuilds them.
MIGRATIONS: dict[int, list[str]] = {
    2: ["DROP TABLE IF EXISTS features", "UPDATE projects SET last_synced_at = NULL"],
    3: ["UPDATE projects SET last_synced_at = NULL"],
}

NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))"

BOOTSTRAP_SQL = [
    f"""CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'idea',
    previous_status TEXT,
    idea TEXT,
    due_date TEXT,
    local_path TEXT,
    linked_at TEXT,
    last_synced_at TEXT,
    feature_seq INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT {NOW},
    updated_at TEXT NOT NULL DEFAULT {NOW}
  )""",
    f"""CREATE TABLE IF NOT EXISTS docs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    hash TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT {NOW}
  )""",
    "CREATE UNIQUE INDEX IF NOT EXISTS docs_project_path ON docs(project_id, path)",
    f"""CREATE TABLE IF NOT EXISTS features (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    priority TEXT,
    due TEXT,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT {NOW}
  )""",
    "CREATE UNIQUE INDEX IF NOT EXISTS features_project_slug ON features(project_id, slug)",
    f"""CREATE TABLE IF NOT EXISTS slices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    seq INTEGER NOT NULL,
    title TEXT NOT NULL,
    feature_slug TEXT,
    status TEXT NOT NULL DEFAULT 'backlog',
    priority TEXT NOT NULL DEFAULT 'medium',
    sort_order INTEGER,
    due TEXT,
    ac_total INTEGER NOT NULL DEFAULT 0,
    ac_done INTEGER NOT NULL DEFAULT 0,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT {NOW}
  )""",
    "CREATE UNIQUE INDEX IF NOT EXISTS slices_project_key ON slices(project_id, key)",
    f"""CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    slice_key TEXT NOT NULL,
    round INTEGER NOT NULL,
    verdict TEXT NOT NULL DEFAULT 'commented',
    commit_ref TEXT,
    date TEXT,
    total INTEGER NOT NULL DEFAULT 0,
    open INTEGER NOT NULL DEFAULT 0,
    must_open INTEGER NOT NULL DEFAULT 0,
    should_open INTEGER NOT NULL DEFAULT 0,
    nit_open INTEGER NOT NULL DEFAULT 0,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT {NOW}
  )""",
    "CREATE UNIQUE INDEX IF NOT EXISTS reviews_project_slice_round ON reviews(project_id, slice_key, round)",
    "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
]

# Column → JSON key, where the plain snake→camel rule doesn't give the historical name.
_RENAMES = {"feature_seq": "sliceSeq", "commit_ref": "commit"}


def _camel(col: str) -> str:
    if col in _RENAMES:
        return _RENAMES[col]
    head, *rest = col.split("_")
    return head + "".join(w.capitalize() for w in rest)


def _row_factory(cursor: sqlite3.Cursor, row: tuple) -> dict[str, Any]:
    return {_camel(d[0]): v for d, v in zip(cursor.description, row)}


def db_path() -> str:
    return os.environ.get("PROMAN_DB") or os.path.join(os.path.expanduser("~"), ".proman", "proman.db")


_local = threading.local()
_init_lock = threading.Lock()
_initialized: set[str] = set()


def _migrate(conn: sqlite3.Connection) -> None:
    version = conn.execute("PRAGMA user_version").fetchone()
    version = int(next(iter(version.values())) if isinstance(version, dict) else version[0])
    has_projects = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='projects'").fetchone()
    if has_projects:
        for v in range(max(version, 1) + 1, SCHEMA_VERSION + 1):
            for stmt in MIGRATIONS.get(v, []):
                conn.execute(stmt)
    for stmt in BOOTSTRAP_SQL:
        conn.execute(stmt)
    if version != SCHEMA_VERSION:
        conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def conn() -> sqlite3.Connection:
    """This thread's connection to the current database (re-opened if PROMAN_DB changed)."""
    path = db_path()
    c: sqlite3.Connection | None = getattr(_local, "conn", None)
    if c is not None and getattr(_local, "path", None) == path:
        return c
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    c = sqlite3.connect(path, isolation_level=None, check_same_thread=False, timeout=5)
    c.row_factory = _row_factory
    c.execute("PRAGMA journal_mode = WAL")
    c.execute("PRAGMA foreign_keys = ON")
    c.execute("PRAGMA busy_timeout = 5000")
    with _init_lock:
        if path not in _initialized:
            _migrate(c)
            _initialized.add(path)
    _local.conn, _local.path = c, path
    return c


def query(sql: str, params: tuple | list = ()) -> list[dict[str, Any]]:
    return conn().execute(sql, params).fetchall()


def one(sql: str, params: tuple | list = ()) -> dict[str, Any] | None:
    return conn().execute(sql, params).fetchone()


def run(sql: str, params: tuple | list = ()) -> sqlite3.Cursor:
    return conn().execute(sql, params)
