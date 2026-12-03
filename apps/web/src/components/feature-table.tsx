import type { Feature } from "@proman/core";
import Link from "next/link";
import { PRIORITY_LABEL } from "@/lib/status";
import { Due, FeatureStatusChip } from "./status";
import { cx, IdToken } from "./ui";

type Row = Feature & { projectName?: string };

export function FeatureTable({ rows, showProject = false }: { rows: Row[]; showProject?: boolean }) {
  return (
    <table className="w-full text-[13px]">
      <thead className="text-left text-[12px] text-ink-subtle">
        <tr className="h-9 border-b border-hairline">
          <th className="w-24 px-4 font-medium">ID</th>
          <th className="px-2 font-medium">Title</th>
          {showProject && <th className="hidden px-2 font-medium md:table-cell">Project</th>}
          <th className="hidden px-2 font-medium sm:table-cell">Priority</th>
          <th className="px-2 font-medium">Due</th>
          <th className="px-4 text-right font-medium">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((f) => (
          <tr key={f.id} className="relative h-10 border-b border-hairline last:border-0 hover:bg-surface-2">
            <td className="px-4"><IdToken>{f.key}</IdToken></td>
            <td className="max-w-0 px-2">
              <Link
                href={`/projects/${f.projectId}/docs?path=${encodeURIComponent(f.docPath ?? "")}`}
                className="block truncate text-ink after:absolute after:inset-0"
              >
                {f.title}
              </Link>
            </td>
            {showProject && <td className="hidden max-w-[200px] truncate px-2 text-ink-subtle md:table-cell">{f.projectName}</td>}
            <td className={cx("hidden px-2 sm:table-cell", f.priority === "urgent" ? "text-danger" : "text-ink-subtle")}>{PRIORITY_LABEL[f.priority]}</td>
            <td className="px-2">{f.due ? <Due due={f.due} /> : <span className="text-ink-tertiary">—</span>}</td>
            <td className="px-4 text-right"><FeatureStatusChip status={f.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
