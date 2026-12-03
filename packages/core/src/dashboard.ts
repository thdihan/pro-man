import { eq } from "drizzle-orm";
import { getDb } from "./db.ts";
import { listProjects } from "./projects.ts";
import { listFeatures } from "./sync.ts";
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

export async function inProgressFeatures(limit = 12) {
  const rows = await listFeatures();
  return rows
    .filter((f) => f.status === "in_progress" || f.status === "in_review")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export type Deadline = { kind: "project" | "feature"; key: string; title: string; due: string; projectId: string; status: string };

export async function upcomingDeadlines(limit = 10): Promise<Deadline[]> {
  const [projects, features] = await Promise.all([listProjects(), listFeatures()]);
  const items: Deadline[] = [
    ...projects
      .filter((p) => p.dueDate && !["done", "archived", "maintenance"].includes(p.status))
      .map((p) => ({ kind: "project" as const, key: p.prefix, title: p.name, due: p.dueDate!, projectId: p.id, status: p.status })),
    ...features
      .filter((f) => f.due && f.status !== "done" && f.status !== "dropped")
      .map((f) => ({ kind: "feature" as const, key: f.key, title: f.title, due: f.due!, projectId: f.projectId, status: f.status })),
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
