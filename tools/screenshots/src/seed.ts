/**
 * Demo data for guide screenshots: a few repos with project-docs/ and a database that
 * links them. Dates are relative to today so deadlines always look realistic.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

type Feature = { slug: string; title: string; priority?: string; due?: number; body: string };
type Slice = {
  n: number;
  title: string;
  feature: string;
  status: string;
  priority: string;
  due?: number;
  goal: string;
  steps: string[];
  ac: [string, boolean][];
};
type Review = {
  slice: number;
  round: number;
  verdict: "changes_requested" | "approved" | "commented";
  commit: string;
  date: number;
  summary: string;
  comments: ["must" | "should" | "nit", string | null, string, boolean][];
};
export type Repo = {
  dir: string;
  name: string;
  prefix: string;
  status: string;
  dueDate?: number;
  files: Record<string, string>;
  features: Feature[];
  slices: Slice[];
  reviews?: Review[];
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const featureDoc = (f: Feature) =>
  `---\ntitle: ${f.title}\n${f.priority ? `priority: ${f.priority}\n` : ""}${f.due !== undefined ? `due: ${day(f.due)}\n` : ""}---\n\n# ${f.title}\n\n${f.body}\n`;

const sliceDoc = (prefix: string, s: Slice) =>
  `---\nid: ${prefix}-${s.n}\ntitle: ${s.title}\nfeature: ${s.feature}\nstatus: ${s.status}\npriority: ${s.priority}\norder: ${s.n}\n${
    s.due !== undefined ? `due: ${day(s.due)}\n` : ""
  }---\n\n# ${s.title}\n\n## Goal\n\n${s.goal}\n\n## Instructions\n\n${s.steps.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\n## Acceptance criteria\n\n${s.ac
    .map(([t, done]) => `- [${done ? "x" : " "}] ${t}`)
    .join("\n")}\n`;

const sliceFile = (prefix: string, s: Slice) => `slices/${prefix}-${s.n}-${slug(s.title)}.md`;

const reviewDoc = (prefix: string, r: Review) =>
  `---\nslice: ${prefix}-${r.slice}\nround: ${r.round}\nverdict: ${r.verdict}\ncommit: ${r.commit}\ndate: ${day(r.date)}\n---\n\n# ${prefix}-${r.slice} review, round ${r.round}\n\n## Summary\n\n${r.summary}\n\n## Comments\n\n${
    r.comments.length
      ? r.comments.map(([sev, loc, text, done]) => `- [${done ? "x" : " "}] **${sev}**${loc ? ` \`${loc}\`` : ""}: ${text}`).join("\n")
      : "None."
  }\n`;

const plan = (r: Repo) =>
  `# Development plan\n\nSlices in build order. Each slice links to its feature doc.\n\n| Slice | Feature | Status |\n|---|---|---|\n${r.slices
    .map((s) => `| [${r.prefix}-${s.n} ${s.title}](../${sliceFile(r.prefix, s)}) | [${s.feature}](../features/${s.feature}.md) | ${s.status} |`)
    .join("\n")}\n`;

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
- [Feature list](features/README.md)\n- [Development plan](planning/development-plan.md)

## Status

Sign-in is shipped. Task lists are in progress; reminders are in review.
`,
      "overview/vision.md": `# Vision & scope\n\n## In scope\n\n- Personal task lists, due dates, reminders\n- Sharing a list with one other person\n\n## Out of scope (v1)\n\n- Teams and permissions\n- Calendar integration\n`,
      "architecture/stack.md": `# Tech stack\n\n| Layer | Choice | Why |\n|---|---|---|\n| UI | React + Vite | Fast dev loop |\n| Local data | SQLite (WASM) | Offline-first |\n| Sync | CRDT over WebSocket | Conflict-free merges |\n| Auth | Email magic link | No passwords to store |\n\n\`\`\`ts\nexport type Task = { id: string; title: string; due?: string; done: boolean };\n\`\`\`\n`,
      "architecture/adr-0001-sqlite.md": `# ADR-0001: Use SQLite on the client\n\n**Status:** accepted\n\n## Context\n\nThe app must work offline and open instantly.\n\n## Decision\n\nStore all data in SQLite compiled to WASM, persisted in OPFS.\n\n## Consequences\n\n- Queries stay fast with thousands of tasks\n- We need a sync layer (see stack)\n`,
    },
    features: [
      { slug: "sign-in", title: "Magic-link sign in", priority: "high", body: "Users sign in with a one-time link sent by email. No passwords to store or reset." },
      { slug: "task-lists", title: "Task lists", priority: "high", due: 6, body: "Users group tasks into lists they can create, rename, reorder and delete.\n\n## User stories\n\n- As a user I can create a list so I can group related tasks.\n- As a user I can reorder lists so the important ones are on top." },
      { slug: "reminders", title: "Due-date reminders", priority: "medium", body: "Notify the user before a task is due." },
      { slug: "sharing", title: "Share a list", priority: "medium", due: 21, body: "Invite one other person to a list by email." },
      { slug: "offline-sync", title: "Offline sync", priority: "urgent", body: "Queue changes while offline and merge them on reconnect." },
    ],
    slices: [
      { n: 1, title: "Email magic-link flow", feature: "sign-in", status: "done", priority: "high", goal: "A user can sign in with a link sent to their email.", steps: ["Add the /auth/request endpoint", "Send the email with a signed token", "Verify the token on /auth/callback"], ac: [["Link signs the user in", true], ["Expired links show a clear error", true]] },
      { n: 2, title: "Create and rename lists", feature: "task-lists", status: "done", priority: "high", goal: "Users can create a list and rename it inline.", steps: ["Add the lists table", "Build the New list button", "Inline rename on double click"], ac: [["Create a list", true], ["Rename a list", true]] },
      { n: 3, title: "Drag to reorder lists", feature: "task-lists", status: "in_progress", priority: "high", due: 2, goal: "Users can drag lists into a new order that persists.", steps: ["Add a position column to lists", "Use pointer events for dragging with a keyboard fallback", "Save the new order in one request"], ac: [["Lists can be dragged to a new position", true], ["Order persists after reload", true], ["Keyboard users can move a list with arrow keys", false]] },
      { n: 4, title: "Delete a list with undo", feature: "task-lists", status: "todo", priority: "medium", due: 6, goal: "Deleting a list can be undone for 10 seconds.", steps: ["Soft-delete the list", "Show an Undo toast", "Purge after 10 seconds"], ac: [["Delete shows an Undo toast", false], ["Undo restores the list and its tasks", false]] },
      { n: 5, title: "Schedule reminder notifications", feature: "reminders", status: "in_review", priority: "medium", due: 4, goal: "A notification fires 15 minutes before a task is due.", steps: ["Ask for notification permission on first due date", "Schedule with the Notifications API"], ac: [["Notification fires on time", true], ["No notification for completed tasks", true]] },
      { n: 6, title: "Snooze a reminder", feature: "reminders", status: "changes_requested", priority: "low", goal: "Users can snooze a reminder for 10 minutes.", steps: ["Add a Snooze action to the notification"], ac: [["Snooze delays the reminder by 10 minutes", true], ["Snoozed reminders survive a reload", false]] },
      { n: 7, title: "Invite by email", feature: "sharing", status: "backlog", priority: "medium", goal: "Owner invites one person to a list.", steps: ["Invite form", "Accept-invite page"], ac: [["Invitee gets an email", false], ["Accepting adds them to the list", false]] },
      { n: 8, title: "Offline change queue", feature: "offline-sync", status: "backlog", priority: "urgent", goal: "Changes made offline are queued and replayed.", steps: ["Store pending changes in IndexedDB", "Replay on reconnect"], ac: [["Changes made offline appear after reconnect", false]] },
    ],
    reviews: [
      { slice: 1, round: 1, verdict: "approved", commit: "a41c9e2", date: -9, summary: "Clean flow, tokens are signed and expire. Ship it.", comments: [["nit", "src/auth/email.ts:12", "The subject line could include the app name.", true]] },
      { slice: 2, round: 1, verdict: "changes_requested", commit: "5be0d17", date: -5, summary: "Works, but renaming to an empty string is allowed and the list query runs twice.", comments: [["must", "src/lists/rename.ts:18", "Reject empty or whitespace-only names; the list becomes unclickable.", true], ["should", "src/lists/useLists.ts:7", "Lists are fetched in both the hook and the page. Fetch once in the hook.", true], ["nit", null, "`newList` and `createList` mean the same thing; pick one name.", true]] },
      { slice: 2, round: 2, verdict: "approved", commit: "c93f2aa", date: -4, summary: "Both issues fixed. Good to merge.", comments: [] },
      { slice: 6, round: 1, verdict: "changes_requested", commit: "e17b4d0", date: -1, summary: "Snooze works in the happy path, but the snoozed time is kept in memory only, so a reload loses it. Acceptance criterion 2 is not met.", comments: [["must", "src/reminders/snooze.ts:31", "Persist `snoozedUntil` with the task so it survives a reload.", false], ["should", "src/reminders/snooze.ts:12", "Use the scheduler's clock instead of `Date.now()` so tests can control time.", true], ["should", "src/reminders/Notification.tsx:44", "The Snooze button has no accessible name on Android; add `aria-label`.", false], ["nit", null, "10 minutes is repeated in three places; make it a constant.", false]] },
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
      { slug: "csv-import", title: "Import bank CSV", priority: "high", due: 10, body: "Import transactions from a CSV export." },
      { slug: "categories", title: "Category rules", priority: "medium", body: "Auto-categorize transactions by payee." },
    ],
    slices: [],
  },
  {
    dir: "cli-timer",
    name: "CLI Timer",
    prefix: "TIME",
    status: "ready",
    files: { "README.md": "# CLI Timer\n\nA tiny Pomodoro timer for the terminal.\n" },
    features: [{ slug: "countdown", title: "Countdown timer", priority: "high", body: "A 25-minute focus timer." }],
    slices: [
      { n: 1, title: "Countdown with notifications", feature: "countdown", status: "in_progress", priority: "high", due: 1, goal: "Start a 25-minute timer and notify when done.", steps: ["Parse the duration flag", "Notify via the OS"], ac: [["Timer counts down", true], ["Notification on finish", false]] },
    ],
  },
  {
    dir: "portfolio-site",
    name: "Portfolio Site",
    prefix: "PORT",
    status: "done",
    files: { "README.md": "# Portfolio Site\n\nPersonal site with projects and writing.\n" },
    features: [],
    slices: [],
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
  for (const r of REPOS) writeRepo(root, r);
}

export function writeRepo(root: string, r: Repo) {
  {
    const docs = join(root, r.dir, "project-docs");
    const files: Record<string, string> = { ...r.files };
    if (r.features.length) {
      files["features/README.md"] = `# Features\n\n${r.features.map((f) => `- [${f.title}](${f.slug}.md)`).join("\n")}\n`;
      for (const f of r.features) files[`features/${f.slug}.md`] = featureDoc(f);
    }
    for (const rv of r.reviews ?? []) files[`reviews/${r.prefix}-${rv.slice}-review-${rv.round}.md`] = reviewDoc(r.prefix, rv);
    if (r.slices.length) {
      files["planning/development-plan.md"] = plan(r);
      for (const s of r.slices) files[sliceFile(r.prefix, s)] = sliceDoc(r.prefix, s);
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
