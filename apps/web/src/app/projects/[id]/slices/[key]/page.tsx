import { DOCS_DIR, fillPrompt, getPrompt, getSlice, ProManError, type ReviewDetail, type SliceStatus } from "@proman/core";
import { ArrowLeft, ChevronRight, FileText, GitCommitHorizontal, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { PageBody } from "@/components/page-header";
import { SliceStatusSelect } from "@/components/project-controls";
import { PromptBox } from "@/components/prompt-box";
import { ReviewComments } from "@/components/review-comments";
import { Due, SliceStatusChip, VerdictChip } from "@/components/status";
import { buttonClass, Card, IdToken } from "@/components/ui";
import { PRIORITY_LABEL, timeAgo } from "@/lib/status";
import { cx } from "@/components/ui";

async function load(id: string, key: string) {
  try {
    return await getSlice(id, decodeURIComponent(key));
  } catch (e) {
    if (e instanceof ProManError && e.code === "not_found") notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string; key: string }> }) {
  const { id, key } = await params;
  try {
    const r = await getSlice(id, decodeURIComponent(key));
    return { title: `${r.slice.key} ${r.slice.title}` };
  } catch {
    return { title: "Slice" };
  }
}

/** Drops the leading "# Title" so it isn't shown twice under the page heading. */
const withoutH1 = (md: string) => md.replace(/^(---[\s\S]*?---\s*)?#\s+.+\n/, "$1");

export default async function SlicePage({ params }: { params: Promise<{ id: string; key: string }> }) {
  const { id, key } = await params;
  const { project: p, slice: s, content, feature, siblings, reviews } = await load(id, key);
  const latest = reviews[0];
  const prompts = slicePrompts(s.status, Boolean(latest && latest.verdict === "approved" && latest.mustOpen + latest.shouldOpen === 0)).map(getPrompt);
  const pct = s.acTotal ? Math.round((s.acDone / s.acTotal) * 100) : 0;

  return (
    <PageBody>
      <Link href={`/projects/${p.id}/board`} className="mb-4 inline-flex items-center gap-1 text-[12px] text-ink-subtle hover:text-ink">
        <ArrowLeft className="size-3.5" /> Board
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <IdToken>{s.key}</IdToken>
          <h2 className="mt-2 text-[20px] leading-tight font-semibold tracking-[-0.3px] text-ink">{s.title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/projects/${p.id}/docs/edit?path=${encodeURIComponent(s.docPath)}`} className={buttonClass("secondary")}>
            <Pencil className="size-3.5" strokeWidth={2} /> Edit file
          </Link>
          <SliceStatusSelect projectId={p.id} sliceKey={s.key} status={s.status} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-8">
          <article className="rounded-lg border border-hairline bg-surface-1 px-6 py-6 md:px-10 md:py-8">
            <Markdown source={withoutH1(content)} projectId={p.id} docPath={s.docPath} />
          </article>
          <Reviews projectId={p.id} sliceKey={s.key} reviews={reviews} />
        </div>

        <aside className="space-y-4">
          <Card title="Details">
            <dl className="space-y-2.5 p-4 text-[13px]">
              <Row label="Status"><SliceStatusChip status={s.status} /></Row>
              <Row label="Priority">{PRIORITY_LABEL[s.priority]}</Row>
              <Row label="Due">{s.due ? <Due due={s.due} /> : <span className="text-ink-tertiary">None</span>}</Row>
              <Row label="Acceptance">
                {s.acTotal ? (
                  <span className="flex items-center gap-2">
                    <span className="h-1 w-20 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                      <span className="block h-full bg-success" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="tabular-nums">{s.acDone}/{s.acTotal}</span>
                  </span>
                ) : (
                  <span className="text-ink-tertiary">No checklist</span>
                )}
              </Row>
              <Row label="Review">
                {latest ? (
                  <a href="#reviews" className="flex flex-wrap items-center gap-2 hover:text-ink">
                    <VerdictChip verdict={latest.verdict} />
                    <OpenCount r={latest} />
                  </a>
                ) : (
                  <span className="text-ink-tertiary">Not reviewed</span>
                )}
              </Row>
              <Row label="File">
                <Link href={`/projects/${p.id}/docs?path=${encodeURIComponent(s.docPath)}`} className="font-mono text-[12px] break-all hover:text-ink">
                  {DOCS_DIR}/{s.docPath}
                </Link>
              </Row>
              <Row label="Updated">{timeAgo(s.updatedAt)}</Row>
            </dl>
          </Card>

          {prompts.length > 0 && (
            <Card
              title="Prompts"
              action={
                <Link href={`/prompts?project=${p.id}`} className="text-[12px] text-ink-subtle hover:text-ink">
                  All prompts
                </Link>
              }
            >
              <ul className="space-y-3 p-4">
                {prompts.map((t) => (
                  <li key={t.id}>
                    <p className="mb-1.5 text-[12px] text-ink-subtle">{t.title}</p>
                    <PromptBox label={t.title} text={fillPrompt(t.text, { prefix: p.prefix, slice: s.key, feature: s.featureSlug })} />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Feature">
            {feature ? (
              <div className="p-4">
                <Link
                  href={`/projects/${p.id}/docs?path=${encodeURIComponent(feature.docPath)}`}
                  className="flex items-center gap-2 text-[14px] font-medium text-ink hover:underline"
                >
                  <FileText className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
                  {feature.title}
                </Link>
                {siblings.length > 0 && (
                  <>
                    <p className="mt-4 mb-1.5 text-[12px] text-ink-tertiary">Other slices in this feature</p>
                    <ul className="space-y-1">
                      {siblings.map((x) => (
                        <li key={x.key}>
                          <Link href={`/projects/${p.id}/slices/${x.key}`} className="flex items-center gap-2 rounded-md py-1 text-[13px] hover:text-ink">
                            <span className="font-mono text-[11px] text-ink-subtle">{x.key}</span>
                            <span className="min-w-0 flex-1 truncate text-ink-muted">{x.title}</span>
                            <SliceStatusChip status={x.status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            ) : (
              <p className="p-4 text-[13px] text-ink-subtle">
                {s.featureSlug ? (
                  <>
                    No doc for feature <span className="font-mono">{s.featureSlug}</span>. Add <span className="font-mono">{DOCS_DIR}/features/{s.featureSlug}.md</span>.
                  </>
                ) : (
                  <>This slice has no <span className="font-mono">feature:</span> in its front-matter.</>
                )}
              </p>
            )}
          </Card>
        </aside>
      </div>
    </PageBody>
  );
}

/** Which prompts fit a slice right now, most useful first. */
function slicePrompts(status: SliceStatus, approved: boolean): string[] {
  switch (status) {
    case "backlog":
    case "todo":
      return ["start-slice", "learn-slice"];
    case "in_progress":
      return ["request-review", "stuck", "learn-slice"];
    case "in_review":
      return approved ? ["push"] : ["request-review"];
    case "changes_requested":
      return ["address-review", "stuck"];
    case "done":
      return approved ? ["push", "add-slice"] : ["add-slice"];
    default:
      return [];
  }
}

function OpenCount({ r }: { r: ReviewDetail }) {
  const blocking = r.mustOpen + r.shouldOpen;
  if (r.total === 0) return null;
  if (blocking === 0) return <span className="text-[12px] text-success">Resolved</span>;
  return (
    <span className={cx("text-[12px] tabular-nums", r.mustOpen ? "text-danger" : "text-warning")}>
      {blocking} open
    </span>
  );
}

function Reviews({ projectId, sliceKey, reviews }: { projectId: string; sliceKey: string; reviews: ReviewDetail[] }) {
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-20">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id="reviews-title" className="text-[15px] font-semibold text-ink">
          Reviews
        </h3>
        {reviews.length > 0 && (
          <span className="text-[12px] text-ink-subtle">
            {reviews.length} {reviews.length === 1 ? "round" : "rounds"}
          </span>
        )}
      </div>
      {reviews.length === 0 ? (
        <div className="rounded-lg border border-dashed border-hairline-strong px-5 py-5 text-[13px] text-ink-subtle">
          <p className="mb-2">No reviews yet. When you&apos;ve committed this slice, ask project-mentor to review it:</p>
          <PromptBox label="Request a review" text={fillPrompt(getPrompt("request-review").text, { slice: sliceKey })} />
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r, i) => (
            <details key={r.round} open={i === 0} className="group overflow-hidden rounded-lg border border-hairline bg-surface-1">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-3.5 shrink-0 text-ink-subtle transition-transform duration-150 group-open:rotate-90" aria-hidden />
                <span className="text-[13px] font-medium text-ink">Round {r.round}</span>
                <VerdictChip verdict={r.verdict} />
                <OpenCount r={r} />
                <span className="ml-auto flex items-center gap-3 text-[12px] text-ink-subtle">
                  {r.commit && (
                    <span className="inline-flex items-center gap-1 font-mono" title="Commit reviewed">
                      <GitCommitHorizontal className="size-3.5" aria-hidden />
                      {r.commit.slice(0, 7)}
                    </span>
                  )}
                  {r.date && <time dateTime={r.date}>{r.date}</time>}
                </span>
              </summary>
              <div className="border-t border-hairline">
                {r.summary && <p className="px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line text-ink-muted">{r.summary}</p>}
                {r.comments.length > 0 ? (
                  <div className={r.summary ? "border-t border-hairline" : undefined}>
                    <ReviewComments
                      projectId={projectId}
                      sliceKey={sliceKey}
                      round={r.round}
                      comments={r.comments.map(({ index, done, severity, location, text }) => ({ index, done, severity, location, text }))}
                    />
                  </div>
                ) : (
                  !r.summary && <p className="px-4 py-3 text-[13px] text-ink-subtle">No comments.</p>
                )}
                <p className="border-t border-hairline px-4 py-2 font-mono text-[11.5px] text-ink-tertiary">
                  <Link href={`/projects/${projectId}/docs?path=${encodeURIComponent(r.docPath)}`} className="hover:text-ink">
                    {DOCS_DIR}/{r.docPath}
                  </Link>
                </p>
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-2">
      <dt className="text-ink-subtle">{label}</dt>
      <dd className="text-ink-muted">{children}</dd>
    </div>
  );
}
