/**
 * `pnpm demo`: adds demo projects to YOUR ProMan database through the running API ($PROMAN_API_URL,
 * default http://127.0.0.1:4318; start it with `docker compose up`),
 * so you can try every screen with realistic data.
 *
 * - "Demo: Todo App" (DEMO): a linked repo with docs, features, slices on every board column,
 *   and review rounds.
 * - "Demo: Recipe Box" (RECIPE): an idea with an empty folder, to try the manual setup:
 *   Settings → Link folder → Create project-docs → New feature → New slice.
 *
 * Files go to ~/.proman/demo (override with --dir <path>). Run again with --reset to start over.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { day, REPOS, writeRepo, type Repo } from "./seed.ts";

const args = process.argv.slice(2);
const dirArg = args.indexOf("--dir");
const root = resolve(dirArg >= 0 && args[dirArg + 1] ? args[dirArg + 1]! : join(homedir(), ".proman", "demo"));
const reset = args.includes("--reset");

const core = await import("@proman/core");

const DEMO = "DEMO";
const RECIPE = "RECIPE";
const todo = JSON.parse(JSON.stringify(REPOS.find((r) => r.prefix === "TODO")).replaceAll("TODO-", `${DEMO}-`)) as Repo;
Object.assign(todo, { name: "Demo: Todo App", prefix: DEMO, dir: "todo-app" });

async function existing(prefix: string) {
  try {
    return await core.getProject(prefix);
  } catch {
    return null;
  }
}

for (const prefix of [DEMO, RECIPE]) {
  const p = await existing(prefix);
  if (!p) continue;
  if (!reset) {
    console.log(`A project with prefix ${prefix} already exists (${p.name}). Run \`pnpm demo --reset\` to replace the demo projects.`);
    process.exit(1);
  }
  await core.deleteProject(p.id);
}
if (reset && existsSync(root)) rmSync(root, { recursive: true, force: true });

// 1. Linked project with data
writeRepo(root, todo);
const p = await core.createProject({ name: todo.name, prefix: DEMO, idea: "A small, fast **todo app** that works offline and syncs across devices." });
await core.linkProject(p.id, join(root, todo.dir));
await core.writeManifest(p.id);
const sync = await core.syncDocs(p.id);
if (todo.dueDate !== undefined) await core.updateProject(p.id, { dueDate: day(todo.dueDate) });
await core.setProjectStatus(p.id, "in_development");

// 2. Idea with an empty folder, for the manual walkthrough
const recipeDir = join(root, "recipe-box");
mkdirSync(recipeDir, { recursive: true });
writeFileSync(join(recipeDir, "README.md"), "# Recipe Box\n\nAn empty repo for trying ProMan's manual setup.\n");
await core.createProject({
  name: "Demo: Recipe Box",
  prefix: RECIPE,
  idea: "A place to keep **family recipes** with photos.\n\n- Import from a photo of a handwritten card\n- Scale servings\n- Shopping list from a week of meals",
});

console.log(`Database: ${(await core.health()).database}
Files:    ${root}

✓ Demo: Todo App (${DEMO}) linked to ${join(root, todo.dir)}
  ${sync.docs} docs, ${sync.features} features, ${sync.slices} slices, ${sync.reviews} reviews${sync.warnings.length ? `, ${sync.warnings.length} warnings` : ""}
✓ Demo: Recipe Box (${RECIPE}) as an idea. Try the manual setup with this folder:
  ${recipeDir}

Open http://localhost:4317/projects and look for the two "Demo:" projects.`);
