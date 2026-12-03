import { existsSync } from "node:fs";
import { join } from "node:path";
import { DOCS_DIR, verifyLink } from "@proman/core";
import { HelpLink } from "@/components/help-link";
import { LinkChecklist } from "@/components/link-checklist";
import { PageBody } from "@/components/page-header";
import { DeleteProjectForm, FolderForm, GeneralForm } from "@/components/project-settings";
import { Card } from "@/components/ui";
import { loadProject } from "@/lib/project";

export const metadata = { title: "Settings" };

export default async function ProjectSettings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const link = await verifyLink(p.id);
  const has = (label: string) => link.checks.some((c) => c.label.startsWith(label) && c.ok);

  return (
    <PageBody>
      <div className="max-w-3xl space-y-6">
        <Card title="General" action={<HelpLink href="/guide/app/settings" label="Project settings in the guide" />}>
          <GeneralForm id={p.id} name={p.name} prefix={p.prefix} idea={p.idea ?? ""} due={p.dueDate ?? ""} />
        </Card>

        <Card title="Local folder" action={<HelpLink href="/guide/app/settings#local-folder" label="Linking a folder without an agent" />}>
          <FolderForm
            id={p.id}
            localPath={p.localPath}
            hasDocs={!!p.localPath && existsSync(join(/*turbopackIgnore: true*/ p.localPath, DOCS_DIR))}
            hasReadme={has(`${DOCS_DIR}/README.md`)}
            hasManifest={has(`${DOCS_DIR}/.proman.json`)}
          />
          <div className="border-t border-hairline p-4">
            <p className="mb-2 text-[12px] font-medium text-ink-subtle">Checklist</p>
            <LinkChecklist checks={link.checks} />
          </div>
        </Card>

        <Card title="Delete project">
          <DeleteProjectForm id={p.id} prefix={p.prefix} />
        </Card>
      </div>
    </PageBody>
  );
}
