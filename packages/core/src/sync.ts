import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
import matter from "gray-matter";
import { DOCS_DIR, PRIORITIES, REVIEW_VERDICTS, SLICE_STATUSES, type Priority, type ReviewVerdict, type SliceStatus } from "./constants.ts";
import { getDb } from "./db.ts";
import { countComments, parseReviewComments } from "./review-parse.ts";
import { docs, features, projects, reviews, slices, type Doc } from "./schema.ts";

export type SyncResult = {
  docs: number;
  added: number;
  updated: number;
  removed: number;
  features: number;
  slices: number;
  reviews: number;
  warnings: string[];
  syncedAt: string;
};

export function hashOf(raw: string) {
  return createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
}

export function parseDoc(raw: string): { data: Record<string, unknown>; body: string; ok: boolean } {
  try {
    const m = matter(raw);
    return { data: m.data as Record<string, unknown>, body: m.content, ok: true };
  } catch {
    return { data: {}, body: raw, ok: false };
  }
}

function titleOf(body: string, data: Record<string, unknown>, path: string): string {
  if (typeof data.title === "string" && data.title.trim()) return data.title.trim();
  const h1 = body.match(/^#\s+(.+)$/m);
  if (h1?.[1]) return h1[1].trim();
  return path.split("/").pop()!.replace(/\.md$/i, "");
}

function asDate(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return null;
}

const asPriority = (v: unknown): Priority | null => ((PRIORITIES as readonly string[]).includes(String(v)) ? (v as Priority) : null);

/** Feature slug from a `feature:` value: "task-lists", "features/task-lists.md" or "../features/task-lists.md". */
export function featureSlugOf(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  return v.trim().split("/").pop()!.replace(/\.md$/i, "").toLowerCase();
}

/** Counts checklist items under "## Acceptance criteria" (or the whole body if there is no such section). */
export function acceptanceProgress(body: string): { total: number; done: number } {
  const section = body.match(/^##\s+acceptance criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  const text = section ? section[1]! : body;
  const items = [...text.matchAll(/^\s*[-*]\s+\[( |x|X)\]/gm)];
  return { total: items.length, done: items.filter((m) => m[1] !== " ").length };
}

/**
 * Reads <localPath>/project-docs/**.md into the app. Files are the source of truth:
 * docs, features (features/*.md) and slices (slices/*.md) are rebuilt from them.
 */
export async function syncDocs(projectId: string): Promise<SyncResult> {
  const db = await getDb();
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!p) throw new Error(`No project ${projectId}.`);
  if (!p.localPath) throw new Error("Project is not linked to a local folder. Link it first.");
  const root = join(p.localPath, DOCS_DIR);
  if (!existsSync(root)) throw new Error(`${DOCS_DIR}/ not found in ${p.localPath}.`);

  const warnings: string[] = [];
  const existing = new Map((await db.select().from(docs).where(eq(docs.projectId, p.id))).map((d) => [d.path, d]));
  const seenPaths: string[] = [];
  const featureSlugs: string[] = [];
  const sliceKeys: string[] = [];
  const sliceFeatureRefs: { path: string; key: string; slug: string }[] = [];
  const reviewIds: string[] = [];
  const reviewRefs: { path: string; key: string }[] = [];
  let added = 0;
  let updated = 0;
  let maxSeq = p.sliceSeq;
  const now = new Date().toISOString();
  const isIndex = (path: string) => /(^|\/)readme\.md$/i.test(path);

  for (const file of (await walk(root)).sort()) {
    const path = relative(root, file).split(sep).join("/");
    const raw = await readFile(file, "utf8");
    const hash = hashOf(raw);
    const { data, body, ok } = parseDoc(raw);
    if (!ok) warnings.push(`${path}: invalid front-matter, shown as plain text`);
    const title = titleOf(body, data, path);
    seenPaths.push(path);

    const prev = existing.get(path);
    if (!prev) {
      await db.insert(docs).values({ projectId: p.id, path, title, content: raw, hash, updatedAt: now });
      added++;
    } else if (prev.hash !== hash) {
      await db.update(docs).set({ title, content: raw, hash, updatedAt: now }).where(eq(docs.id, prev.id));
      updated++;
    }

    if (path.startsWith("features/") && !isIndex(path)) {
      const slug = path.slice("features/".length).replace(/\.md$/i, "").toLowerCase();
      if (data.id !== undefined || data.status !== undefined) {
        warnings.push(`${path}: feature docs no longer use "id"/"status"; plan the work as slices in slices/ instead`);
      }
      const values = { title, priority: asPriority(data.priority), due: asDate(data.due), docPath: path, updatedAt: now };
      await db
        .insert(features)
        .values({ projectId: p.id, slug, ...values })
        .onConflictDoUpdate({ target: [features.projectId, features.slug], set: values });
      featureSlugs.push(slug);
    }

    if (path.startsWith("slices/") && !isIndex(path)) {
      const key = typeof data.id === "string" ? data.id.trim().toUpperCase() : null;
      const seq = key ? Number(key.split("-").pop()) : NaN;
      if (!key || !Number.isInteger(seq)) {
        warnings.push(`${path}: slice needs an "id" like ${p.prefix}-1 in its front-matter`);
        continue;
      }
      if (sliceKeys.includes(key)) {
        warnings.push(`${path}: duplicate slice id ${key}, skipped`);
        continue;
      }
      if (!key.startsWith(`${p.prefix}-`)) warnings.push(`${path}: id ${key} does not use prefix ${p.prefix}`);
      if (seq > maxSeq) maxSeq = seq;
      const status = (SLICE_STATUSES as readonly string[]).includes(String(data.status)) ? (data.status as SliceStatus) : "backlog";
      if (data.status && status !== data.status) warnings.push(`${path}: unknown status "${data.status}", using backlog`);
      const featureSlug = featureSlugOf(data.feature);
      if (!featureSlug) warnings.push(`${path}: slice ${key} has no "feature"`);
      else sliceFeatureRefs.push({ path, key, slug: featureSlug });
      const ac = acceptanceProgress(body);
      const values = {
        seq,
        title,
        featureSlug,
        status,
        priority: asPriority(data.priority) ?? "medium",
        sortOrder: Number.isInteger(Number(data.order)) && data.order !== undefined ? Number(data.order) : null,
        due: asDate(data.due),
        acTotal: ac.total,
        acDone: ac.done,
        docPath: path,
        updatedAt: now,
      };
      await db
        .insert(slices)
        .values({ projectId: p.id, key, ...values })
        .onConflictDoUpdate({ target: [slices.projectId, slices.key], set: values });
      sliceKeys.push(key);
    }

    if (path.startsWith("reviews/") && !isIndex(path)) {
      const fromName = path.match(/([A-Za-z][A-Za-z0-9]*-\d+)-review-(\d+)\.md$/i);
      const key = (typeof data.slice === "string" ? data.slice : fromName?.[1] ?? "").trim().toUpperCase();
      const round = Number(data.round ?? fromName?.[2]);
      if (!key || !Number.isInteger(round) || round < 1) {
        warnings.push(`${path}: review needs "slice" and "round" in its front-matter (or a name like ${p.prefix}-1-review-1.md)`);
        continue;
      }
      const id = `${key}#${round}`;
      if (reviewIds.includes(id)) {
        warnings.push(`${path}: duplicate review round ${round} for ${key}, skipped`);
        continue;
      }
      const verdict = (REVIEW_VERDICTS as readonly string[]).includes(String(data.verdict)) ? (data.verdict as ReviewVerdict) : "commented";
      if (data.verdict && verdict !== data.verdict) warnings.push(`${path}: unknown verdict "${data.verdict}", using commented`);
      const counts = countComments(parseReviewComments(raw));
      const values = {
        verdict,
        commit: data.commit !== undefined && data.commit !== null ? String(data.commit) : null,
        date: asDate(data.date),
        ...counts,
        docPath: path,
        updatedAt: now,
      };
      await db
        .insert(reviews)
        .values({ projectId: p.id, sliceKey: key, round, ...values })
        .onConflictDoUpdate({ target: [reviews.projectId, reviews.sliceKey, reviews.round], set: values });
      reviewIds.push(id);
      reviewRefs.push({ path, key });
    }
  }

  for (const ref of reviewRefs) {
    if (!sliceKeys.includes(ref.key)) warnings.push(`${ref.path}: review is for ${ref.key}, but there is no slice with that id`);
  }

  for (const ref of sliceFeatureRefs) {
    if (!featureSlugs.includes(ref.slug)) warnings.push(`${ref.path}: feature "${ref.slug}" has no features/${ref.slug}.md`);
  }

  const notIn = (xs: string[]) => (xs.length ? xs : ["\u0000"]);
  const stale = [...existing.keys()].filter((k) => !seenPaths.includes(k));
  if (stale.length) await db.delete(docs).where(and(eq(docs.projectId, p.id), notInArray(docs.path, notIn(seenPaths))));
  await db.delete(features).where(and(eq(features.projectId, p.id), notInArray(features.slug, notIn(featureSlugs))));
  await db.delete(slices).where(and(eq(slices.projectId, p.id), notInArray(slices.key, notIn(sliceKeys))));
  const keptReviews = (await db.select({ id: reviews.id, k: reviews.sliceKey, r: reviews.round }).from(reviews).where(eq(reviews.projectId, p.id)))
    .filter((r) => !reviewIds.includes(`${r.k}#${r.r}`))
    .map((r) => r.id);
  if (keptReviews.length) await db.delete(reviews).where(inArray(reviews.id, keptReviews));
  await db.update(projects).set({ lastSyncedAt: now, sliceSeq: maxSeq, updatedAt: now }).where(eq(projects.id, p.id));

  if (!seenPaths.includes("README.md")) warnings.push(`${DOCS_DIR}/README.md is missing; it is the project's entry point`);
  return {
    docs: seenPaths.length,
    added,
    updated,
    removed: stale.length,
    features: featureSlugs.length,
    slices: sliceKeys.length,
    reviews: reviewIds.length,
    warnings,
    syncedAt: now,
  };
}

export async function listDocs(projectId: string): Promise<Pick<Doc, "path" | "title" | "updatedAt">[]> {
  const db = await getDb();
  return db
    .select({ path: docs.path, title: docs.title, updatedAt: docs.updatedAt })
    .from(docs)
    .where(eq(docs.projectId, projectId))
    .orderBy(asc(docs.path));
}

export async function getDoc(projectId: string, path: string): Promise<Doc | null> {
  const db = await getDb();
  const [row] = await db.select().from(docs).where(and(eq(docs.projectId, projectId), eq(docs.path, path)));
  return row ?? null;
}
