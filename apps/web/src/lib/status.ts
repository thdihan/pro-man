import type { CommentSeverity, FeatureState, Priority, ProjectStatus, ReviewVerdict, SliceStatus } from "@proman/core/schema-public";

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; color: string }> = {
  idea: { label: "Idea", color: "var(--color-st-idea)" },
  planning: { label: "Planning", color: "var(--color-st-planning)" },
  ready: { label: "Ready for dev", color: "var(--color-st-ready)" },
  in_development: { label: "In development", color: "var(--color-st-in-development)" },
  in_review: { label: "In review", color: "var(--color-st-in-review)" },
  done: { label: "Done", color: "var(--color-st-done)" },
  maintenance: { label: "Maintenance", color: "var(--color-st-maintenance)" },
  on_hold: { label: "On hold", color: "var(--color-st-on-hold)" },
  archived: { label: "Archived", color: "var(--color-st-archived)" },
};

export const SLICE_STATUS_META: Record<SliceStatus, { label: string; color: string }> = {
  backlog: { label: "Backlog", color: "var(--color-st-idea)" },
  todo: { label: "To do", color: "var(--color-st-ready)" },
  in_progress: { label: "In progress", color: "var(--color-st-in-development)" },
  in_review: { label: "In review", color: "var(--color-st-in-review)" },
  changes_requested: { label: "Changes requested", color: "var(--danger)" },
  done: { label: "Done", color: "var(--color-st-done)" },
  dropped: { label: "Dropped", color: "var(--color-st-archived)" },
};

export const FEATURE_STATE_META: Record<FeatureState, { label: string; color: string }> = {
  not_planned: { label: "Not planned", color: "var(--color-st-idea)" },
  planned: { label: "Planned", color: "var(--color-st-planning)" },
  in_progress: { label: "In progress", color: "var(--color-st-in-development)" },
  done: { label: "Done", color: "var(--color-st-done)" },
};

export const REVIEW_VERDICT_META: Record<ReviewVerdict, { label: string; color: string }> = {
  changes_requested: { label: "Changes requested", color: "var(--danger)" },
  approved: { label: "Approved", color: "var(--success)" },
  commented: { label: "Commented", color: "var(--color-st-idea)" },
};

/** must = blocks approval, should = expected before merging, nit = optional. */
export const SEVERITY_META: Record<CommentSeverity, { label: string; className: string; hint: string }> = {
  must: { label: "must", className: "text-danger border-danger/40", hint: "Must fix before approval" },
  should: { label: "should", className: "text-warning border-warning/40", hint: "Should fix before merging" },
  nit: { label: "nit", className: "text-ink-subtle border-hairline-strong", hint: "Optional polish" },
};

export const PRIORITY_LABEL: Record<Priority, string> = { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" };

/** "in 3d", "today", "2d overdue" + tone for deadline display. */
export function relativeDue(due: string, today = new Date()): { text: string; tone: "danger" | "warning" | "normal" } {
  const d = new Date(`${due}T00:00:00`);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((d.getTime() - t.getTime()) / 86_400_000);
  if (days < 0) return { text: `${-days}d overdue`, tone: "danger" };
  if (days === 0) return { text: "today", tone: "warning" };
  if (days <= 3) return { text: `in ${days}d`, tone: "warning" };
  if (days < 60) return { text: `in ${days}d`, tone: "normal" };
  return { text: d.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }), tone: "normal" };
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
