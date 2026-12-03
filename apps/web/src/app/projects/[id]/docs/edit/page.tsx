import { DOCS_DIR, getDoc } from "@proman/core";
import { DocEditor } from "@/components/doc-forms";
import { NeedsLink } from "@/components/needs-link";
import { Empty } from "@/components/ui";
import { loadProject } from "@/lib/project";

export const metadata = { title: "Edit doc" };

export default async function EditDoc({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ path?: string }> }) {
  const [{ id }, { path }] = await Promise.all([params, searchParams]);
  const p = await loadProject(id);
  const doc = path ? await getDoc(p.id, path) : null;
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 md:px-6">
      {!p.localPath ? (
        <NeedsLink projectId={p.id} what="Docs" />
      ) : doc ? (
        <>
          <p className="mb-3 font-mono text-[12px] text-ink-subtle">
            {DOCS_DIR}/{doc.path}
          </p>
          <DocEditor projectId={p.id} path={doc.path} content={doc.content} hash={doc.hash} />
        </>
      ) : (
        <Empty>Document not found: {path ?? "no path given"}. Sync docs and try again.</Empty>
      )}
    </main>
  );
}
