import { DOCS_DIR, listFeatures } from "@proman/core";
import { FeatureTable } from "@/components/feature-table";
import { PageBody } from "@/components/page-header";
import { Empty } from "@/components/ui";
import { loadProject } from "@/lib/project";

export default async function ProjectFeatures({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const rows = await listFeatures({ projectId: p.id });
  return (
    <PageBody>
      <div className="overflow-hidden rounded-lg border border-hairline bg-surface-1">
        {rows.length === 0 ? (
          <Empty>
            No features yet. Each <span className="font-mono">{DOCS_DIR}/features/{p.prefix}-n-*.md</span> with an <span className="font-mono">id</span> in its front-matter becomes a feature on sync.
          </Empty>
        ) : (
          <FeatureTable rows={rows} />
        )}
      </div>
    </PageBody>
  );
}
