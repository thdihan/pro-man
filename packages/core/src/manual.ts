/**
 * Manual mode: everything an agent does through the MCP server, available to the app's UI.
 * Every function writes Markdown into the linked repo first, then syncs, so the files stay
 * the source of truth.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "./db.ts";
import { DOCS_DIR, PRIORITIES, SLICE_STATUSES, type Priority, type SliceStatus } from "./constants.ts";
import { getProject, linkProject, ProManError, verifyLink } from "./projects.ts";
import { docs, features, projects, reviews, slices, type Project } from "./schema.ts";
import { nextSliceId } from "./slices.ts";
import { hashOf, syncDocs, type SyncResult } from "./sync.ts";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function docsRoot(p: Project): string {
  if (!p.localPath) throw new ProManError("invalid", "Project is not linked to a local folder. Link it in Settings first.");
  return resolve(p.localPath, DOCS_DIR);
}

/** Resolves a path inside project-docs/, refusing anything that escapes it or isn't Markdown. */
function docFile(p: Project, path: string): { root: string; file: string; rel: string } {
  const root = docsRoot(p);
  const rel = path.trim().replace(/^\/+/, "").replace(/\\/g, "/");
  if (!rel || !rel.toLowerCase().endsWith(".md")) throw new ProManError("invalid", "The path must end in .md, e.g. notes/meeting.md.");
  const file = resolve(root, rel);
  if (!file.startsWith(root + sep)) throw new ProManError("invalid", `The path must stay inside ${DOCS_DIR}/.`);
  return { root, file, rel };
}

const ASSET_TYPES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};
const MAX_ASSET_BYTES = 5 * 1024 * 1024;

/**
 * Reads an image referenced by a doc (e.g. project-docs/diagrams/data-flow.svg) so the app can show it.
 * Only image types, only inside project-docs/ (symlinks resolved), at most 5 MB.
 */
export async function readDocAsset(id: string, path: string): Promise<{ data: Buffer; type: string }> {
  const p = await getProject(id);
  const root = docsRoot(p);
  const rel = path.trim().replace(/^\/+/, "").replace(/\\/g, "/");
  const type = ASSET_TYPES[rel.split(".").pop()?.toLowerCase() ?? ""];
  if (!rel || !type) throw new ProManError("invalid", "Only SVG, PNG, JPEG, GIF and WebP images can be shown.");
  let file: string;
  let realRoot: string;
  try {
    [file, realRoot] = await Promise.all([realpath(resolve(root, rel)), realpath(root)]);
  } catch {
    throw new ProManError("not_found", `${DOCS_DIR}/${rel} doesn't exist.`);
  }
  if (!file.startsWith(realRoot + sep)) throw new ProManError("invalid", `The path must stay inside ${DOCS_DIR}/.`);
  const info = await stat(file);
  if (!info.isFile()) throw new ProManError("not_found", `${DOCS_DIR}/${rel} isn't a file.`);
  if (info.size > MAX_ASSET_BYTES) throw new ProManError("invalid", `${DOCS_DIR}/${rel} is larger than 5 MB.`);
  return { data: await readFile(file), type };
}

async function writeNew(file: string, rel: string, content: string) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content, { flag: "wx" }).catch((e: NodeJS.ErrnoException) => {
    if (e.code === "EEXIST") throw new ProManError("conflict", `${DOCS_DIR}/${rel} already exists.`);
    throw e;
  });
}

const yaml = (v: string) => (/^[\w .,()/-]*$/.test(v) && !/^\s|\s$/.test(v) ? v : JSON.stringify(v));

/* ---------- project settings ---------- */

