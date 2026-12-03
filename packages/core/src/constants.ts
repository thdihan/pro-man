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

export const FEATURE_STATUSES = ["backlog", "planned", "in_progress", "in_review", "done", "dropped"] as const;
export type FeatureStatus = (typeof FEATURE_STATUSES)[number];

export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];
