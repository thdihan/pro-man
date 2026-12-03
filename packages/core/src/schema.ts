import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import type { FeatureStatus, Priority, ProjectStatus } from "./constants.ts";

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
  featureSeq: integer("feature_seq").notNull().default(0),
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

export const features = sqliteTable(
  "features",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    status: text("status").$type<FeatureStatus>().notNull().default("backlog"),
    priority: text("priority").$type<Priority>().notNull().default("medium"),
    due: text("due"),
    docPath: text("doc_path"),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [uniqueIndex("features_project_key").on(t.projectId, t.key)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Project = typeof projects.$inferSelect;
export type Doc = typeof docs.$inferSelect;
export type Feature = typeof features.$inferSelect;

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
    key TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'backlog',
    priority TEXT NOT NULL DEFAULT 'medium',
    due TEXT,
    doc_path TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS features_project_key ON features(project_id, key)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];
