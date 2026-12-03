import type { CheckItem } from "@proman/core";
import { Check, TriangleAlert, X } from "lucide-react";

export function LinkChecklist({ checks }: { checks: CheckItem[] }) {
  return (
    <ul className="space-y-2 text-[13px]">
      {checks.map((c) => (
        <li key={c.label} className="flex gap-2">
          {c.level === "ok" ? (
            <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-label="OK" />
          ) : c.level === "warn" ? (
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-label="Warning" />
          ) : (
            <X className="mt-0.5 size-3.5 shrink-0 text-danger" aria-label="Problem" />
          )}
          <span className="min-w-0 break-words text-ink-muted">{c.label}</span>
        </li>
      ))}
    </ul>
  );
}
