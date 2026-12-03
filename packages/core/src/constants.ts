/** Client-safe constants and types (no DB imports). */
export const PROJECT_STATUSES = [
  "idea",
  "planning",
  "ready",
  "in_development",
  "in_review",
  "done",
  "maintenance",
  "on_hold",
  "archived",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Slice statuses, in board-column order. `dropped` is hidden from the board. */
export const SLICE_STATUSES = ["backlog", "todo", "in_progress", "in_review", "changes_requested", "done", "dropped"] as const;
export type SliceStatus = (typeof SLICE_STATUSES)[number];
export const BOARD_COLUMNS = SLICE_STATUSES.filter((s) => s !== "dropped");

/** Feature state is derived from its slices. */
export const FEATURE_STATES = ["not_planned", "planned", "in_progress", "done"] as const;
export type FeatureState = (typeof FEATURE_STATES)[number];

export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const DOCS_DIR = "project-docs";

/** Review verdicts, set by project-mentor in a review file's front-matter. */
export const REVIEW_VERDICTS = ["changes_requested", "approved", "commented"] as const;
export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number];

/** Review comment severities. A review is resolved when no `must`/`should` comment is open. */
export const COMMENT_SEVERITIES = ["must", "should", "nit"] as const;
export type CommentSeverity = (typeof COMMENT_SEVERITIES)[number];
