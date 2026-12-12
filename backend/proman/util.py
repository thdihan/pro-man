"""Small helpers shared by the domain modules."""

import hashlib
import os
from datetime import datetime, timezone


def now_iso() -> str:
    """UTC timestamp in the same format as JavaScript's toISOString(): 2026-12-04T09:12:00.000Z."""
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def hash_of(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def read_text(path: str) -> str:
    """Reads a file exactly as stored (no newline translation), so hashes match what's on disk."""
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def write_text(path: str, content: str, exclusive: bool = False) -> None:
    with open(path, "x" if exclusive else "w", encoding="utf-8", newline="") as f:
        f.write(content)


def inside(root: str, path: str) -> bool:
    """True when `path` (already resolved) is strictly inside `root`."""
    return path.startswith(root.rstrip(os.sep) + os.sep)
