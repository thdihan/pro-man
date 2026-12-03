import { DOCS_DIR, getDoc, verifyLink } from "@proman/core";
import { Check, Circle, TriangleAlert, X } from "lucide-react";
import { saveIdeaAction, setDueAction } from "@/app/actions";
import { HelpLink } from "@/components/help-link";
import { Markdown } from "@/components/markdown";
import { PageBody } from "@/components/page-header";
import { Button, Card, cx, inputClass } from "@/components/ui";
import { timeAgo } from "@/lib/status";
import { loadProject } from "@/lib/project";

export default async function ProjectOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const [readme, link] = await Promise.all([getDoc(p.id, "README.md"), verifyLink(p.id)]);

  const details: [string, React.ReactNode][] = [
    ["Project ID", <span key="id" className="font-mono text-[12px]">{p.id}</span>],
    ["Prefix", <span key="px" className="font-mono text-[12px]">{p.prefix}-n</span>],
    ["Local folder", p.localPath ? <span key="lp" className="font-mono text-[12px] break-all">{p.localPath}</span> : "Not linked"],
    ["Last synced", timeAgo(p.lastSyncedAt)],
    ["Created", new Date(p.createdAt).toLocaleDateString("en", { dateStyle: "medium" })],
  ];

  return (
    <PageBody>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {readme ? (
            <article className="rounded-lg border border-hairline bg-surface-1 px-6 py-6 md:px-10 md:py-8">
              <Markdown source={readme.content} projectId={p.id} docPath="README.md" />
            </article>
          ) : (
            <Card title="Idea" action={<HelpLink href="/guide/first-project" label="How the idea phase works" />}>
              <form action={saveIdeaAction.bind(null, p.id)} className="space-y-3 p-4">
                <label htmlFor="idea" className="sr-only">Initial idea</label>
                <textarea
                  id="idea"
                  name="idea"
                  rows={10}
                  defaultValue={p.idea ?? ""}
                  placeholder="Write the initial idea — one line or a full brief. Markdown supported."
                  className={cx(inputClass, "h-auto py-2 leading-relaxed")}
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[12px] text-ink-subtle">
                    Once docs are synced, <span className="font-mono">{DOCS_DIR}/README.md</span> replaces this as the project's main page.
                  </p>
                  <Button type="submit">Save idea</Button>
                </div>
              </form>
            </Card>
          )}
          {readme && p.idea && (
            <details className="rounded-lg border border-hairline bg-surface-1">
              <summary className="cursor-pointer px-4 py-3 text-[13px] text-ink-subtle hover:text-ink">Original idea note</summary>
              <div className="border-t border-hairline px-6 py-4">
                <Markdown source={p.idea} />
              </div>
            </details>
          )}
        </div>

        <aside className="space-y-4">
          <Card title="Connection" action={<HelpLink href="/guide/connect-mcp" label="How connecting works" />}>
            <ul className="space-y-2 p-4 text-[13px]">
              {link.checks.map((c) => (
                <li key={c.label} className="flex gap-2">
                  {c.level === "ok" ? (
                    <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                  ) : c.level === "warn" ? (
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
                  ) : (
                    <X className="mt-0.5 size-3.5 shrink-0 text-danger" />
                  )}
                  <span className="min-w-0 break-words text-ink-muted">{c.label}</span>
                </li>
              ))}
            </ul>
            {!p.localPath && (
              <div className="border-t border-hairline p-4 text-[12px] leading-relaxed text-ink-subtle">
                <p className="flex items-center gap-1.5 text-ink-muted">
                  <Circle className="size-3" /> To connect, open the repo in your agent and run:
                </p>
                <code className="mt-2 block rounded-md border border-hairline bg-surface-2 px-2 py-1.5 font-mono text-[12px] text-ink">
                  /proman-mcp check initial setup for {p.prefix}
                </code>
              </div>
            )}
          </Card>

          <Card title="Details">
            <dl className="space-y-2.5 p-4 text-[13px]">
              {details.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[96px_minmax(0,1fr)] gap-2">
                  <dt className="text-ink-subtle">{k}</dt>
                  <dd className="text-ink-muted">{v}</dd>
                </div>
              ))}
            </dl>
            <form action={setDueAction.bind(null, p.id)} className="flex items-end gap-2 border-t border-hairline p-4">
              <div className="flex-1 space-y-1">
                <label htmlFor="due" className="text-[12px] text-ink-subtle">Project deadline</label>
                <input id="due" name="due" type="date" defaultValue={p.dueDate ?? ""} className={inputClass} />
              </div>
              <Button type="submit">Save</Button>
            </form>
          </Card>
        </aside>
      </div>
    </PageBody>
  );
}
