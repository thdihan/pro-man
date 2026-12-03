"use client";

import { PROJECT_STATUSES, type ProjectStatus } from "@proman/core/schema-public";
import { RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { setStatusAction, syncDocsAction } from "@/app/actions";
import { PROJECT_STATUS_META } from "@/lib/status";
import { Button, cx } from "./ui";

export function StatusSelect({ id, status }: { id: string; status: ProjectStatus }) {
  const [pending, start] = useTransition();
  const color = PROJECT_STATUS_META[status].color;
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Project status</span>
      <span aria-hidden className="pointer-events-none absolute left-2.5 size-1.5 rounded-full" style={{ backgroundColor: color }} />
      <select
        value={status}
        disabled={pending}
        onChange={(e) => start(() => setStatusAction(id, e.target.value))}
        className="h-8 appearance-none rounded-md border border-hairline bg-surface-2 pr-7 pl-6 text-[13px] font-medium text-ink hover:border-hairline-strong disabled:opacity-60"
      >
        {PROJECT_STATUSES.map((s) => (
          <option key={s} value={s}>
            {PROJECT_STATUS_META[s].label}
          </option>
        ))}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-2.5 text-[10px] text-ink-subtle">▼</span>
    </label>
  );
}

export function SyncButton({ id, linked }: { id: string; linked: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);

  const sync = () =>
    start(async () => {
      const r = await syncDocsAction(id);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      const { docs, added, updated, removed, features, warnings } = r.result;
      const parts = [`${docs} docs`, `${features} features`];
      const delta = [added && `+${added}`, updated && `~${updated}`, removed && `−${removed}`].filter(Boolean).join(" ");
      setMsg({
        tone: warnings.length ? "warn" : "ok",
        text: `Synced ${parts.join(", ")}${delta ? ` (${delta})` : ""}${warnings.length ? ` · ${warnings.length} warning${warnings.length > 1 ? "s" : ""}: ${warnings[0]}` : ""}`,
      });
    });

  return (
    <div className="flex items-center gap-2">
      {msg && (
        <span
          role="status"
          title={msg.text}
          className={cx("hidden max-w-[360px] truncate text-[12px] lg:inline", msg.tone === "error" ? "text-danger" : msg.tone === "warn" ? "text-warning" : "text-ink-subtle")}
        >
          {msg.text}
        </span>
      )}
      <Button onClick={sync} disabled={pending || !linked} title={linked ? "Re-read project-docs/ from the linked folder" : "Link a local folder first"}>
        <RefreshCw className={cx("size-3.5", pending && "animate-spin")} strokeWidth={2} />
        {pending ? "Syncing…" : "Sync docs"}
      </Button>
    </div>
  );
}
