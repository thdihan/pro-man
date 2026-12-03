import { DOCS_DIR, getDoc, listDocs } from "@proman/core";
import { FileText, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { Markdown } from "@/components/markdown";
import { PageBody } from "@/components/page-header";
import { buttonClass, cx, Empty } from "@/components/ui";
import { loadProject } from "@/lib/project";
import { timeAgo } from "@/lib/status";

function groupByFolder(paths: { path: string; title: string }[]) {
  const groups = new Map<string, { path: string; title: string }[]>();
  for (const d of paths) {
    const folder = d.path.includes("/") ? d.path.slice(0, d.path.lastIndexOf("/")) : "";
    groups.set(folder, [...(groups.get(folder) ?? []), d]);
  }
  return [...groups.entries()].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
}

function outline(md: string) {
  return [...md.replace(/```[\s\S]*?```/g, "").matchAll(/^(#{2,3})\s+(.+)$/gm)].map((m) => ({
    depth: m[1]!.length,
    text: m[2]!.replace(/[`*_]/g, ""),
    slug: m[2]!
      .toLowerCase()
      .replace(/[`*_]/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s/g, "-"),
  }));
}

export default async function DocsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ path?: string }> }) {
  const [{ id }, { path }] = await Promise.all([params, searchParams]);
  const p = await loadProject(id);
  const docs = await listDocs(p.id);

  if (docs.length === 0) {
    return (
      <PageBody>
        <div className="rounded-lg border border-hairline bg-surface-1">
          <Empty>
            No docs synced yet.{" "}
            {p.localPath ? (
              <>
                Press <span className="text-ink">Sync docs</span> to read <span className="font-mono">{DOCS_DIR}/</span>, or create the standard files in{" "}
                <Link href={`/projects/${p.id}/settings`} className="text-ink underline">Settings</Link>.
              </>
            ) : (
              <>
                <Link href={`/projects/${p.id}/settings`} className="text-ink underline">Link a local folder</Link> first.
              </>
            )}
          </Empty>
        </div>
      </PageBody>
    );
  }

  const current = path ?? (docs.some((d) => d.path === "README.md") ? "README.md" : docs[0]!.path);
  const doc = await getDoc(p.id, current);
  const toc = doc ? outline(doc.content) : [];

  return (
    <main id="main" className="mx-auto grid w-full max-w-[1440px] flex-1 gap-6 px-4 py-6 md:px-6 lg:grid-cols-[220px_minmax(0,1fr)] 2xl:grid-cols-[220px_minmax(0,1fr)_200px]">
      <nav aria-label="Documents" className="lg:sticky lg:top-16 lg:max-h-[calc(100dvh-96px)] lg:self-start lg:overflow-y-auto">
        {groupByFolder(docs).map(([folder, items]) => (
          <div key={folder} className="mb-4">
            <p className="px-2 pb-1 font-mono text-[12px] text-ink-tertiary">{folder ? `${folder}/` : `${DOCS_DIR}/`}</p>
            <ul>
              {items.map((d) => (
                <li key={d.path}>
                  <Link
                    href={`/projects/${p.id}/docs?path=${encodeURIComponent(d.path)}`}
                    aria-current={d.path === current ? "page" : undefined}
                    className={cx(
                      "flex h-7 items-center gap-2 rounded-md px-2 text-[13px]",
                      d.path === current ? "bg-surface-3 text-ink" : "text-ink-subtle hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    <FileText className="size-3.5 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{d.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <article className="min-w-0 rounded-lg border border-hairline bg-surface-1 px-6 py-6 md:px-10 md:py-8">
        {doc ? (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[12px] text-ink-tertiary">
                {DOCS_DIR}/{doc.path} · updated {timeAgo(doc.updatedAt)}
              </p>
              {p.localPath && (
                <div className="flex items-center gap-1">
                  <Link href={`/projects/${p.id}/docs/new`} className={buttonClass("ghost")}>
                    <Plus className="size-3.5" strokeWidth={2} /> New doc
                  </Link>
                  <Link href={`/projects/${p.id}/docs/edit?path=${encodeURIComponent(doc.path)}`} className={buttonClass("secondary")}>
                    <Pencil className="size-3.5" strokeWidth={2} /> Edit
                  </Link>
                </div>
              )}
            </div>
            <Markdown source={doc.content} projectId={p.id} docPath={doc.path} />
          </>
        ) : (
          <p className="text-[13px] text-ink-subtle">Document not found: {current}</p>
        )}
      </article>

      {toc.length > 1 && (
        <nav aria-label="On this page" className="hidden 2xl:sticky 2xl:top-16 2xl:block 2xl:self-start">
          <p className="pb-2 text-[12px] font-medium text-ink-tertiary">On this page</p>
          <ul className="space-y-1.5 text-[12px]">
            {toc.map((h) => (
              <li key={h.slug} className={h.depth === 3 ? "pl-3" : ""}>
                <a href={`#${h.slug}`} className="text-ink-subtle hover:text-ink">
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
}
