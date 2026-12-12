"""Review file parsing: checklist comments with severity and location, counts and the summary."""

import re
from typing import Any

_ITEM = re.compile(r"^(\s*[-*]\s+)\[( |x|X)\](\s+.*)?$")
_SEVERITY = re.compile(r"^\*\*(must|should|nit)\*\*\s*", re.I)
_LOCATION = re.compile(r"^`([^`]+)`\s*")


def parse_review_comments(raw: str) -> list[dict[str, Any]]:
    """Checklist items of a review file.

    Only items under "## Comments" count when that section exists; otherwise every checklist item in
    the body does. Items without a severity are `should`. Indented lines after an item belong to it.
    `line` is the 0-based line in the raw file.
    """
    lines = re.split(r"\r?\n", raw)
    start = 0
    if lines and lines[0].strip() == "---":
        end = next((i for i, l in enumerate(lines) if i > 0 and l.strip() == "---"), -1)
        if end > 0:
            start = end + 1
    has_section = any(re.match(r"^##\s+comments\s*$", l, re.I) for l in lines[start:])
    out: list[dict[str, Any]] = []
    in_section = not has_section
    fence = False
    current: dict[str, Any] | None = None

    for i in range(start, len(lines)):
        l = lines[i]
        if re.match(r"^\s*(```|~~~)", l):
            fence = not fence
        if fence:
            if current is not None and re.match(r"^\s{2,}", l):
                current["text"] += "\n" + l.strip()
            continue
        heading = re.match(r"^(#{1,6})\s+(.*)$", l)
        if heading:
            current = None
            if has_section and len(heading.group(1)) <= 2:
                in_section = bool(re.match(r"^comments\s*$", heading.group(2).strip(), re.I))
            continue
        if not in_section:
            continue
        m = _ITEM.match(l)
        if m:
            rest = (m.group(3) or "").strip()
            severity = "should"
            sev = _SEVERITY.match(rest)
            if sev:
                severity = sev.group(1).lower()
                rest = rest[sev.end():]
            location = None
            loc = _LOCATION.match(rest)
            if loc:
                location = loc.group(1)
                rest = rest[loc.end():]
            rest = re.sub(r"^[:—–-]\s*", "", rest)
            current = {"index": len(out), "line": i, "done": m.group(2) != " ", "severity": severity, "location": location, "text": rest}
            out.append(current)
            continue
        if current is not None and l.strip() and re.match(r"^\s{2,}", l) and not re.match(r"^\s*[-*]\s", l):
            current["text"] += "\n" + l.strip()
        elif current is not None and l.strip():
            current = None
    return out


def count_comments(comments: list[dict[str, Any]]) -> dict[str, int]:
    open_ = [c for c in comments if not c["done"]]
    return {
        "total": len(comments),
        "open": len(open_),
        "mustOpen": sum(1 for c in open_ if c["severity"] == "must"),
        "shouldOpen": sum(1 for c in open_ if c["severity"] == "should"),
        "nitOpen": sum(1 for c in open_ if c["severity"] == "nit"),
    }


def review_summary(body: str) -> str | None:
    m = re.search(r"^##\s+summary\s*$(.*?)(?=^##\s|\Z)", body, re.I | re.M | re.S)
    s = m.group(1).strip() if m else ""
    return s or None


def set_comment_done(raw: str, index: int, done: bool) -> str | None:
    """Sets the checkbox of comment `index`; None if the file has no such comment."""
    comments = parse_review_comments(raw)
    if index < 0 or index >= len(comments):
        return None
    c = comments[index]
    lines = re.split(r"(?<=\n)", raw)
    lines[c["line"]] = re.sub(r"\[( |x|X)\]", "[x]" if done else "[ ]", lines[c["line"]], count=1)
    return "".join(lines)
