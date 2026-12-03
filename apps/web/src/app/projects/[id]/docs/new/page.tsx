import { DocEditor } from "@/components/doc-forms";
import { NeedsLink } from "@/components/needs-link";
import { loadProject } from "@/lib/project";

export const metadata = { title: "New doc" };

export default async function NewDoc({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 md:px-6">
      {p.localPath ? <DocEditor projectId={p.id} content={"# Title\n\n"} /> : <NeedsLink projectId={p.id} what="Docs" />}
    </main>
  );
}