export async function renameProject(id: string, name: string): Promise<Project> {
  const n = name.trim();
  if (!n) throw new ProManError("invalid", "Name is required.");
  const db = await getDb();
  const [row] = await db.update(projects).set({ name: n, updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).returning();
  if (!row) throw new ProManError("not_found", `No project ${id}.`);
  return row;
}

export function manifestFor(p: Project) {
  return { projectId: p.id, prefix: p.prefix, linkedAt: p.linkedAt ?? new Date().toISOString(), server: "proman" };
}

/** Writes project-docs/.proman.json (creating project-docs/ if needed). */
export async function writeManifest(id: string): Promise<string> {
  const p = await getProject(id);
  const root = docsRoot(p);
  await mkdir(root, { recursive: true });
  const file = join(root, ".proman.json");
  await writeFile(file, `${JSON.stringify(manifestFor(p), null, 2)}\n`);
  return `${DOCS_DIR}/.proman.json`;
}

/**
 * The connect handshake without an agent: link the folder, write the manifest, and return the
 * checklist. A manifest that names a different project is reported, never overwritten.
 */
export async function connectFolder(id: string, localPath: string) {
  const p = await getProject(id);
  if (!isAbsolute(localPath.trim())) throw new ProManError("invalid", "Use the folder's absolute path, e.g. /Users/you/Developer/todo-app.");
  const root = resolve(/*turbopackIgnore: true*/ localPath.trim());
  const manifestPath = join(root, DOCS_DIR, ".proman.json");
  if (existsSync(manifestPath)) {
    try {
      const m = JSON.parse(await readFile(manifestPath, "utf8")) as { projectId?: string; prefix?: string };
      if (m.projectId && m.projectId !== p.id) {
        throw new ProManError(
          "conflict",
          `${DOCS_DIR}/.proman.json in that folder belongs to another project (${m.prefix ?? m.projectId}). Delete the file if you really want to link it here.`,
        );
      }
    } catch (e) {
      if (e instanceof ProManError) throw e; // unreadable manifest: it gets rewritten below
    }
  }
  await linkProject(p.id, localPath.trim());
  const manifestWritten = existsSync(join(root, DOCS_DIR));
  if (manifestWritten) await writeManifest(p.id);
  return { ...(await verifyLink(p.id)), manifestWritten };
}

/** Removes the link. Synced data is cleared (it can be rebuilt from the files); the files are untouched. */
export async function unlinkProject(id: string): Promise<Project> {
  const p = await getProject(id);
  const db = await getDb();
  await db.delete(reviews).where(eq(reviews.projectId, p.id));
  await db.delete(slices).where(eq(slices.projectId, p.id));
  await db.delete(features).where(eq(features.projectId, p.id));
  await db.delete(docs).where(eq(docs.projectId, p.id));
  const [row] = await db
    .update(projects)
    .set({ localPath: null, linkedAt: null, lastSyncedAt: null, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, p.id))
    .returning();
  return row!;
}

/* ---------- project-docs skeleton ---------- */

function skeleton(p: Project): Record<string, string> {
  const idea = p.idea?.trim();
  return {
    "README.md": `---\nname: ${yaml(p.name)}\nprefix: ${p.prefix}\n---\n\n# ${p.name}\n\n${
      idea || "One-sentence pitch."
    }\n\n## Why\nTwo or three sentences on the problem and who has it.\n\n## Goals\n- Measurable goal\n\n## Docs\n- [Vision & scope](overview/vision.md)\n- [Tech stack](architecture/stack.md)\n- [Features](features/README.md)\n- [Development plan](planning/development-plan.md)\n\n## Status\nJust started.\n`,
    "overview/vision.md": `# Vision & scope\n\n## Problem\n\n## Users\n\n## Goals (v1)\n\n## Non-goals (v1)\n\n## Success measures\n\n## Open questions\n`,
    "architecture/stack.md": `# Tech stack\n\n| Layer | Choice | Why |\n|---|---|---|\n|  |  |  |\n\n## Data model\n\n## Cross-cutting\nAuth, errors, logging, testing, deployment: one line each.\n`,
    "features/README.md": `# Features\n\n`,
    "planning/development-plan.md": `# Development plan\n\n## Milestones\n\n## Slices in build order\n\n| Slice | Feature | Status |\n|---|---|---|\n`,
    "slices/.gitkeep": "",
    "reviews/.gitkeep": "",
  };
}

/** Creates the standard project-docs/ files that are missing. Never overwrites. Then writes the manifest and syncs. */
export async function scaffoldDocs(id: string): Promise<{ created: string[]; sync: SyncResult }> {
  const p = await getProject(id);
  const root = docsRoot(p);
  const created: string[] = [];
  for (const [path, content] of Object.entries(skeleton(p))) {
    const file = join(root, path);
    if (existsSync(file)) continue;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    created.push(`${DOCS_DIR}/${path}`);
  }
  await writeManifest(p.id);
  return { created, sync: await syncDocs(p.id) };
}

/* ---------- features & slices ---------- */

export type NewFeature = { title: string; slug?: string; priority?: string; due?: string; summary?: string };

export async function createFeature(id: string, input: NewFeature): Promise<{ slug: string; path: string; sync: SyncResult }> {
  const p = await getProject(id);
  const title = input.title.trim();
  if (!title) throw new ProManError("invalid", "Title is required.");
  const slug = slugify(input.slug?.trim() || title);
  if (!slug) throw new ProManError("invalid", "Use letters or digits in the title or slug.");
  const priority = input.priority && (PRIORITIES as readonly string[]).includes(input.priority) ? (input.priority as Priority) : null;
  const due = input.due?.trim();
  if (due && !DATE_RE.test(due)) throw new ProManError("invalid", "Due date must look like 2027-01-31.");
  const summary = input.summary?.trim() || "What the feature does and why it matters, in a short paragraph.";

  const { root, file, rel } = docFile(p, `features/${slug}.md`);
  const fm = [`title: ${yaml(title)}`, priority && `priority: ${priority}`, due && `due: ${due}`].filter(Boolean).join("\n");
  await writeNew(
    file,
    rel,
    `---\n${fm}\n---\n\n# ${title}\n\n${summary}\n\n## User stories\n- As a <user> I can <action> so that <value>.\n\n## Rules & edge cases\n\n## Out of scope\n\n## Open questions\n`,
  );
  // Keep the features index in step, when there is one.
  const index = join(root, "features", "README.md");
  if (existsSync(index)) {
    const raw = await readFile(index, "utf8");
    if (!raw.includes(`(${slug}.md)`)) await writeFile(index, `${raw.replace(/\s*$/, "\n")}- [${title}](${slug}.md)\n`);
  }
  return { slug, path: `features/${slug}.md`, sync: await syncDocs(p.id) };
}

export type NewSlice = {
  title: string;
  feature?: string;
  status?: string;
  priority?: string;
  due?: string;
  goal?: string;
  scope?: string;
  instructions?: string;
  criteria?: string;
  constraints?: string;
};

const lines = (s?: string) =>
  (s ?? "")
    .split("\n")
    .map((l) => l.trim().replace(/^([-*]|\d+[.)])\s+(\[[ x]\]\s+)?/i, ""))
    .filter(Boolean);

