/**
 * Demo data for guide screenshots: a few repos with project-docs/ and a database that
 * links them. Dates are relative to today so deadlines always look realistic.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

type Feature = { id: string; title: string; status: string; priority: string; due?: number; body: string };
type Repo = {
  dir: string;
  name: string;
  prefix: string;
  status: string;
  dueDate?: number;
  files: Record<string, string>;
  features: Feature[];
};

const feature = (f: Feature) =>
  `---\nid: ${f.id}\ntitle: ${f.title}\nstatus: ${f.status}\npriority: ${f.priority}\n${f.due !== undefined ? `due: ${day(f.due)}\n` : ""}---\n\n# ${f.title}\n\n${f.body}\n`;

const featureIndex = (fs: Feature[]) =>
  `# Features\n\n| ID | Feature | Status | Priority |\n|---|---|---|---|\n${fs
    .map((f) => `| ${f.id} | [${f.title}](${f.id}-${slug(f.title)}.md) | ${f.status} | ${f.priority} |`)
    .join("\n")}\n`;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const REPOS: Repo[] = [
  {
    dir: "todo-app",
    name: "Todo App",
    prefix: "TODO",
    status: "in_development",
    files: {
      "README.md": `# Todo App

A fast, keyboard-first todo app that works offline and syncs when you're back online.

## Why

Most todo apps are slow to open and slower to capture a thought. This one opens instantly, takes a task in under two seconds, and never loses data when the network drops.

## Goals

- Capture a task in **under 2 seconds** from any screen
- Work fully **offline**; sync in the background
- Share a list with one other person

## Docs

- [Vision & scope](overview/vision.md)
- [Tech stack](architecture/stack.md)
- [ADR-0001: Use SQLite on the client](architecture/adr-0001-sqlite.md)
- [Feature list](features/README.md)

## Status

Auth is shipped. Lists are in progress; reminders are in review.
`,
      "overview/vision.md": `# Vision & scope\n\n## In scope\n\n- Personal task lists, due dates, reminders\n- Sharing a list with one other person\n\n## Out of scope (v1)\n\n- Teams and permissions\n- Calendar integration\n`,
      "architecture/stack.md": `# Tech stack\n\n| Layer | Choice | Why |\n|---|---|---|\n| UI | React + Vite | Fast dev loop |\n| Local data | SQLite (WASM) | Offline-first |\n| Sync | CRDT over WebSocket | Conflict-free merges |\n| Auth | Email magic link | No passwords to store |\n\n\`\`\`ts\nexport type Task = { id: string; title: string; due?: string; done: boolean };\n\`\`\`\n`,
      "architecture/adr-0001-sqlite.md": `# ADR-0001: Use SQLite on the client\n\n**Status:** accepted\n\n## Context\n\nThe app must work offline and open instantly.\n\n## Decision\n\nStore all data in SQLite compiled to WASM, persisted in OPFS.\n\n## Consequences\n\n- Queries stay fast with thousands of tasks\n- We need a sync layer (see stack)\n`,
    },
    features: [
      { id: "TODO-1", title: "Magic-link sign in", status: "done", priority: "high", body: "Users sign in with a one-time email link. No passwords." },
      { id: "TODO-2", title: "Task lists", status: "in_progress", priority: "high", due: 2, body: "Create, rename, reorder and delete lists.\n\n## Acceptance criteria\n\n- [x] Create a list\n- [x] Rename a list\n- [ ] Drag to reorder\n- [ ] Delete with undo" },
      { id: "TODO-3", title: "Due-date reminders", status: "in_review", priority: "medium", due: 5, body: "Notify the user 15 minutes before a task is due." },
      { id: "TODO-4", title: "Share a list", status: "planned", priority: "medium", due: 21, body: "Invite one person to a list by email." },
      { id: "TODO-5", title: "Offline sync", status: "backlog", priority: "urgent", body: "Queue changes offline and merge them on reconnect." },
    ],
  },
  {
    dir: "budget-tracker",
    name: "Budget Tracker",
    prefix: "BUD",
    status: "planning",
    dueDate: 30,
    files: { "README.md": "# Budget Tracker\n\nTrack monthly spending by category and see where the money goes.\n" },
    features: [
      { id: "BUD-1", title: "Import bank CSV", status: "planned", priority: "high", due: 10, body: "Import transactions from a CSV export." },
      { id: "BUD-2", title: "Category rules", status: "backlog", priority: "medium", body: "Auto-categorize transactions by payee." },
    ],
  },
  {
    dir: "cli-timer",
    name: "CLI Timer",
    prefix: "TIME",
    status: "ready",
    files: { "README.md": "# CLI Timer\n\nA tiny Pomodoro timer for the terminal.\n" },
    features: [{ id: "TIME-1", title: "Countdown with notifications", status: "in_progress", priority: "high", due: 1, body: "Start a 25-minute timer and notify when done." }],
  },
  {
    dir: "portfolio-site",
    name: "Portfolio Site",
    prefix: "PORT",
    status: "done",
    files: { "README.md": "# Portfolio Site\n\nPersonal site with projects and writing.\n" },
    features: [],
  },
];

export const IDEAS = [
  {
    name: "Recipe Box",
    prefix: "RB",
    idea: "A place to keep **family recipes** with photos.\n\n- Import from a photo of a handwritten card\n- Scale servings\n- Shopping list from a week of meals",
  },
  { name: "Habit Coach", prefix: "HAB", idea: "" },
];

export function writeRepos(root: string) {
  for (const r of REPOS) {
    const docs = join(root, r.dir, "project-docs");
    const files: Record<string, string> = { ...r.files };
    if (r.features.length) {
      files["features/README.md"] = featureIndex(r.features);
      for (const f of r.features) files[`features/${f.id}-${slug(f.title)}.md`] = feature(f);
    }
    for (const [path, content] of Object.entries(files)) {
      const full = join(docs, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
  }
}

export async function seedDb(root: string) {
  const core = await import("@proman/core");
  for (const r of [...REPOS].reverse()) {
    const p = await core.createProject({ name: r.name, prefix: r.prefix });
    await core.linkProject(p.id, join(root, r.dir));
    writeFileSync(
      join(root, r.dir, "project-docs", ".proman.json"),
      JSON.stringify({ projectId: p.id, prefix: p.prefix, linkedAt: new Date().toISOString(), server: "proman" }, null, 2),
    );
    await core.syncDocs(p.id);
    if (r.dueDate !== undefined) await core.updateProject(p.id, { dueDate: day(r.dueDate) });
    if (r.status !== "idea") await core.setProjectStatus(p.id, r.status as never);
  }
  for (const i of IDEAS) await core.createProject(i);
  const todo = await core.getProject("TODO");
  await core.setProjectStatus(todo.id, "in_development"); // most recently updated
  return { todoId: todo.id, recipeId: (await core.getProject("RB")).id };
}
