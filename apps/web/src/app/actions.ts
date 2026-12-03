"use server";

import {
  listProjects,
  listSlices,
  connectFolder,
  createFeature,
  createProject,
  createSlice,
  getProject,
  renameProject,
  saveDoc,
  scaffoldDocs,
  unlinkProject,
  writeManifest,
  deleteProject,
  isProjectStatus,
  ProManError,
  isSliceStatus,
  setProjectStatus,
  setSetting,
  setSliceStatus,
  setReviewComment,
  syncDocs,
  updateProject,
  type SyncResult,
} from "@proman/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { LayoutItem } from "@/widgets/registry";

export type FormState = { error?: string } | undefined;

export async function createProjectAction(_: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    const p = await createProject({
      name: String(form.get("name") ?? ""),
      prefix: String(form.get("prefix") ?? ""),
      idea: String(form.get("idea") ?? ""),
    });
    id = p.id;
  } catch (e) {
    if (e instanceof ProManError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/projects/${id}`);
}

export async function setStatusAction(id: string, status: string) {
  if (!isProjectStatus(status)) return;
  await setProjectStatus(id, status);
  revalidatePath("/", "layout");
}

export async function saveIdeaAction(id: string, form: FormData) {
  await updateProject(id, { idea: String(form.get("idea") ?? "") || null });
  revalidatePath(`/projects/${id}`);
}

export async function setDueAction(id: string, form: FormData) {
  const due = String(form.get("due") ?? "");
  await updateProject(id, { dueDate: due || null });
  revalidatePath("/", "layout");
}

export async function syncDocsAction(id: string): Promise<{ ok: true; result: SyncResult } | { ok: false; error: string }> {
  try {
    const result = await syncDocs(id);
    revalidatePath("/", "layout");
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function deleteProjectAction(id: string) {
  await deleteProject(id);
  revalidatePath("/", "layout");
  redirect("/projects");
}

export async function saveLayoutAction(layout: LayoutItem[]) {
  await setSetting("dashboard.layout", layout);
  revalidatePath("/");
}

export async function setSliceStatusAction(projectId: string, key: string, status: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSliceStatus(status)) return { ok: false, error: `Unknown status ${status}` };
  try {
    await setSliceStatus(projectId, key, status);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function setReviewCommentAction(
  projectId: string,
  sliceKey: string,
  round: number,
  index: number,
  done: boolean,
  expectText: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await setReviewComment(projectId, sliceKey, round, index, done, expectText);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/* ---------- manual mode (no agent needed) ---------- */

export type ActionState = { error?: string; message?: string } | undefined;

async function attempt(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const message = await fn();
    revalidatePath("/", "layout");
    return { message: message || undefined };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

const str = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function saveProjectAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await renameProject(id, str(form, "name"));
    await updateProject(id, { idea: str(form, "idea").trim() || null, dueDate: str(form, "due") || null });
    return "Saved.";
  });
}

export async function connectFolderAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await connectFolder(id, str(form, "path"));
    if (!r.manifestWritten) return "Linked. The folder has no project-docs/ yet: create it below.";
    return r.ready ? "Linked, and project-docs/.proman.json written. Sync docs to read the files." : "Linked, with problems: see the checklist.";
  });
}

export async function unlinkProjectAction(id: string): Promise<ActionState> {
  return attempt(async () => {
    await unlinkProject(id);
    return "Unlinked. Your files were not touched.";
  });
}

export async function scaffoldDocsAction(id: string): Promise<ActionState> {
  return attempt(async () => {
    const { created, sync } = await scaffoldDocs(id);
    return created.length
      ? `Created ${created.length} file${created.length > 1 ? "s" : ""} and synced ${sync.docs} docs.`
      : `Nothing to create: every standard file exists. Synced ${sync.docs} docs.`;
  });
}

export async function writeManifestAction(id: string): Promise<ActionState> {
  return attempt(async () => `Wrote ${await writeManifest(id)}.`);
}

export async function deleteProjectConfirmedAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const p = await getProject(id);
  if (str(form, "confirm").trim().toUpperCase() !== p.prefix) return { error: `Type ${p.prefix} to confirm.` };
  await deleteProject(p.id);
  revalidatePath("/", "layout");
  redirect("/projects");
}

export async function createFeatureAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  let slug = "";
  const r = await attempt(async () => {
    slug = (
      await createFeature(id, {
        title: str(form, "title"),
        slug: str(form, "slug"),
        priority: str(form, "priority"),
        due: str(form, "due"),
        summary: str(form, "summary"),
      })
    ).slug;
  });
  if (r?.error) return r;
  redirect(`/projects/${id}/features#${slug}`);
}

export async function createSliceAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  let key = "";
  const r = await attempt(async () => {
    key = (
      await createSlice(id, {
        title: str(form, "title"),
        feature: str(form, "feature"),
        status: str(form, "status"),
        priority: str(form, "priority"),
        due: str(form, "due"),
        goal: str(form, "goal"),
        scope: str(form, "scope"),
        instructions: str(form, "instructions"),
        criteria: str(form, "criteria"),
        constraints: str(form, "constraints"),
      })
    ).key;
  });
  if (r?.error) return r;
  redirect(`/projects/${id}/slices/${key}`);
}

export async function saveDocAction(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  let path = "";
  const create = str(form, "create") === "1";
  const r = await attempt(async () => {
    const force = str(form, "force") === "1";
    path = (await saveDoc(id, str(form, "path"), str(form, "content"), { expectHash: force ? undefined : str(form, "hash") || undefined, create })).path;
  });
  if (r?.error) return r;
  redirect(`/projects/${id}/docs?path=${encodeURIComponent(path)}`);
}

/* ---------- command palette ---------- */

export type PaletteData = {
  projects: { id: string; name: string; prefix: string; status: string }[];
  slices: { key: string; title: string; projectId: string; projectName: string; status: string }[];
};

export async function paletteDataAction(): Promise<PaletteData> {
  const [projects, slices] = await Promise.all([listProjects(), listSlices()]);
  return {
    projects: projects.map(({ id, name, prefix, status }) => ({ id, name, prefix, status })),
    slices: slices
      .filter((s) => s.status !== "dropped")
      .map((s) => ({ key: s.key, title: s.title, projectId: s.projectId, projectName: s.projectName, status: s.status })),
  };
}
