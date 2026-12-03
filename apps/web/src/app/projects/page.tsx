import { isProjectStatus, listProjects, PROJECT_STATUSES, type ProjectStatus } from "@proman/core";
import { Plus } from "lucide-react";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/page-header";
import { ProjectStatusChip } from "@/components/status";
import { buttonClass, cx, Empty, IdToken } from "@/components/ui";
import { PROJECT_STATUS_META, timeAgo } from "@/lib/status";

export const metadata = { title: "Projects" };
const ACTIVE: ProjectStatus[] = ["planning", "ready", "in_development", "in_review"];

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string; group?: string }> }) {
  const { status, group } = await searchParams;
  const all = await listProjects();
  const filter = status && isProjectStatus(status) ? status : null;
  const rows = all.filter((p) => (filter ? p.status === filter : group === "active" ? ACTIVE.includes(p.status) : true));
  const counts = Object.fromEntries(PROJECT_STATUSES.map((s) => [s, all.filter((p) => p.status === s).length]));

  const tab = (href: string, label: string, n: number, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-colors duration-150",
        on ? "bg-surface-3 text-ink" : "text-ink-subtle hover:text-ink",
      )}
    >
      {label} <span className="tabular-nums text-ink-tertiary">{n}</span>
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Projects"
        actions={
          <Link href="/projects/new" className={buttonClass("primary")}>
            <Plus className="size-4" /> New project
          </Link>
        }
      />
      <PageBody>
        <nav aria-label="Filter by status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto pb-1">
          {tab("/projects", "All", all.length, !filter && group !== "active")}
          {tab("/projects?group=active", "Active", all.filter((p) => ACTIVE.includes(p.status)).length, group === "active")}
          {PROJECT_STATUSES.filter((s) => counts[s]).map((s) => tab(`/projects?status=${s}`, PROJECT_STATUS_META[s].label, counts[s]!, filter === s))}
        </nav>

        <div className="overflow-hidden rounded-lg border border-hairline bg-surface-1">
          {rows.length === 0 ? (
            <Empty action={<Link href="/projects/new" className={buttonClass("primary")}>New project</Link>}>
              {all.length === 0 ? "No projects yet. Capture your first idea." : "No projects match this filter."}
            </Empty>
          ) : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-[12px] text-ink-subtle">
                <tr className="h-9 border-b border-hairline">
                  <th className="px-4 font-medium">Name</th>
                  <th className="px-2 font-medium">Prefix</th>
                  <th className="px-2 font-medium">Status</th>
                  <th className="hidden px-2 font-medium lg:table-cell">Local folder</th>
                  <th className="px-4 text-right font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="relative h-10 border-b border-hairline last:border-0 hover:bg-surface-2">
                    <td className="max-w-0 px-4">
                      <Link href={`/projects/${p.id}`} className="block truncate text-ink after:absolute after:inset-0">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-2"><IdToken>{p.prefix}</IdToken></td>
                    <td className="px-2"><ProjectStatusChip status={p.status} /></td>
                    <td className="hidden max-w-[280px] truncate px-2 font-mono text-[12px] text-ink-subtle lg:table-cell">{p.localPath ?? "—"}</td>
                    <td className="px-4 text-right text-[12px] whitespace-nowrap text-ink-tertiary">{timeAgo(p.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </PageBody>
    </>
  );
}
