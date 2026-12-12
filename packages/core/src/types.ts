/** Shapes returned by the ProMan API (backend/proman). Keys match the API's JSON exactly. */
import type { FeatureState, Priority, ProjectStatus, ReviewVerdict, SliceStatus, CommentSeverity } from "./constants.ts";

export type Project = {
  id: string;
  name: string;
  prefix: string;
  status: ProjectStatus;
  previousStatus: ProjectStatus | null;
  idea: string | null;
  dueDate: string | null;
  localPath: string | null;
  linkedAt: string | null;
  lastSyncedAt: string | null;
  /** Last slice number handed out (TODO-12 → 12). */
  sliceSeq: number;
  createdAt: string;
  updatedAt: string;
};

export type Doc = { id: number; projectId: string; path: string; title: string; content: string; hash: string; updatedAt: string };
export type DocListItem = Pick<Doc, "path" | "title" | "updatedAt">;

export type Feature = {
  id: number;
  projectId: string;
  slug: string;
  title: string;
  priority: Priority | null;
  due: string | null;
  docPath: string;
  updatedAt: string;
};

export type Slice = {
  id: number;
  projectId: string;
  key: string;
  seq: number;
  title: string;
  featureSlug: string | null;
  status: SliceStatus;
  priority: Priority;
  sortOrder: number | null;
  due: string | null;
  acTotal: number;
  acDone: number;
  docPath: string;
  updatedAt: string;
};

export type Review = {
  id: number;
  projectId: string;
  sliceKey: string;
  round: number;
  verdict: ReviewVerdict;
  commit: string | null;
  date: string | null;
  total: number;
  open: number;
  mustOpen: number;
  shouldOpen: number;
  nitOpen: number;
  docPath: string;
  updatedAt: string;
};

/** Latest review round of a slice; `blocking` = open must + should comments. */
export type SliceReviewBrief = { round: number; verdict: ReviewVerdict; blocking: number; mustOpen: number };
export type SliceRow = Slice & { projectName: string; projectPrefix: string; featureTitle: string | null; review: SliceReviewBrief | null };

export type FeatureRow = Feature & { projectName: string; projectPrefix: string; state: FeatureState; sliceCount: number; doneCount: number };

/** One checklist item in a review file. `line` is the 0-based line in the raw file. */
export type ReviewComment = { index: number; line: number; done: boolean; severity: CommentSeverity; location: string | null; text: string };
export type ReviewRow = Review & { projectName: string; projectPrefix: string; sliceTitle: string | null; resolved: boolean };
export type ReviewDetail = ReviewRow & { summary: string | null; comments: ReviewComment[]; content: string };

export type SliceDetail = {
  project: Project;
  slice: Slice;
  content: string;
  feature: Feature | null;
  featureContent: string | null;
  siblings: SliceRow[];
  reviews: ReviewDetail[];
};

export type CheckItem = { ok: boolean; level: "ok" | "warn" | "error"; label: string };
export type LinkCheck = { project: Project; ready: boolean; checks: CheckItem[] };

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

export type Deadline = { kind: "project" | "feature" | "slice"; key: string; title: string; due: string; projectId: string; href: string };

export type DashboardStats = { total: number; ongoing: number; done: number; ideas: number; byStatus: Record<string, number> };

export type Health = { ok: boolean; version: string; database: string; tools: string[] };

export type NewFeature = { title: string; slug?: string; priority?: string; due?: string; summary?: string };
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
