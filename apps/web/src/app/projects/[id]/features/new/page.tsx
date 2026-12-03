import { NewFeatureForm } from "@/components/doc-forms";
import { HelpLink } from "@/components/help-link";
import { NeedsLink } from "@/components/needs-link";
import { PageBody } from "@/components/page-header";
import { Card } from "@/components/ui";
import { loadProject } from "@/lib/project";

export const metadata = { title: "New feature" };

export default async function NewFeature({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  return (
    <PageBody>
      {p.localPath ? (
        <Card title="New feature" action={<HelpLink href="/guide/app/manual#features-and-slices" label="Creating features in the app" />} className="max-w-3xl">
          <NewFeatureForm projectId={p.id} />
        </Card>
      ) : (
        <NeedsLink projectId={p.id} what="Features" />
      )}
    </PageBody>
  );
}
