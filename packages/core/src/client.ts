/**
 * Typed client for the ProMan API (backend/proman, FastAPI). Server-side only: the Next.js server
 * components and server actions call it; the browser never talks to the API directly.
 *
 * The API address is $PROMAN_API_URL (default http://127.0.0.1:4318). Errors from the API come back
 * as ProManError with the API's code and message, so callers can show them as before.
 */
import { PROJECT_STATUSES, SLICE_STATUSES, type ProjectStatus, type SliceStatus } from "./constants.ts";
import type { NextStep } from "./prompts.ts";
import type {
  DashboardStats,
  Deadline,
  Doc,
  DocListItem,
  FeatureRow,
  Health,
  LinkCheck,
  NewFeature,
  NewSlice,
  Project,
  ReviewDetail,
  ReviewRow,
  Slice,
  SliceDetail,
  SliceRow,
  SyncResult,
} from "./types.ts";

export class ProManError extends Error {
  constructor(
    public code: "not_found" | "invalid" | "conflict" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}

export const apiUrl = () => (process.env.PROMAN_API_URL ?? "http://127.0.0.1:4318").replace(/\/+$/, "");

type Query = Record<string, string | number | boolean | null | undefined>;

function url(path: string, query?: Query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const s = qs.toString();
  return `${apiUrl()}${path}${s ? `?${s}` : ""}`;
}

const enc = encodeURIComponent;

async function request(method: string, path: string, opts: { query?: Query; body?: unknown } = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url(path, opts.query), {
      method,
      cache: "no-store",
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ProManError("unavailable", `Can't reach the ProMan API at ${apiUrl()}. Is it running? Start it with \`docker compose up\` or \`pnpm api\`.`);
  }
  if (res.ok) return res;
  let code: ProManError["code"] = "invalid";
  let message = `ProMan API error ${res.status}`;
  try {
    const body = (await res.json()) as { code?: string; message?: string; detail?: unknown };
    if (body.code === "not_found" || body.code === "invalid" || body.code === "conflict") code = body.code;
    if (body.message) message = body.message;
    else if (body.detail) message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
  } catch {
    /* not JSON */
  }
  if (res.status === 404 && code === "invalid") code = "not_found";
  throw new ProManError(code, message);
}

async function json<T>(method: string, path: string, opts?: { query?: Query; body?: unknown }): Promise<T> {
  const res = await request(method, path, opts);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const get = <T>(path: string, query?: Query) => json<T>("GET", path, { query });

/* ---------- status helpers (client-safe) ---------- */

export const isProjectStatus = (s: string): s is ProjectStatus => (PROJECT_STATUSES as readonly string[]).includes(s);
export const isSliceStatus = (s: string): s is SliceStatus => (SLICE_STATUSES as readonly string[]).includes(s);

/* ---------- health ---------- */

export const health = () => get<Health>("/api/health");

/* ---------- projects ---------- */

export const listProjects = (opts: { status?: ProjectStatus } = {}) => get<Project[]>("/api/projects", { status: opts.status });
export const projectsByName = () => get<Project[]>("/api/projects", { order: "name" });
export const getProject = (idOrPrefix: string) => get<Project>(`/api/projects/${enc(idOrPrefix.trim())}`);
export const createProject = (input: { name: string; prefix: string; idea?: string | null }) => json<Project>("POST", "/api/projects", { body: input });
export const updateProject = (id: string, patch: Partial<Pick<Project, "name" | "idea" | "dueDate">>) =>
  json<Project>("PATCH", `/api/projects/${enc(id)}`, { body: patch });
export const renameProject = (id: string, name: string) => updateProject(id, { name });
export const setProjectStatus = (id: string, status: ProjectStatus) => json<Project>("PUT", `/api/projects/${enc(id)}/status`, { body: { status } });
export const deleteProject = (id: string) => json<void>("DELETE", `/api/projects/${enc(id)}`);

export const linkProject = (id: string, localPath: string) => json<Project>("POST", `/api/projects/${enc(id)}/link`, { body: { localPath } });
export const verifyLink = (id: string) => get<LinkCheck>(`/api/projects/${enc(id)}/verify`);
export const connectFolder = (id: string, localPath: string) =>
  json<LinkCheck & { manifestWritten: boolean }>("POST", `/api/projects/${enc(id)}/connect`, { body: { localPath } });
export const unlinkProject = (id: string) => json<Project>("POST", `/api/projects/${enc(id)}/unlink`);
export const writeManifest = async (id: string) => (await json<{ path: string }>("POST", `/api/projects/${enc(id)}/manifest`)).path;
export const scaffoldDocs = (id: string) => json<{ created: string[]; sync: SyncResult }>("POST", `/api/projects/${enc(id)}/scaffold`);
export const syncDocs = (id: string) => json<SyncResult>("POST", `/api/projects/${enc(id)}/sync`);
export const projectNextSteps = (project: string, limit = 3) => get<NextStep[]>(`/api/projects/${enc(project)}/next-steps`, { limit });
export const nextSliceId = async (project: string) => (await json<{ id: string }>("POST", `/api/projects/${enc(project)}/next-slice-id`)).id;

/* ---------- docs ---------- */

export const listDocs = (projectId: string) => get<DocListItem[]>(`/api/projects/${enc(projectId)}/docs`);
export const getDoc = (projectId: string, path: string) => get<Doc | null>(`/api/projects/${enc(projectId)}/doc`, { path });
export const saveDoc = (id: string, path: string, content: string, opts: { expectHash?: string; create?: boolean } = {}) =>
  json<{ path: string; sync: SyncResult }>("PUT", `/api/projects/${enc(id)}/doc`, { body: { path, content, ...opts } });

/** An image from project-docs/ (SVG, PNG, JPEG, GIF, WebP), with the API's safety headers. */
export async function readDocAsset(id: string, path: string): Promise<{ data: ArrayBuffer; type: string; headers: Headers }> {
  const res = await request("GET", `/api/projects/${enc(id)}/asset`, { query: { path } });
  return { data: await res.arrayBuffer(), type: res.headers.get("content-type") ?? "application/octet-stream", headers: res.headers };
}

/* ---------- features, slices, reviews ---------- */

export const createFeature = (id: string, input: NewFeature) =>
  json<{ slug: string; path: string; sync: SyncResult }>("POST", `/api/projects/${enc(id)}/features`, { body: input });
export const createSlice = (id: string, input: NewSlice) =>
  json<{ key: string; path: string; sync: SyncResult }>("POST", `/api/projects/${enc(id)}/slices`, { body: input });

export const listSlices = (opts: { projectId?: string; status?: SliceStatus; feature?: string; dueBefore?: string } = {}) => get<SliceRow[]>("/api/slices", opts);
export const listFeatures = (opts: { projectId?: string } = {}) => get<FeatureRow[]>("/api/features", opts);
export const getSlice = (project: string, key: string) => get<SliceDetail>(`/api/projects/${enc(project)}/slices/${enc(key.trim())}`);
export const setSliceStatus = (project: string, key: string, status: SliceStatus) =>
  json<Slice>("PUT", `/api/projects/${enc(project)}/slices/${enc(key)}/status`, { body: { status } });

export const listReviews = (opts: { projectId?: string; sliceKey?: string; openOnly?: boolean; limit?: number } = {}) => get<ReviewRow[]>("/api/reviews", opts);
export const setReviewComment = (project: string, sliceKey: string, round: number, index: number, done: boolean, expectText?: string) =>
  json<ReviewDetail>("PUT", `/api/projects/${enc(project)}/slices/${enc(sliceKey)}/reviews/${round}/comments/${index}`, { body: { done, expectText } });

/* ---------- dashboard & settings ---------- */

export const dashboardStats = () => get<DashboardStats>("/api/dashboard/stats");
export const inProgressSlices = (limit = 12) => get<SliceRow[]>("/api/dashboard/in-progress", { limit });
export const recentReviews = (limit = 8) => get<ReviewRow[]>("/api/dashboard/reviews", { limit });
export const upcomingDeadlines = (limit = 10) => get<Deadline[]>("/api/deadlines", { limit });

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const v = await get<T | null>(`/api/settings/${enc(key)}`);
  return v ?? fallback;
}
export const setSetting = (key: string, value: unknown) => json<void>("PUT", `/api/settings/${enc(key)}`, { body: value });
