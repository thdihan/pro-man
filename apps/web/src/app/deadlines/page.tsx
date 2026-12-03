import { upcomingDeadlines } from "@proman/core";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/page-header";
import { Due } from "@/components/status";
import { Empty, IdToken } from "@/components/ui";

export const metadata = { title: "Deadlines" };

export default async function DeadlinesPage() {
  const rows = await upcomingDeadlines(200);
  return (
    <>
      <PageHeader title="Deadlines" />
      <PageBody>
        <div className="overflow-hidden rounded-lg border border-hairline bg-surface-1">
          {rows.length === 0 ? (
            <Empty>No deadlines. Set a project deadline on its Overview, or add `due:` to a feature doc.</Empty>
          ) : (
            <ul>
              {rows.map((d) => (
                <li key={`${d.kind}-${d.key}`} className="border-b border-hairline last:border-0">
                  <Link href={`/projects/${d.projectId}`} className="flex h-10 items-center gap-3 px-4 text-[13px] hover:bg-surface-2">
                    <time dateTime={d.due} className="w-24 font-mono text-[12px] text-ink-subtle tabular-nums">{d.due}</time>
                    <IdToken>{d.key}</IdToken>
                    <span className="min-w-0 flex-1 truncate">{d.title}</span>
                    <span className="hidden text-[12px] text-ink-tertiary sm:inline">{d.kind}</span>
                    <Due due={d.due} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PageBody>
    </>
  );
}
