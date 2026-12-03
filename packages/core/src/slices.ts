import { readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { and, asc, eq, sql } from "drizzle-orm";
import { DOCS_DIR, SLICE_STATUSES, type FeatureState, type ReviewVerdict, type SliceStatus } from "./constants.ts";
import { getDb } from "./db.ts";
import { getProject, ProManError } from "./projects.ts";
import { docs, features, projects, reviews, slices, type Feature, type Slice } from "./schema.ts";
import { getSliceReviews } from "./reviews.ts";
import { getDoc, hashOf, parseDoc } from "./sync.ts";

/** Latest review round of a slice; `blocking` = open must + should comments. */
export type SliceReviewBrief = { round: number; verdict: ReviewVerdict; blocking: number; mustOpen: number };
export type SliceRow = Slice & { projectName: string; projectPrefix: string; featureTitle: string | null; review: SliceReviewBrief | null };

export function isSliceStatus(s: string): s is SliceStatus {
  return (SLICE_STATUSES as readonly string[]).includes(s);
}

/** Natural order: development-plan order first, then ID number. */
const bySeq = (a: Slice, b: Slice) => (a.sortOrder ?? a.seq) - (b.sortOrder ?? b.seq) || a.seq - b.seq;

export async function listSlices(
  opts: { projectId?: string; status?: SliceStatus; feature?: string; dueBefore?: string } = {},
): Promise<SliceRow[]> {
  const db = await getDb();
  const rows = await db
    .select({ s: slices, projectName: projects.name, projectPrefix: projects.prefix, featureTitle: features.title })
    .from(slices)
    .innerJoin(projects, eq(slices.projectId, projects.id))
    .leftJoin(features, and(eq(features.projectId, slices.projectId), eq(features.slug, slices.featureSlug)))
    .where(opts.projectId ? eq(slices.projectId, opts.projectId) : undefined);
  const latest = new Map<string, SliceReviewBrief>();
  for (const r of await db.select().from(reviews).where(opts.projectId ? eq(reviews.projectId, opts.projectId) : undefined)) {
    const k = `${r.projectId}:${r.sliceKey}`;
    if ((latest.get(k)?.round ?? 0) < r.round)
      latest.set(k, { round: r.round, verdict: r.verdict, blocking: r.mustOpen + r.shouldOpen, mustOpen: r.mustOpen });
  }
  return rows
    .map((r) => ({
      ...r.s,
      projectName: r.projectName,
      projectPrefix: r.projectPrefix,
      featureTitle: r.featureTitle,
      review: latest.get(`${r.s.projectId}:${r.s.key}`) ?? null,
    }))
    .filter(
      (s) =>
        (!opts.status || s.status === opts.status) &&
        (!opts.feature || s.featureSlug === opts.feature) &&
        (!opts.dueBefore || (s.due !== null && s.due <= opts.dueBefore)),
    )
    .sort((a, b) => a.projectPrefix.localeCompare(b.projectPrefix) || bySeq(a, b));
}

export async function getSlice(project: string, key: string) {
  const p = await getProject(project);
  const db = await getDb();
  const [row] = await db
    .select()
    .from(slices)
    .where(and(eq(slices.projectId, p.id), eq(slices.key, key.trim().toUpperCase())));
  if (!row) throw new ProManError("not_found", `No slice ${key} in ${p.prefix}. Sync docs if you just created it.`);
  const doc = await getDoc(p.id, row.docPath);
  const feature = row.featureSlug
    ? ((await db.select().from(features).where(and(eq(features.projectId, p.id), eq(features.slug, row.featureSlug))))[0] ?? null)
    : null;
  const featureDoc = feature ? await getDoc(p.id, feature.docPath) : null;
  const siblings = row.featureSlug ? (await listSlices({ projectId: p.id, feature: row.featureSlug })).filter((s) => s.key !== row.key) : [];
  const reviews = await getSliceReviews(p.id, row.key);
  return { project: p, slice: row, content: doc?.content ?? "", feature, featureContent: featureDoc?.content ?? null, siblings, reviews };
}

/** Rewrites (or adds) `key: value` inside a Markdown file's front-matter block. */
export function setFrontMatterField(raw: string, key: string, value: string): string {
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return `---\n${key}: ${value}\n---\n\n${raw}`;
  const block = fm[1]!;
  const line = new RegExp(`^${key}:.*$`, "m");
  const next = line.test(block) ? block.replace(line, `${key}: ${value}`) : `${block}\n${key}: ${value}`;
  return raw.replace(block, next);
}

/**
 * Changes a slice's status. The slice file is rewritten first (the repo stays the source of
 * truth), then the database. Used by the board, the slice page and the MCP.
 */
export async function setSliceStatus(project: string, key: string, status: SliceStatus): Promise<Slice> {
  if (!isSliceStatus(status)) throw new ProManError("invalid", `Unknown slice status "${status}". Use one of: ${SLICE_STATUSES.join(", ")}.`);
  const { project: p, slice } = await getSlice(project, key);
  if (!p.localPath) throw new ProManError("invalid", "Project is not linked to a local folder.");
  const root = resolve(p.localPath, DOCS_DIR);
  const file = resolve(root, slice.docPath);
  if (!file.startsWith(root + sep)) throw new ProManError("invalid", "Slice path escapes project-docs/.");

  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    throw new ProManError("not_found", `${DOCS_DIR}/${slice.docPath} no longer exists. Sync docs.`);
  }
  const { data } = parseDoc(raw);
  if (String(data.id ?? "").toUpperCase() !== slice.key) {
    throw new ProManError("conflict", `${DOCS_DIR}/${slice.docPath} no longer has id ${slice.key}. Sync docs first.`);
  }
  const next = setFrontMatterField(raw, "status", status);
  if (next !== raw) await writeFile(file, next);

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .update(docs)
    .set({ content: next, hash: hashOf(next), updatedAt: now })
    .where(and(eq(docs.projectId, p.id), eq(docs.path, slice.docPath)));
  const [row] = await db.update(slices).set({ status, updatedAt: now }).where(eq(slices.id, slice.id)).returning();
  await db.update(projects).set({ updatedAt: now }).where(eq(projects.id, p.id));
  return row!;
}

