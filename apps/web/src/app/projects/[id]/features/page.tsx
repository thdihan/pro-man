import { DOCS_DIR, listFeatures, listSlices } from "@proman/core";
import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { PageBody } from "@/components/page-header";
import { Due, FeatureStateChip, SliceStatusChip } from "@/components/status";
import { buttonClass, Empty } from "@/components/ui";
import { loadProject } from "@/lib/project";

export default async function ProjectFeatures({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const [features, slices] = await Promise.all([listFeatures({ projectId: p.id }), listSlices({ projectId: p.id })]);
  const unassigned = slices.filter((s) => !s.featureSlug || !features.some((f) => f.slug === s.featureSlug));

  if (features.length === 0) {
    return (
      <PageBody>
        <div className="max-w-2xl rounded-lg border border-hairline bg-surface-1">
          <Empty
            action={
              p.localPath ? (
                <Link href={`/projects/${p.id}/features/new`} className={buttonClass("primary")}>
                  <Plus className="size-3.5" strokeWidth={2} /> New feature
                </Link>
              ) : undefined
            }
          >
            No feature docs yet. Each file in <span className="font-mono">{DOCS_DIR}/features/</span> (except README.md) becomes a feature on sync.
          </Empty>
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {p.localPath && (
        <div className="mb-3 flex justify-end">
          <Link href={`/projects/${p.id}/features/new`} className={buttonClass("secondary")}>
            <Plus className="size-3.5" strokeWidth={2} /> New feature
          </Link>
        </div>
      )}
      <ul className="space-y-3">
        {features.map((f) => {
          const mine = slices.filter((s) => s.featureSlug === f.slug && s.status !== "dropped");
          const pct = f.sliceCount ? Math.round((f.doneCount / f.sliceCount) * 100) : 0;
          return (
            <li key={f.slug} id={f.slug} className="scroll-mt-20 rounded-lg border border-hairline bg-surface-1">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Link
                  href={`/projects/${p.id}/docs?path=${encodeURIComponent(f.docPath)}`}
                  className="flex min-w-0 items-center gap-2 text-[14px] font-medium text-ink hover:underline"
                >
                  <FileText className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
                  <span className="truncate">{f.title}</span>
                </Link>
                <FeatureStateChip state={f.state} />
                {f.due && <Due due={f.due} />}
                {p.localPath && (
                  <Link href={`/projects/${p.id}/slices/new?feature=${f.slug}`} className="text-[12px] text-ink-subtle hover:text-ink">
                    + Add slice
                  </Link>
                )}
                <span className="ml-auto flex items-center gap-2 text-[12px] text-ink-subtle">
                  <span className="h-1 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                    <span className="block h-full bg-success" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="tabular-nums">
                    {f.doneCount}/{f.sliceCount} slices done
                  </span>
                </span>
              </div>
              {mine.length > 0 && (
                <ul className="border-t border-hairline">
                  {mine.map((s) => (
                    <li key={s.key} className="border-b border-hairline last:border-0">
                      <Link href={`/projects/${p.id}/slices/${s.key}`} className="flex h-9 items-center gap-3 px-4 text-[13px] hover:bg-surface-2">
                        <span className="w-20 font-mono text-[11.5px] text-ink-subtle">{s.key}</span>
                        <span className="min-w-0 flex-1 truncate text-ink-muted">{s.title}</span>
                        {s.due && <Due due={s.due} />}
                        <SliceStatusChip status={s.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {unassigned.length > 0 && (
        <p className="mt-4 text-[12px] text-warning">
          {unassigned.length} slice{unassigned.length > 1 ? "s" : ""} not linked to a feature doc: {unassigned.map((s) => s.key).join(", ")}.
        </p>
      )}
    </PageBody>
  );
}