export async function createSlice(id: string, input: NewSlice): Promise<{ key: string; path: string; sync: SyncResult }> {
  const p = await getProject(id);
  docsRoot(p);
  const title = input.title.trim();
  if (!title) throw new ProManError("invalid", "Title is required.");
  const status = input.status && (SLICE_STATUSES as readonly string[]).includes(input.status) ? (input.status as SliceStatus) : "todo";
  const priority = input.priority && (PRIORITIES as readonly string[]).includes(input.priority) ? input.priority : "medium";
  const due = input.due?.trim();
  if (due && !DATE_RE.test(due)) throw new ProManError("invalid", "Due date must look like 2027-01-31.");
  const feature = input.feature ? slugify(input.feature) : "";

  const key = await nextSliceId(p.id);
  const order = Number(key.split("-").pop());
  const { file, rel } = docFile(p, `slices/${key}-${slugify(title) || "slice"}.md`);
  const fm = [
    `id: ${key}`,
    `title: ${yaml(title)}`,
    feature && `feature: ${feature}`,
    `status: ${status}`,
    `priority: ${priority}`,
    `order: ${order}`,
    due && `due: ${due}`,
  ]
    .filter(Boolean)
    .join("\n");
  const scope = lines(input.scope);
  const steps = lines(input.instructions);
  const ac = lines(input.criteria);
  const cons = lines(input.constraints);
  const body = [
    `# ${title}`,
    `## Goal\n${input.goal?.trim() || "What the user can do when this slice is done."}`,
    `## Scope & boundaries\n${scope.length ? scope.map((s) => `- ${s}`).join("\n") : "- In:\n- Out:"}`,
    `## Instructions\n${steps.length ? steps.map((s, i) => `${i + 1}. ${s}`).join("\n") : "1. "}`,
    `## Acceptance criteria\n${ac.length ? ac.map((s) => `- [ ] ${s}`).join("\n") : "- [ ] "}`,
    cons.length ? `## Constraints\n${cons.map((s) => `- ${s}`).join("\n")}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");
  await writeNew(file, rel, `---\n${fm}\n---\n\n${body}\n`);
  return { key, path: rel, sync: await syncDocs(p.id) };
}

/* ---------- editing docs ---------- */

/**
 * Saves a doc. For an existing file, `expectHash` is the hash ProMan synced; if the file changed
 * on disk since then the save is refused, so an edit made outside the app is never overwritten.
 * Pass `create: true` for a new file (refused if it already exists).
 */
export async function saveDoc(
  id: string,
  path: string,
  content: string,
  opts: { expectHash?: string; create?: boolean } = {},
): Promise<{ path: string; sync: SyncResult }> {
  const p = await getProject(id);
  const { file, rel } = docFile(p, path);
  const text = content.replace(/\r\n/g, "\n");
  if (opts.create) {
    await writeNew(file, rel, text.endsWith("\n") ? text : `${text}\n`);
  } else {
    let current: string;
    try {
      current = await readFile(file, "utf8");
    } catch {
      throw new ProManError("not_found", `${DOCS_DIR}/${rel} no longer exists. Sync docs.`);
    }
    if (opts.expectHash && hashOf(current) !== opts.expectHash) {
      throw new ProManError("conflict", `${DOCS_DIR}/${rel} has changed. Sync docs and try again.`);
    }
    await writeFile(file, text);
  }
  return { path: rel, sync: await syncDocs(p.id) };
}
