import { DOCS_DIR, listSlices } from "@proman/core";
import { Board } from "@/components/board";
import { HelpLink } from "@/components/help-link";
import { buttonClass, Empty } from "@/components/ui";
import { Plus } from "lucide-react";
import Link from "next/link";
import { toBoardSlice } from "@/lib/board";
import { loadProject } from "@/lib/project";

export default async function ProjectBoard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const slices = await listSlices({ projectId: p.id });

  return (
    <main className="flex w-full flex-1 flex-col px-4 py-4 md:px-6">
      {slices.length === 0 ? (
        <div className="max-w-2xl rounded-lg border border-hairline bg-surface-1">
          <Empty
            action={
              <div className="flex items-center gap-2">
                {p.localPath && (
                  <Link href={`/projects/${p.id}/slices/new`} className={buttonClass("primary")}>
                    <Plus className="size-3.5" strokeWidth={2} /> New slice
                  </Link>
                )}
                <HelpLink href="/guide/app/board" label="How slices and the board work" />
              </div>
            }
          >
            No slices yet. Slices are files in <span className="font-mono">{DOCS_DIR}/slices/</span>. Create one here, or ask project-mentor to make the
            project ready for development.
          </Empty>
        </div>
      ) : (
        <>
          {p.localPath && (
            <div className="mb-3 flex justify-end">
              <Link href={`/projects/${p.id}/slices/new`} className={buttonClass("secondary")}>
                <Plus className="size-3.5" strokeWidth={2} /> New slice
              </Link>
            </div>
          )}
          <Board slices={slices.map(toBoardSlice)} />
        </>
      )}
    </main>
  );
}
