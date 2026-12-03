import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import type { Priority, ProjectStatus, ReviewVerdict, SliceStatus } from "./constants.ts";

export * from "./constants.ts";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  prefix: text("prefix").notNull().unique(),
  status: text("status").$type<ProjectStatus>().notNull().default("idea"),
  previousStatus: text("previous_status").$type<ProjectStatus>(),
  idea: text("idea"),
  dueDate: text("due_date"),
  localPath: text("local_path"),
  linkedAt: text("linked_at"),
  lastSyncedAt: text("last_synced_at"),
  /** Last slice number handed out (TODO-12 → 12). Column name kept from v1. */
  sliceSeq: integer("feature_seq").notNull().default(0),
  createdAt: text("created_at").notNull().default(now),
  updatedAt: text("updated_at").notNull().default(now),
});

export const docs = sqliteTable(
  "docs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    hash: text("hash").notNull(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("docs_project_path").on(t.projectId, t.path)],
);

/** Feature docs: project-docs/features/<slug>.md. State is derived from slices. Rebuilt on sync. */
export const features = sqliteTable(
  "features",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    priority: text("priority").$type<Priority>(),
    due: text("due"),
    docPath: text("doc_path").notNull(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("features_project_slug").on(t.projectId, t.slug)],
);

/** Slices: project-docs/slices/<ID>-<slug>.md. Rebuilt on sync; status writes go to the file first. */
export const slices = sqliteTable(
  "slices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    seq: integer("seq").notNull(),
    title: text("title").notNull(),
    featureSlug: text("feature_slug"),
    status: text("status").$type<SliceStatus>().notNull().default("backlog"),
    priority: text("priority").$type<Priority>().notNull().default("medium"),
    sortOrder: integer("sort_order"),
    due: text("due"),
    acTotal: integer("ac_total").notNull().default(0),
    acDone: integer("ac_done").notNull().default(0),
    docPath: text("doc_path").notNull(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("slices_project_key").on(t.projectId, t.key)],
);

/** Review rounds: project-docs/reviews/<slice>-review-<n>.md. Rebuilt on sync; comment toggles go to the file first. */
export const reviews = sqliteTable(
  "reviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sliceKey: text("slice_key").notNull(),
    round: integer("round").notNull(),
    verdict: text("verdict").$type<ReviewVerdict>().notNull().default("commented"),
    commit: text("commit_ref"),
    date: text("date"),
    total: integer("total").notNull().default(0),
    open: integer("open").notNull().default(0),
    mustOpen: integer("must_open").notNull().default(0),
    shouldOpen: integer("should_open").notNull().default(0),
    nitOpen: integer("nit_open").notNull().default(0),
    docPath: text("doc_path").notNull(),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("reviews_project_slice_round").on(t.projectId, t.sliceKey, t.round)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Project = typeof projects.$inferSelect;
export type Doc = typeof docs.$inferSelect;
export type Feature = typeof features.$inferSelect;
export type Slice = typeof slices.$inferSelect;
export type Review = typeof reviews.$inferSelect;

/**
 * Schema version (PRAGMA user_version). Derived tables (docs, features, slices) can be dropped
 * freely: the next sync rebuilds them from the repo.
 */
export const SCHEMA_VERSION = 3;
export const MIGRATIONS: Record<number, string[]> = {
  // v2: features lose id/status (slices carry them now).
  2: ["DROP TABLE IF EXISTS features", "UPDATE projects SET last_synced_at = NULL"],
  // v3: reviews table (created by BOOTSTRAP_SQL); re-sync to fill it.
  3: ["UPDATE projects SET last_synced_at = NULL"],
};

/** Bootstrap DDL, kept in sync with the tables above (M0; switch to drizzle-kit migrations when the schema settles). */
export const BOOTSTRAP_SQL = [
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'idea',
    previous_status TEXT,
    idea TEXT,
    due_date TEXT,
    local_path TEXT,
    linked_at TEXT,
    last_synced_at TEXT,
    feature_seq INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE TABLE IF NOT EXISTS docs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    hash TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS docs_project_path ON docs(project_id, path)`,
  `CREATE TABLE IF NOT EXISTS features (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    priority TEXT,
    due TEXT,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS features_project_slug ON features(project_id, slug)`,
  `CREATE TABLE IF NOT EXISTS slices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    seq INTEGER NOT NULL,
    title TEXT NOT NULL,
    feature_slug TEXT,
    status TEXT NOT NULL DEFAULT 'backlog',
    priority TEXT NOT NULL DEFAULT 'medium',
    sort_order INTEGER,
    due TEXT,
    ac_total INTEGER NOT NULL DEFAULT 0,
    ac_done INTEGER NOT NULL DEFAULT 0,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS slices_project_key ON slices(project_id, key)`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    slice_key TEXT NOT NULL,
    round INTEGER NOT NULL,
    verdict TEXT NOT NULL DEFAULT 'commented',
    commit_ref TEXT,
    date TEXT,
    total INTEGER NOT NULL DEFAULT 0,
    open INTEGER NOT NULL DEFAULT 0,
    must_open INTEGER NOT NULL DEFAULT 0,
    should_open INTEGER NOT NULL DEFAULT 0,
    nit_open INTEGER NOT NULL DEFAULT 0,
    doc_path TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS reviews_project_slice_round ON reviews(project_id, slice_key, round)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];
