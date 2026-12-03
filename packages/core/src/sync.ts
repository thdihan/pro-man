import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { and, asc, eq, notInArray } from "drizzle-orm";
import matter from "gray-matter";
import { getDb } from "./db.ts";
import {
  docs,
  features,
  FEATURE_STATUSES,
  PRIORITIES,
  projects,
  type Doc,
  type Feature,
  type FeatureStatus,
  type Priority,
} from "./schema.ts";

export const DOCS_DIR = "project-docs";

export type SyncResult = {
  docs: number;
  added: number;
  updated: number;
  removed: number;
  features: number;
  warnings: string[];
  syncedAt: string;
};

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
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

/**
 * Reads <localPath>/project-docs/**.md into the app. Docs are the source of truth;
 * features are derived from front-matter in project-docs/features/*.md.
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
  const seenKeys: string[] = [];
  let added = 0;
  let updated = 0;
  let maxSeq = p.featureSeq;
  const now = new Date().toISOString();

  for (const file of await walk(root)) {
    const path = relative(root, file).split(sep).join("/");
    const raw = await readFile(file, "utf8");
    const hash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
    let parsed: matter.GrayMatterFile<string>;
    try {
      parsed = matter(raw);
    } catch {
      warnings.push(`${path}: invalid front-matter, stored as plain text`);
      parsed = { content: raw, data: {} } as matter.GrayMatterFile<string>;
    }
    const title = titleOf(parsed.content, parsed.data, path);
    seenPaths.push(path);

    const prev = existing.get(path);
    if (!prev) {
      await db.insert(docs).values({ projectId: p.id, path, title, content: raw, hash, updatedAt: now });
      added++;
    } else if (prev.hash !== hash) {
      await db.update(docs).set({ title, content: raw, hash, updatedAt: now }).where(eq(docs.id, prev.id));
      updated++;
    }

    // Feature docs: project-docs/features/<KEY>-*.md with an `id` in front-matter.
    if (path.startsWith("features/") && path !== "features/README.md") {
      const d = parsed.data as Record<string, unknown>;
      const key = typeof d.id === "string" ? d.id.trim().toUpperCase() : null;
      if (!key) {
        warnings.push(`${path}: feature doc has no "id" in front-matter`);
        continue;
      }
      if (!key.startsWith(`${p.prefix}-`)) warnings.push(`${path}: id ${key} does not use prefix ${p.prefix}`);
      const seq = Number(key.split("-").pop());
      if (Number.isInteger(seq) && seq > maxSeq) maxSeq = seq;
      const status = (FEATURE_STATUSES as readonly string[]).includes(String(d.status))
        ? (d.status as FeatureStatus)
        : "backlog";
      if (d.status && status !== d.status) warnings.push(`${path}: unknown status "${d.status}", using backlog`);
      const priority = (PRIORITIES as readonly string[]).includes(String(d.priority)) ? (d.priority as Priority) : "medium";
      const values = { title, status, priority, due: asDate(d.due), docPath: path, updatedAt: now };
      await db
        .insert(features)
        .values({ projectId: p.id, key, ...values })
        .onConflictDoUpdate({ target: [features.projectId, features.key], set: values });
      seenKeys.push(key);
    }
  }

  const stale = [...existing.keys()].filter((k) => !seenPaths.includes(k));
  if (stale.length) await db.delete(docs).where(and(eq(docs.projectId, p.id), notInArray(docs.path, seenPaths.length ? seenPaths : [""])));
  await db
    .delete(features)
    .where(and(eq(features.projectId, p.id), notInArray(features.key, seenKeys.length ? seenKeys : [""])));
  await db.update(projects).set({ lastSyncedAt: now, featureSeq: maxSeq, updatedAt: now }).where(eq(projects.id, p.id));

  if (!seenPaths.includes("README.md")) warnings.push(`${DOCS_DIR}/README.md is missing — it is the project's entry point`);
  return { docs: seenPaths.length, added, updated, removed: stale.length, features: seenKeys.length, warnings, syncedAt: now };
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

export async function listFeatures(
  opts: { projectId?: string; status?: FeatureStatus; dueBefore?: string } = {},
): Promise<(Feature & { projectName: string; projectPrefix: string })[]> {
  const db = await getDb();
  const rows = await db
    .select({ f: features, projectName: projects.name, projectPrefix: projects.prefix })
    .from(features)
    .innerJoin(projects, eq(features.projectId, projects.id))
    .orderBy(asc(features.key));
  return rows
    .map((r) => ({ ...r.f, projectName: r.projectName, projectPrefix: r.projectPrefix }))
    .filter(
      (f) =>
        (!opts.projectId || f.projectId === opts.projectId) &&
        (!opts.status || f.status === opts.status) &&
        (!opts.dueBefore || (f.due !== null && f.due <= opts.dueBefore)),
    );
}
