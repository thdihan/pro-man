"""Statuses, priorities and other fixed values. Kept in step with packages/core/src/constants.ts."""

PROJECT_STATUSES = [
    "idea",
    "planning",
    "ready",
    "in_development",
    "in_review",
    "done",
    "maintenance",
    "on_hold",
    "archived",
]

# Slice statuses, in board-column order. `dropped` is hidden from the board.
SLICE_STATUSES = ["backlog", "todo", "in_progress", "in_review", "changes_requested", "done", "dropped"]

# Feature state is derived from its slices.
FEATURE_STATES = ["not_planned", "planned", "in_progress", "done"]

PRIORITIES = ["low", "medium", "high", "urgent"]

DOCS_DIR = "project-docs"

# Review verdicts, set by project-mentor in a review file's front-matter.
REVIEW_VERDICTS = ["changes_requested", "approved", "commented"]

# Review comment severities. A review is resolved when no `must`/`should` comment is open.
COMMENT_SEVERITIES = ["must", "should", "nit"]
