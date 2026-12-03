import { existsSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { asc, desc, eq, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { getDb } from "./db.ts";
import { DOCS_DIR } from "./sync.ts";
import { PROJECT_STATUSES, projects, type Project, type ProjectStatus } from "./schema.ts";

const nano = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 10);
const PREFIX_RE = /^[A-Z][A-Z0-9]{1,7}$/;

export class ProManError extends Error {
  constructor(
    public code: "not_found" | "invalid" | "conflict",
    message: string,
  ) {
    super(message);
  }
}

export function normalizePrefix(prefix: string): string {
  const p = prefix.trim().toUpperCase();
  if (!PREFIX_RE.test(p)) throw new ProManError("invalid", "Prefix must be 2–8 characters: a letter, then letters or digits (e.g. TODO).");
  return p;
}

export function isProjectStatus(s: string): s is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(s);
}

export async function listProjects(opts: { status?: ProjectStatus } = {}): Promise<Project[]> {
  const db = await getDb();
  const q = db.select().from(projects);
  return (opts.status ? q.where(eq(projects.status, opts.status)) : q).orderBy(desc(projects.updatedAt));
}

export async function getProject(idOrPrefix: string): Promise<Project> {
  const db = await getDb();
  const key = idOrPrefix.trim();
  const [row] = await db
    .select()
    .from(projects)
    .where(key.startsWith("prj_") ? eq(projects.id, key) : eq(projects.prefix, key.toUpperCase()))
    .limit(1);
  if (!row) throw new ProManError("not_found", `No project with id or prefix "${idOrPrefix}".`);
  return row;
}

export async function createProject(input: { name: string; prefix: string; idea?: string | null }): Promise<Project> {
  const db = await getDb();
  const name = input.name.trim();
  if (!name) throw new ProManError("invalid", "Name is required.");
  const prefix = normalizePrefix(input.prefix);
  const [clash] = await db.select({ id: projects.id }).from(projects).where(eq(projects.prefix, prefix));
  if (clash) throw new ProManError("conflict", `Prefix ${prefix} is already used.`);
  const [row] = await db
    .insert(projects)
    .values({ id: `prj_${nano()}`, name, prefix, idea: input.idea?.trim() || null })
    .returning();
  return row!;
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<Project, "name" | "idea" | "dueDate">>,
): Promise<Project> {
  const db = await getDb();
  const [row] = await db
    .update(projects)
    .set({ ...patch, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, id))
    .returning();
  if (!row) throw new ProManError("not_found", `No project ${id}.`);
  return row;
}

export async function setProjectStatus(id: string, status: ProjectStatus): Promise<Project> {
  if (!isProjectStatus(status)) throw new ProManError("invalid", `Unknown status "${status}".`);
  const db = await getDb();
  const current = await getProject(id);
  const [row] = await db
    .update(projects)
    .set({ status, previousStatus: current.status, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, current.id))
    .returning();
  return row!;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(projects).where(eq(projects.id, id));
}

/** Reserves the next feature key, e.g. TODO-13. */
export async function nextFeatureId(idOrPrefix: string): Promise<string> {
  const db = await getDb();
  const p = await getProject(idOrPrefix);
  const [row] = await db
    .update(projects)
    .set({ featureSeq: sql`${projects.featureSeq} + 1` })
    .where(eq(projects.id, p.id))
    .returning({ seq: projects.featureSeq, prefix: projects.prefix });
  return `${row!.prefix}-${row!.seq}`;
}

/* ---------- linking (connect handshake) ---------- */

export async function linkProject(id: string, localPath: string): Promise<Project> {
  if (!isAbsolute(localPath)) throw new ProManError("invalid", "localPath must be an absolute path.");
  const path = resolve(localPath);
  if (!existsSync(path) || !statSync(path).isDirectory()) throw new ProManError("invalid", `Folder not found: ${path}`);
  const db = await getDb();
  const p = await getProject(id);
  const [clash] = await db.select().from(projects).where(eq(projects.localPath, path));
  if (clash && clash.id !== p.id) throw new ProManError("conflict", `Folder is already linked to ${clash.name} (${clash.prefix}).`);
  const now = new Date().toISOString();
  const [row] = await db
    .update(projects)
    .set({ localPath: path, linkedAt: now, updatedAt: now })
    .where(eq(projects.id, p.id))
    .returning();
  return row!;
}

export type CheckItem = { ok: boolean; level: "ok" | "warn" | "error"; label: string };

export async function verifyLink(id: string): Promise<{ project: Project; ready: boolean; checks: CheckItem[] }> {
  const p = await getProject(id);
  const checks: CheckItem[] = [{ ok: true, level: "ok", label: `Project: ${p.name} (${p.prefix} · ${p.id})` }];
  if (!p.localPath) {
    checks.push({ ok: false, level: "error", label: "Not linked to a local folder" });
    return { project: p, ready: false, checks };
  }
  const folderOk = existsSync(p.localPath);
  checks.push({ ok: folderOk, level: folderOk ? "ok" : "error", label: `Linked folder: ${p.localPath}` });
  const docsDir = join(p.localPath, DOCS_DIR);
  const readme = existsSync(join(docsDir, "README.md"));
  checks.push({ ok: readme, level: readme ? "ok" : "error", label: `${DOCS_DIR}/README.md ${readme ? "found" : "missing"}` });
  const manifest = existsSync(join(docsDir, ".proman.json"));
  checks.push({ ok: manifest, level: manifest ? "ok" : "warn", label: `${DOCS_DIR}/.proman.json ${manifest ? "found" : "missing"}` });
  const features = existsSync(join(docsDir, "features"));
  checks.push({ ok: features, level: features ? "ok" : "warn", label: `${DOCS_DIR}/features/ ${features ? "found" : "missing"}` });
  return { project: p, ready: checks.every((c) => c.level !== "error"), checks };
}

export async function projectsByName(): Promise<Project[]> {
  const db = await getDb();
  return db.select().from(projects).orderBy(asc(projects.name));
}
