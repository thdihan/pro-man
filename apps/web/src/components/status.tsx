import type { FeatureStatus, ProjectStatus } from "@proman/core";
import { FEATURE_STATUS_META, PROJECT_STATUS_META, relativeDue } from "@/lib/status";
import { Chip, cx } from "./ui";

export function ProjectStatusChip({ status }: { status: ProjectStatus }) {
  const m = PROJECT_STATUS_META[status];
  return <Chip color={m.color} label={m.label} />;
}

export function FeatureStatusChip({ status }: { status: FeatureStatus }) {
  const m = FEATURE_STATUS_META[status];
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
