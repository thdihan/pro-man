import { FEATURE_STATUSES, listFeatures, type FeatureStatus } from "@proman/core";
import Link from "next/link";
import { FeatureTable } from "@/components/feature-table";
import { PageBody, PageHeader } from "@/components/page-header";
import { cx, Empty } from "@/components/ui";
import { FEATURE_STATUS_META } from "@/lib/status";

export const metadata = { title: "Features" };

export default async function FeaturesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = (FEATURE_STATUSES as readonly string[]).includes(status ?? "") ? (status as FeatureStatus) : undefined;
  const all = await listFeatures();
  const rows = filter ? all.filter((f) => f.status === filter) : all.filter((f) => f.status !== "done" && f.status !== "dropped");

  return (
    <>
      <PageHeader title="Features" />
      <PageBody>
        <nav aria-label="Filter by status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto pb-1">
          {[{ v: undefined, label: "Open" }, ...FEATURE_STATUSES.map((s) => ({ v: s, label: FEATURE_STATUS_META[s].label }))].map((t) => (
            <Link
              key={t.label}
              href={t.v ? `/features?status=${t.v}` : "/features"}
              aria-current={filter === t.v ? "page" : undefined}
              className={cx(
                "inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium whitespace-nowrap",
                filter === t.v ? "bg-surface-3 text-ink" : "text-ink-subtle hover:text-ink",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="overflow-hidden rounded-lg border border-hairline bg-surface-1">
          {rows.length === 0 ? <Empty>No features here. They come from synced feature docs.</Empty> : <FeatureTable rows={rows} showProject />}
        </div>
      </PageBody>
    </>
  );
}
