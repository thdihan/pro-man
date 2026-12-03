import { readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { DOCS_DIR } from "./constants.ts";
import { getDb } from "./db.ts";
import { getProject, ProManError } from "./projects.ts";
import { countComments, parseReviewComments, reviewSummary, setCommentDone, type ReviewComment } from "./review-parse.ts";
import { docs, projects, reviews, slices, type Review } from "./schema.ts";
import { getDoc, hashOf, parseDoc } from "./sync.ts";

export * from "./review-parse.ts";

export type ReviewRow = Review & { projectName: string; projectPrefix: string; sliceTitle: string | null; resolved: boolean };
export type ReviewDetail = ReviewRow & { summary: string | null; comments: ReviewComment[]; content: string };

/** A review is resolved when no `must` or `should` comment is open. */
export const isResolved = (r: Pick<Review, "mustOpen" | "shouldOpen">) => r.mustOpen + r.shouldOpen === 0;

export async function listReviews(opts: { projectId?: string; sliceKey?: string; openOnly?: boolean; limit?: number } = {}): Promise<ReviewRow[]> {
  const db = await getDb();
  const rows = await db
    .select({ r: reviews, projectName: projects.name, projectPrefix: projects.prefix, sliceTitle: slices.title })
    .from(reviews)
    .innerJoin(projects, eq(reviews.projectId, projects.id))
    .leftJoin(slices, and(eq(slices.projectId, reviews.projectId), eq(slices.key, reviews.sliceKey)))
    .where(
      and(
        opts.projectId ? eq(reviews.projectId, opts.projectId) : undefined,
        opts.sliceKey ? eq(reviews.sliceKey, opts.sliceKey.trim().toUpperCase()) : undefined,
      ),
    )
    .orderBy(desc(reviews.date), desc(reviews.updatedAt), desc(reviews.round));
  const out = rows
    .map(({ r, ...rest }) => ({ ...r, ...rest, resolved: isResolved(r) }))
    .filter((r) => !opts.openOnly || !r.resolved);
  return opts.limit ? out.slice(0, opts.limit) : out;
}

/** All review rounds of one slice, newest round first, with parsed comments. */
export async function getSliceReviews(projectId: string, sliceKey: string): Promise<ReviewDetail[]> {
  const rows = (await listReviews({ projectId, sliceKey })).sort((a, b) => b.round - a.round);
  return Promise.all(
    rows.map(async (r) => {
      const content = (await getDoc(projectId, r.docPath))?.content ?? "";
      return { ...r, content, summary: reviewSummary(parseDoc(content).body), comments: parseReviewComments(content) };
    }),
  );
}

export async function nextReviewRound(projectId: string, sliceKey: string): Promise<number> {
  const rows = await listReviews({ projectId, sliceKey });
  return Math.max(0, ...rows.map((r) => r.round)) + 1;
}

/**
 * Marks one review comment resolved (or open again). The review file is rewritten first, then the
 * database. `expectText` guards against the file having changed since the page was loaded.
 */
export async function setReviewComment(
  project: string,
  sliceKey: string,
  round: number,
  index: number,
  done: boolean,
  expectText?: string,
): Promise<ReviewDetail> {
  const p = await getProject(project);
  if (!p.localPath) throw new ProManError("invalid", "Project is not linked to a local folder.");
  const db = await getDb();
  const key = sliceKey.trim().toUpperCase();
  const [row] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.projectId, p.id), eq(reviews.sliceKey, key), eq(reviews.round, round)));
  if (!row) throw new ProManError("not_found", `No review round ${round} for ${key}. Sync docs if you just wrote it.`);

  const root = resolve(p.localPath, DOCS_DIR);
  const file = resolve(root, row.docPath);
  if (!file.startsWith(root + sep)) throw new ProManError("invalid", "Review path escapes project-docs/.");
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    throw new ProManError("not_found", `${DOCS_DIR}/${row.docPath} no longer exists. Sync docs.`);
  }
  const comment = parseReviewComments(raw)[index];
  if (!comment || (expectText !== undefined && comment.text !== expectText)) {
    throw new ProManError("conflict", `${DOCS_DIR}/${row.docPath} has changed. Sync docs and try again.`);
  }
  const next = setCommentDone(raw, index, done)!;
  if (next !== raw) await writeFile(file, next);

  const now = new Date().toISOString();
  const counts = countComments(parseReviewComments(next));
  await db
    .update(docs)
    .set({ content: next, hash: hashOf(next), updatedAt: now })
    .where(and(eq(docs.projectId, p.id), eq(docs.path, row.docPath)));
  await db.update(reviews).set({ ...counts, updatedAt: now }).where(eq(reviews.id, row.id));
  await db.update(projects).set({ updatedAt: now }).where(eq(projects.id, p.id));
  const detail = (await getSliceReviews(p.id, key)).find((r) => r.round === round);
  return detail!;
}
