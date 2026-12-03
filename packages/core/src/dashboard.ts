import { eq } from "drizzle-orm";
import { getDb } from "./db.ts";
import { listProjects } from "./projects.ts";
import { listReviews } from "./reviews.ts";
import { listFeatures, listSlices } from "./slices.ts";
import { settings, type ProjectStatus } from "./schema.ts";

const ACTIVE: ProjectStatus[] = ["planning", "ready", "in_development", "in_review"];

export async function dashboardStats() {
  const all = await listProjects();
  const byStatus = Object.fromEntries(all.map((p) => [p.status, 0])) as Record<string, number>;
  for (const p of all) byStatus[p.status] = (byStatus[p.status] ?? 0) + 1;
  return {
    total: all.length,
    ongoing: all.filter((p) => ACTIVE.includes(p.status)).length,
    done: all.filter((p) => p.status === "done" || p.status === "maintenance").length,
    ideas: all.filter((p) => p.status === "idea").length,
    byStatus,
  };
}

export async function inProgressSlices(limit = 12) {
  const rows = await listSlices();
  const active = ["in_progress", "in_review", "changes_requested"];
  return rows
    .filter((s) => active.includes(s.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

/** Latest review round per slice, newest first (open ones first). */
export async function recentReviews(limit = 8) {
  const rows = await listReviews();
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    const k = `${r.projectId}:${r.sliceKey}`;
    const prev = latest.get(k);
    if (!prev || r.round > prev.round) latest.set(k, r);
  }
  return [...latest.values()]
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt))
    .slice(0, limit);
}

export type Deadline = {
  kind: "project" | "feature" | "slice";
  key: string;
  title: string;
  due: string;
  projectId: string;
  href: string;
};

export async function upcomingDeadlines(limit = 10): Promise<Deadline[]> {
  const [projects, features, slices] = await Promise.all([listProjects(), listFeatures(), listSlices()]);
  const items: Deadline[] = [
    ...projects
      .filter((p) => p.dueDate && !["done", "archived", "maintenance"].includes(p.status))
      .map((p) => ({ kind: "project" as const, key: p.prefix, title: p.name, due: p.dueDate!, projectId: p.id, href: `/projects/${p.id}` })),
    ...features
      .filter((f) => f.due && f.state !== "done")
      .map((f) => ({
        kind: "feature" as const,
        key: f.slug,
        title: f.title,
        due: f.due!,
        projectId: f.projectId,
        href: `/projects/${f.projectId}/docs?path=${encodeURIComponent(f.docPath)}`,
      })),
    ...slices
      .filter((s) => s.due && s.status !== "done" && s.status !== "dropped")
      .map((s) => ({ kind: "slice" as const, key: s.key, title: s.title, due: s.due!, projectId: s.projectId, href: `/projects/${s.projectId}/slices/${s.key}` })),
  ];
  return items.sort((a, b) => a.due.localeCompare(b.due)).slice(0, limit);
}

/* ---------- dashboard layout (configurable widgets) ---------- */

export type WidgetPlacement = { id: string; x: number; y: number; w: number; h: number };

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  const json = JSON.stringify(value);
  await db.insert(settings).values({ key, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } });
}
