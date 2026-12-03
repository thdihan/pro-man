import { getProject } from "@proman/core";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { StatusSelect, SyncButton } from "@/components/project-controls";
import { IdToken } from "@/components/ui";
import { loadProject } from "@/lib/project";
import { ProjectTabs } from "./tabs";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const name = (await getProject(id)).name;
    return { title: { default: name, template: `%s · ${name} · ProMan` } };
  } catch {
    return { title: "Project" };
  }
}

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  return (
    <>
      <PageHeader
        crumbs={
          <>
            <Link href="/projects" className="hover:text-ink">Projects</Link>
            <span aria-hidden>/</span>
          </>
        }
        title={
          <span className="flex items-center gap-2">
            {p.name} <IdToken>{p.prefix}</IdToken>
          </span>
        }
        actions={
          <>
            <SyncButton id={p.id} linked={!!p.localPath} />
            <StatusSelect id={p.id} status={p.status} />
          </>
        }
      />
      <ProjectTabs id={p.id} />
      {children}
    </>
  );
}
