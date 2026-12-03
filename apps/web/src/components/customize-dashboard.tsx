"use client";

import { ArrowDown, ArrowUp, SlidersHorizontal, X } from "lucide-react";
import { useState, useTransition } from "react";
import { saveLayoutAction } from "@/app/actions";
import type { LayoutItem, WidgetSize } from "@/widgets/registry";
import { Button, cx } from "./ui";

type Meta = { id: string; title: string; description: string; defaultSize: WidgetSize };
const SIZES: { value: WidgetSize; label: string }[] = [
  { value: "sm", label: "S" },
  { value: "md", label: "M" },
  { value: "lg", label: "L" },
  { value: "full", label: "Full" },
];

export function CustomizeDashboard({ widgets, layout }: { widgets: Meta[]; layout: LayoutItem[] }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(layout);
  const [pending, start] = useTransition();
  const hidden = widgets.filter((w) => !items.some((i) => i.id === w.id));
  const byId = new Map(widgets.map((w) => [w.id, w]));

  const move = (idx: number, dir: -1 | 1) =>
    setItems((xs) => {
      const next = [...xs];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return xs;
      [next[idx], next[j]] = [next[j]!, next[idx]!];
      return next;
    });

  const save = () =>
    start(async () => {
      await saveLayoutAction(items);
      setOpen(false);
    });

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SlidersHorizontal className="size-4" strokeWidth={1.75} /> Customize
      </Button>
      {open && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="Customize dashboard"
            className="flex h-full w-full max-w-sm flex-col border-l border-hairline bg-surface-1 shadow-[var(--popover-shadow)]"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex h-12 items-center justify-between border-b border-hairline px-4">
              <h2 className="text-[14px] font-medium">Customize dashboard</h2>
              <Button variant="ghost" className="px-2" onClick={() => setOpen(false)} aria-label="Close">
                <X className="size-4" />
              </Button>
            </header>
            <div className="flex-1 overflow-y-auto p-4">
              <p className="mb-2 text-[12px] font-medium text-ink-tertiary">Shown</p>
              <ul className="space-y-1">
                {items.map((it, idx) => {
                  const w = byId.get(it.id);
                  if (!w) return null;
                  return (
                    <li key={it.id} className="flex items-center gap-2 rounded-md border border-hairline bg-surface-2 px-2 py-1.5">
                      <span className="min-w-0 flex-1 truncate text-[13px]">{w.title}</span>
                      <div className="flex rounded-sm border border-hairline" role="group" aria-label={`${w.title} size`}>
                        {SIZES.map((s) => (
                          <button
                            key={s.value}
                            onClick={() => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, size: s.value } : x)))}
                            aria-pressed={it.size === s.value}
                            className={cx("h-6 px-1.5 text-[11px]", it.size === s.value ? "bg-surface-4 text-ink" : "text-ink-subtle hover:text-ink")}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <button className="p-1 text-ink-subtle hover:text-ink disabled:opacity-30" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move up">
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button className="p-1 text-ink-subtle hover:text-ink disabled:opacity-30" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Move down">
                        <ArrowDown className="size-3.5" />
                      </button>
                      <button className="p-1 text-ink-subtle hover:text-danger" onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} aria-label={`Hide ${w.title}`}>
                        <X className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {hidden.length > 0 && (
                <>
                  <p className="mt-6 mb-2 text-[12px] font-medium text-ink-tertiary">Available</p>
                  <ul className="space-y-1">
                    {hidden.map((w) => (
                      <li key={w.id}>
                        <button
                          onClick={() => setItems((xs) => [...xs, { id: w.id, size: w.defaultSize }])}
                          className="flex w-full flex-col items-start rounded-md border border-dashed border-hairline-strong px-3 py-2 text-left hover:bg-surface-2"
                        >
                          <span className="text-[13px] text-ink">+ {w.title}</span>
                          <span className="text-[12px] text-ink-subtle">{w.description}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <footer className="flex justify-between gap-2 border-t border-hairline p-4">
              <Button variant="ghost" onClick={() => setItems(widgets.map((w) => ({ id: w.id, size: w.defaultSize })))}>
                Reset
              </Button>
              <Button variant="primary" onClick={save} disabled={pending}>
                {pending ? "Saving…" : "Save layout"}
              </Button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
