"use server";

import {
  createProject,
  deleteProject,
  isProjectStatus,
  ProManError,
  setProjectStatus,
  setSetting,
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