/** Reserves the next slice ID, e.g. TODO-13. */
export async function nextSliceId(project: string): Promise<string> {
  const db = await getDb();
  const p = await getProject(project);
  const [row] = await db
    .update(projects)
    .set({ sliceSeq: sql`${projects.sliceSeq} + 1` })
    .where(eq(projects.id, p.id))
    .returning({ seq: projects.sliceSeq, prefix: projects.prefix });
  return `${row!.prefix}-${row!.seq}`;
}

/* ---------- features (state derived from slices) ---------- */

export type FeatureRow = Feature & {
  projectName: string;
  projectPrefix: string;
  state: FeatureState;
  sliceCount: number;
  doneCount: number;
};

export function deriveFeatureState(statuses: SliceStatus[]): FeatureState {
  const live = statuses.filter((s) => s !== "dropped");
  if (live.length === 0) return "not_planned";
  if (live.every((s) => s === "done")) return "done";
  if (live.some((s) => s !== "backlog" && s !== "todo")) return "in_progress";
  return "planned";
}

export async function listFeatures(opts: { projectId?: string } = {}): Promise<FeatureRow[]> {
  const db = await getDb();
  const [rows, allSlices] = await Promise.all([
    db
      .select({ f: features, projectName: projects.name, projectPrefix: projects.prefix })
      .from(features)
      .innerJoin(projects, eq(features.projectId, projects.id))
      .where(opts.projectId ? eq(features.projectId, opts.projectId) : undefined)
      .orderBy(asc(features.title)),
    db.select({ projectId: slices.projectId, featureSlug: slices.featureSlug, status: slices.status }).from(slices),
  ]);
  return rows.map(({ f, projectName, projectPrefix }) => {
    const mine = allSlices.filter((s) => s.projectId === f.projectId && s.featureSlug === f.slug).map((s) => s.status);
    return {
      ...f,
      projectName,
      projectPrefix,
      state: deriveFeatureState(mine),
      sliceCount: mine.filter((s) => s !== "dropped").length,
      doneCount: mine.filter((s) => s === "done").length,
    };
  });
}
