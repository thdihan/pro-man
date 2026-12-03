"use client";

import { BOARD_COLUMNS, SLICE_STATUSES, type Priority, type ReviewVerdict, type SliceStatus } from "@proman/core/schema-public";
import { ChevronDown, ListChecks, MessageSquare, SignalHigh, SignalLow, SignalMedium, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition, type DragEvent } from "react";
import { setSliceStatusAction } from "@/app/actions";
import { SLICE_STATUS_META } from "@/lib/status";
import { Due } from "./status";
import { Chip, cx, IdToken } from "./ui";

export type BoardSlice = {
  key: string;
  title: string;
  status: SliceStatus;
  priority: Priority;
  due: string | null;
  acTotal: number;
  acDone: number;
  featureSlug: string | null;
  featureTitle: string | null;
  projectId: string;
  projectPrefix: string;
  review: { round: number; verdict: ReviewVerdict; blocking: number; mustOpen: number } | null;
};

const PRIORITY_ICON: Record<Priority, { icon: typeof SignalLow; label: string; className: string }> = {
  low: { icon: SignalLow, label: "Low priority", className: "text-ink-tertiary" },
  medium: { icon: SignalMedium, label: "Medium priority", className: "text-ink-subtle" },
  high: { icon: SignalHigh, label: "High priority", className: "text-ink-muted" },
  urgent: { icon: TriangleAlert, label: "Urgent", className: "text-danger" },
};

export function Board({ slices: initial, showProject = false, action }: { slices: BoardSlice[]; showProject?: boolean; action?: React.ReactNode }) {
  const [slices, setSlices] = useState(initial);
  const [feature, setFeature] = useState<string>("");
  const [over, setOver] = useState<SliceStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setSlices(initial);
  }

  const features = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of initial) if (s.featureSlug) m.set(s.featureSlug, s.featureTitle ?? s.featureSlug);
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [initial]);

  const visible = slices.filter((s) => s.status !== "dropped" && (!feature || s.featureSlug === feature));

  const move = (s: BoardSlice, status: SliceStatus) => {
    if (s.status === status) return;
    const before = slices;
    setError(null);
    setSlices((xs) => xs.map((x) => (x.key === s.key && x.projectId === s.projectId ? { ...x, status } : x)));
    start(async () => {
      const r = await setSliceStatusAction(s.projectId, s.key, status);
      if (!r.ok) {
        setSlices(before);
        setError(`${s.key}: ${r.error}`);
      }
    });
  };

  const onDrop = (e: DragEvent, status: SliceStatus) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData("text/x-slice");
    const s = slices.find((x) => `${x.projectId}:${x.key}` === id);
    if (s) move(s, status);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {features.length > 0 && (
          <label className="relative inline-flex items-center text-[13px]">
            <span className="sr-only">Filter by feature</span>
            <select
              value={feature}
              onChange={(e) => setFeature(e.target.value)}
              className="h-8 appearance-none rounded-md border border-hairline bg-surface-1 pr-8 pl-3 text-ink hover:border-hairline-strong"
            >
              <option value="">All features</option>
              {features.map(([slug, title]) => (
                <option key={slug} value={slug}>
                  {title}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 size-3.5 text-ink-subtle" />
          </label>
        )}
        <p className="text-[12px] text-ink-subtle">
          Drag a card to change its status, or use the menu on each card. Changes are written to the slice file.
        </p>
        {error && (
          <p role="alert" className="text-[12px] text-danger">
            {error}
          </p>
        )}
        {action && <div className="ml-auto">{action}</div>}
      </div>

      <div className="-mx-4 flex min-h-0 flex-1 gap-3 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6">
        {BOARD_COLUMNS.map((status) => {
          const items = visible.filter((s) => s.status === status);
          const meta = SLICE_STATUS_META[status];
          return (
            <section
              key={status}
              aria-label={`${meta.label}, ${items.length} ${items.length === 1 ? "slice" : "slices"}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
              }}
              onDrop={(e) => onDrop(e, status)}
              className={cx(
                "flex min-w-[176px] flex-1 basis-0 flex-col rounded-lg border transition-colors duration-150",
                over === status ? "border-hairline-strong bg-surface-2" : "border-transparent bg-surface-1/60",
              )}
            >
              <header className="flex h-10 items-center justify-between px-3">
                <Chip color={meta.color} label={meta.label} />
                <span className="text-[12px] tabular-nums text-ink-tertiary">{items.length}</span>
              </header>
              <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
                {items.map((s) => (
                  <Card key={`${s.projectId}:${s.key}`} slice={s} showProject={showProject} onMove={(st) => move(s, st)} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Card({ slice: s, showProject, onMove }: { slice: BoardSlice; showProject: boolean; onMove: (s: SliceStatus) => void }) {
  const P = PRIORITY_ICON[s.priority];
  const acComplete = s.acTotal > 0 && s.acDone === s.acTotal;
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/x-slice", `${s.projectId}:${s.key}`);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="group relative cursor-grab rounded-md border border-hairline bg-surface-1 p-3 transition-colors duration-150 hover:border-hairline-strong active:cursor-grabbing"
    >
      <div className="flex items-center gap-2">
        <IdToken>{s.key}</IdToken>
        {showProject && <span className="truncate text-[12px] text-ink-tertiary">{s.projectPrefix}</span>}
        <label className="relative ml-auto opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <span className="sr-only">Move {s.key} to</span>
          <select
            value={s.status}
            onChange={(e) => onMove(e.target.value as SliceStatus)}
            className="relative z-10 h-6 w-6 cursor-pointer appearance-none rounded-sm bg-transparent text-transparent hover:bg-surface-3"
          >
            {SLICE_STATUSES.map((st) => (
              <option key={st} value={st} className="text-ink">
                {SLICE_STATUS_META[st].label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute inset-0 m-auto size-3.5 text-ink-subtle" />
        </label>
      </div>
      <Link
        href={`/projects/${s.projectId}/slices/${s.key}`}
        draggable={false}
        className="mt-2 line-clamp-2 block text-[13px] leading-snug text-ink after:absolute after:inset-0 hover:underline"
      >
        {s.title}
      </Link>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-subtle">
        <P.icon className={cx("size-3.5 shrink-0", P.className)} aria-label={P.label} />
        {s.acTotal > 0 && (
          <span className={cx("inline-flex items-center gap-1 tabular-nums", acComplete && "text-success")} title="Acceptance criteria checked">
            <ListChecks className="size-3.5" aria-hidden />
            {s.acDone}/{s.acTotal}
          </span>
        )}
        {s.due && <Due due={s.due} />}
        {s.review && s.review.blocking > 0 && (
          <span
            className={cx("inline-flex items-center gap-1 tabular-nums", s.review.mustOpen ? "text-danger" : "text-warning")}
            title={`Review round ${s.review.round}: ${s.review.blocking} open ${s.review.blocking === 1 ? "comment" : "comments"}`}
          >
            <MessageSquare className="size-3.5" aria-hidden />
            {s.review.blocking}
            <span className="sr-only"> open review comments</span>
          </span>
        )}
      </div>
      {s.featureTitle && <p className="mt-1.5 truncate text-[12px] text-ink-tertiary">{s.featureTitle}</p>}
    </li>
  );
}
