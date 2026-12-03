import {
  dashboardStats,
  inProgressSlices,
  listProjects,
  projectNextSteps,
  recentReviews,
  PROJECT_STATUSES,
  upcomingDeadlines,
} from "@proman/core";
import Link from "next/link";
import type { ReactNode } from "react";
import { PromptBox } from "@/components/prompt-box";
import { Due, ProjectStatusChip, SliceStatusChip, VerdictChip } from "@/components/status";
import { buttonClass, Card, Chip, Empty, IdToken } from "@/components/ui";
import { PROJECT_STATUS_META, timeAgo } from "@/lib/status";

/**
 * Dashboard widget registry. To add a widget: write an async component and add one entry here.
 * Layout (which widgets, order, size) is stored per install in the `settings` table.
 */
export type WidgetSize = "sm" | "md" | "lg" | "full";

export type WidgetDef = {
  id: string;
  title: string;
  description: string;
  defaultSize: WidgetSize;
  render: () => Promise<ReactNode>;
};

export const SIZE_CLASS: Record<WidgetSize, string> = {
  sm: "col-span-12 md:col-span-6 xl:col-span-3",
  md: "col-span-12 md:col-span-6 xl:col-span-4",
  lg: "col-span-12 xl:col-span-8",
  full: "col-span-12",
};

async function Overview() {
  const s = await dashboardStats();
  const tiles = [
    { label: "Total projects", value: s.total, href: "/projects" },
    { label: "Ongoing", value: s.ongoing, href: "/projects?group=active" },
    { label: "Done", value: s.done, href: "/projects?status=done" },
    { label: "Ideas", value: s.ideas, href: "/projects?status=idea" },
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-hairline bg-hairline lg:grid-cols-4">
      {tiles.map((t) => (
        <Link key={t.label} href={t.href} className="group bg-surface-1 px-4 py-4 transition-colors duration-150 hover:bg-surface-2">
          <p className="text-[12px] text-ink-subtle">{t.label}</p>
          <p className="mt-1 text-[28px] leading-[1.1] font-semibold tracking-[-0.6px] tabular-nums">{t.value}</p>
        </Link>
      ))}
    </div>
  );
}

