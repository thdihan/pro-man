import { listFeatures } from "@proman/core";
import { NewSliceForm } from "@/components/doc-forms";
import { HelpLink } from "@/components/help-link";
import { NeedsLink } from "@/components/needs-link";
import { PageBody } from "@/components/page-header";
import { Card } from "@/components/ui";
import { loadProject } from "@/lib/project";

export const metadata = { title: "New slice" };

export default async function NewSlice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ feature?: string }> }) {
  const [{ id }, { feature }] = await Promise.all([params, searchParams]);
  const p = await loadProject(id);
  const features = await listFeatures({ projectId: p.id });
  return (
    <PageBody>
      {p.localPath ? (
        <Card title="New slice" action={<HelpLink href="/guide/app/manual#features-and-slices" label="Creating slices in the app" />} className="max-w-3xl">
          <NewSliceForm
            projectId={p.id}
            nextKey={`${p.prefix}-${p.sliceSeq + 1}`}
            features={features.map((f) => ({ slug: f.slug, title: f.title }))}
            feature={feature}
          />
        </Card>
      ) : (
        <NeedsLink projectId={p.id} what="Slices" />
      )}
    </PageBody>
  );
}
