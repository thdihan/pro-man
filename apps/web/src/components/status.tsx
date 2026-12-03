import type { FeatureState, ProjectStatus, ReviewVerdict, SliceStatus } from "@proman/core/schema-public";
import { FEATURE_STATE_META, PROJECT_STATUS_META, relativeDue, REVIEW_VERDICT_META, SLICE_STATUS_META } from "@/lib/status";
import { Chip, cx } from "./ui";

export function ProjectStatusChip({ status }: { status: ProjectStatus }) {
  const m = PROJECT_STATUS_META[status];
  return <Chip color={m.color} label={m.label} />;
}

export function SliceStatusChip({ status }: { status: SliceStatus }) {
  const m = SLICE_STATUS_META[status];
  return <Chip color={m.color} label={m.label} />;
}

export function FeatureStateChip({ state }: { state: FeatureState }) {
  const m = FEATURE_STATE_META[state];
  return <Chip color={m.color} label={m.label} />;
}

export function VerdictChip({ verdict }: { verdict: ReviewVerdict }) {
  const m = REVIEW_VERDICT_META[verdict];
  return <Chip color={m.color} label={m.label} />;
}

export function StatusDot({ status }: { status: ProjectStatus }) {
  return <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: PROJECT_STATUS_META[status].color }} />;
}

export function Due({ due }: { due: string }) {
  const r = relativeDue(due);
  return (
    <time
      dateTime={due}
      title={due}
      className={cx("text-[12px] tabular-nums whitespace-nowrap", r.tone === "danger" ? "text-danger" : r.tone === "warning" ? "text-warning" : "text-ink-subtle")}
    >
      {r.text}
    </time>
  );
}
