import { listProjects, listSlices } from "@proman/core";
import Link from "next/link";
import { Board } from "@/components/board";
import { HelpLink } from "@/components/help-link";
import { PageHeader } from "@/components/page-header";
import { cx, Empty } from "@/components/ui";
import { toBoardSlice } from "@/lib/board";

export const metadata = { title: "Board" };

export default async function GlobalBoard({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const [all, projects] = await Promise.all([listSlices(), listProjects()]);
  const withSlices = projects.filter((p) => all.some((s) => s.projectId === p.id));
  const slices = project ? all.filter((s) => s.projectId === project) : all;

  const tab = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium whitespace-nowrap",
        on ? "bg-surface-3 text-ink" : "text-ink-subtle hover:text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader title="Board" actions={<HelpLink href="/guide/app/board" label="How slices and the board work" />} />
      <main id="main" className="flex w-full flex-1 flex-col gap-3 px-4 py-4 md:px-6">
        {all.length === 0 ? (
          <div className="max-w-2xl rounded-lg border border-hairline bg-surface-1">
            <Empty>No slices in any project yet. Slices appear here after a project's slice files are synced.</Empty>
          </div>
        ) : (
          <>
            <nav aria-label="Filter by project" className="-mx-1 flex gap-1 overflow-x-auto">
              {tab("/board", "All projects", !project)}
              {withSlices.map((p) => tab(`/board?project=${p.id}`, p.name, project === p.id))}
            </nav>
            <Board slices={slices.map(toBoardSlice)} showProject={!project} />
          </>
        )}
      </main>
    </>
  );
}
