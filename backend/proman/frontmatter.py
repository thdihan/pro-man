"""YAML front-matter parsing, compatible with gray-matter as the TypeScript core used it."""

import re
from datetime import date, datetime
from typing import Any

import yaml

_FM = re.compile(r"\A---[ \t]*\r?\n(.*?)(?:\r?\n)?^---[ \t]*(?:\r?\n|\Z)", re.S | re.M)


def parse_doc(raw: str) -> tuple[dict[str, Any], str, bool]:
    """Returns (data, body, ok). Invalid YAML gives ({}, raw, False) so the doc still shows as text."""
    m = _FM.match(raw)
    if not m:
        return {}, raw, True
    try:
        data = yaml.safe_load(m.group(1)) if m.group(1).strip() else {}
    except yaml.YAMLError:
        return {}, raw, False
    if not isinstance(data, dict):
        return {}, raw, False
    return data, raw[m.end():], True


def as_date(v: Any) -> str | None:
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    if isinstance(v, str) and re.match(r"^\d{4}-\d{2}-\d{2}", v):
        return v[:10]
    return None


def set_front_matter_field(raw: str, key: str, value: str) -> str:
    """Rewrites (or adds) `key: value` inside a Markdown file's front-matter block."""
    fm = re.match(r"^---\r?\n([\s\S]*?)\r?\n---", raw)
    if not fm:
        return f"---\n{key}: {value}\n---\n\n{raw}"
    block = fm.group(1)
    line = re.compile(rf"^{re.escape(key)}:.*$", re.M)
    nxt = line.sub(lambda _: f"{key}: {value}", block, count=1) if line.search(block) else f"{block}\n{key}: {value}"
    return raw[: fm.start(1)] + nxt + raw[fm.end(1):]