async function StatusBreakdown() {
  const s = await dashboardStats();
  const rows = PROJECT_STATUSES.map((st) => ({ st, n: s.byStatus[st] ?? 0 })).filter((r) => r.n > 0);
  return (
    <Card title="Projects by status">
      {s.total === 0 ? (
        <Empty>No projects yet.</Empty>
      ) : (
        <div className="space-y-4 p-4">
          <div className="flex h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label="Project status distribution">
            {rows.map((r) => (
              <span key={r.st} style={{ width: `${(r.n / s.total) * 100}%`, backgroundColor: PROJECT_STATUS_META[r.st].color }} />
            ))}
          </div>
          <ul className="space-y-1.5">
            {rows.map((r) => (
              <li key={r.st} className="flex items-center justify-between text-[13px]">
                <ProjectStatusChip status={r.st} />
                <span className="tabular-nums text-ink-muted">{r.n}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

async function InProgress() {
  const rows = await inProgressSlices();
  return (
    <Card title="Slices in progress" action={<Link href="/board" className="text-[12px] text-ink-subtle hover:text-ink">Board</Link>}>
      {rows.length === 0 ? (
        <Empty>Nothing in progress. Slices show up here while they are in progress, in review or have changes requested.</Empty>
      ) : (
        <ul>
          {rows.map((s) => (
            <li key={`${s.projectId}:${s.key}`} className="border-b border-hairline last:border-0">
              <Link
                href={`/projects/${s.projectId}/slices/${s.key}`}
                className="flex h-10 items-center gap-3 px-4 text-[13px] transition-colors duration-150 hover:bg-surface-2"
              >
                <IdToken>{s.key}</IdToken>
                <span className="min-w-0 flex-1 truncate text-ink">{s.title}</span>
                <span className="hidden truncate text-ink-subtle sm:inline">{s.projectName}</span>
                {s.due && <Due due={s.due} />}
                <SliceStatusChip status={s.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function Deadlines() {
  const rows = await upcomingDeadlines(8);
  return (
    <Card title="Upcoming deadlines" action={<Link href="/deadlines" className="text-[12px] text-ink-subtle hover:text-ink">View all</Link>}>
      {rows.length === 0 ? (
        <Empty>No deadlines. Add `due:` to a slice or feature doc, or set a project deadline.</Empty>
      ) : (
        <ul>
          {rows.map((d) => (
            <li key={`${d.kind}-${d.key}`} className="border-b border-hairline last:border-0">
              <Link href={d.href} className="flex h-10 items-center gap-3 px-4 text-[13px] hover:bg-surface-2">
                <IdToken>{d.key}</IdToken>
                <span className="min-w-0 flex-1 truncate">{d.title}</span>
                <Due due={d.due} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function NextSteps() {
  const active = (await listProjects()).filter((p) => ["planning", "ready", "in_development", "in_review", "idea"].includes(p.status)).slice(0, 4);
  const rows = (await Promise.all(active.map(async (p) => ({ p, step: (await projectNextSteps(p.id, 1))[0] })))).filter((r) => r.step);
  return (
    <Card title="Next steps" action={<Link href="/prompts" className="text-[12px] text-ink-subtle hover:text-ink">Prompts</Link>}>
      {rows.length === 0 ? (
        <Empty>Nothing to suggest yet. Create a project to get a next-step prompt for it.</Empty>
      ) : (
        <ul>
          {rows.map(({ p, step }) => (
            <li key={p.id} className="border-b border-hairline px-4 py-3 last:border-0">
              <div className="mb-1.5 flex items-baseline gap-2 text-[13px]">
                <Link href={`/projects/${p.id}`} className="font-medium text-ink hover:underline">
                  {p.name}
                </Link>
                <span className="min-w-0 truncate text-[12px] text-ink-subtle">{step!.title}</span>
              </div>
              <PromptBox label={`${p.name}: ${step!.title}`} text={step!.prompt} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function RecentReviews() {
  const rows = await recentReviews(6);
  return (
    <Card title="Reviews">
      {rows.length === 0 ? (
        <Empty>No reviews yet. After you commit a slice, project-mentor reviews it and the result shows here.</Empty>
      ) : (
        <ul>
          {rows.map((r) => {
            const blocking = r.mustOpen + r.shouldOpen;
            return (
              <li key={`${r.projectId}:${r.sliceKey}`} className="border-b border-hairline last:border-0">
                <Link
                  href={`/projects/${r.projectId}/slices/${r.sliceKey}#reviews`}
                  className="flex h-10 items-center gap-3 px-4 text-[13px] transition-colors duration-150 hover:bg-surface-2"
                >
                  <IdToken>{r.sliceKey}</IdToken>
                  <span className="min-w-0 flex-1 truncate text-ink">{r.sliceTitle ?? r.sliceKey}</span>
                  {blocking > 0 ? (
                    <Chip color={r.mustOpen ? "var(--danger)" : "var(--warning)"} label={`${blocking} open`} />
                  ) : (
                    <VerdictChip verdict={r.verdict} />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

async function RecentProjects() {
  const rows = (await listProjects()).slice(0, 6);
  return (
    <Card title="Recently updated" action={<Link href="/projects" className="text-[12px] text-ink-subtle hover:text-ink">All projects</Link>}>
      {rows.length === 0 ? (
        <Empty action={<Link href="/projects/new" className={buttonClass("primary")}>New project</Link>}>Start by capturing an idea.</Empty>
      ) : (
        <ul>
          {rows.map((p) => (
            <li key={p.id} className="border-b border-hairline last:border-0">
              <Link href={`/projects/${p.id}`} className="flex h-10 items-center gap-3 px-4 text-[13px] hover:bg-surface-2">
                <span className="min-w-0 flex-1 truncate text-ink">{p.name}</span>
                <span className="text-[12px] text-ink-tertiary">{timeAgo(p.updatedAt)}</span>
                <ProjectStatusChip status={p.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function PrReviews() {
  return (
    <Card title="PR reviews">
      <Empty>GitHub integration arrives in milestone M10. Recent review requests will show here.</Empty>
    </Card>
  );
}

export const WIDGETS: WidgetDef[] = [
  { id: "overview", title: "Overview", description: "Totals: projects, ongoing, done, ideas", defaultSize: "full", render: Overview },
  { id: "in-progress", title: "Slices in progress", description: "Slices being built or reviewed across projects", defaultSize: "lg", render: InProgress },
  { id: "deadlines", title: "Upcoming deadlines", description: "Nearest project, feature and slice due dates", defaultSize: "md", render: Deadlines },
  { id: "next-steps", title: "Next steps", description: "A copyable prompt for each active project's next step", defaultSize: "md", render: NextSteps },
  { id: "reviews", title: "Reviews", description: "Latest review of each slice; open ones first", defaultSize: "md", render: RecentReviews },
  { id: "recent", title: "Recently updated", description: "Projects with the latest activity", defaultSize: "md", render: RecentProjects },
  { id: "status", title: "Projects by status", description: "Lifecycle distribution", defaultSize: "md", render: StatusBreakdown },
  { id: "pr-reviews", title: "PR reviews", description: "Pull requests awaiting your review", defaultSize: "md", render: PrReviews },
];

export type LayoutItem = { id: string; size: WidgetSize };
export const DEFAULT_LAYOUT: LayoutItem[] = WIDGETS.map((w) => ({ id: w.id, size: w.defaultSize }));
