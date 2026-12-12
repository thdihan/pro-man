/**
 * Regenerates the user-guide screenshots (apps/web/public/guide/screens/*-{dark,light}.jpg).
 *
 *   pnpm screenshots              # seed demo data, build the app, capture
 *   pnpm screenshots --no-build   # reuse the previous build in apps/web/.next-shots
 *
 * Uses the installed Google Chrome through playwright-core (no browser download).
 * Never touches your real database: a throwaway API container (port 4398) runs against
 * tools/screenshots/.demo/. Needs Docker. Set PROMAN_SHOTS_API_URL to use an API you started yourself
 * (with PROMAN_DB pointing at tools/screenshots/.demo/demo.db).
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright-core";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
const webDir = join(repoRoot, "apps/web");
const demo = join(here, "..", ".demo");
const out = join(webDir, "public/guide/screens");
const PORT = 4399;
const BASE = `http://localhost:${PORT}`;

const API_PORT = 4398;
const API_CONTAINER = "proman-shots-api";
const apiUrl = process.env.PROMAN_SHOTS_API_URL ?? `http://127.0.0.1:${API_PORT}`;
const env = { ...process.env, PROMAN_API_URL: apiUrl, NEXT_DIST_DIR: ".next-shots", NEXT_TELEMETRY_DISABLED: "1" };
process.env.PROMAN_API_URL = apiUrl;

/** Starts a throwaway API container on the demo database (unless PROMAN_SHOTS_API_URL is set). */
async function startApi(): Promise<() => void> {
  if (process.env.PROMAN_SHOTS_API_URL) return () => {};
  const docker = (args: string[], quiet = false) => spawnSync("docker", args, { cwd: repoRoot, stdio: quiet ? "ignore" : "inherit" });
  docker(["rm", "-f", API_CONTAINER], true);
  if (docker(["build", "-q", "--target", "runtime", "-t", "proman-api", "backend"]).status !== 0) throw new Error("docker build of the API failed");
  const r = docker([
    "run", "-d", "--rm", "--name", API_CONTAINER,
    "-e", `PROMAN_DB=${join(demo, "demo.db")}`,
    "-v", `${demo}:${demo}`,
    "-p", `127.0.0.1:${API_PORT}:4318`,
    "proman-api",
  ], true);
  if (r.status !== 0) throw new Error("could not start the API container (is Docker running?)");
  await waitFor(`${apiUrl}/api/health`);
  return () => void docker(["rm", "-f", API_CONTAINER], true);
}

type Shot = { name: string; path: string; prepare?: (page: Page) => Promise<void>; fullPage?: boolean };

async function main() {
  const build = !process.argv.includes("--no-build");

  rmSync(demo, { recursive: true, force: true });
  mkdirSync(demo, { recursive: true });
  const stopApi = await startApi();
  let server: ChildProcess | null = null;
  try {
    console.log(`✓ API on ${apiUrl}`);
    const { writeRepos, seedDb } = await import("./seed.ts");
    writeRepos(demo);
    const { todoId, recipeId } = await seedDb(demo);
    console.log("✓ seeded demo data");

    if (build) {
      console.log("… building web app (.next-shots)");
      const r = spawnSync("pnpm", ["exec", "next", "build"], { cwd: webDir, env, stdio: "inherit" });
      if (r.status !== 0) throw new Error("next build failed");
    }

    server = spawn("pnpm", ["exec", "next", "start", "-p", String(PORT)], { cwd: webDir, env, stdio: "ignore" });
    await waitFor(BASE);
    console.log(`✓ server on ${BASE}`);
    await capture(shots(todoId, recipeId));
  } finally {
    if (server) stop(server);
    stopApi();
  }
}

function shots(todoId: string, recipeId: string): Shot[] {
  return [
    { name: "dashboard", path: "/" },
    {
      name: "dashboard-customize",
      path: "/",
      prepare: async (p) => {
        await p.getByRole("button", { name: "Customize" }).click();
        await p.getByRole("dialog").waitFor();
      },
    },
    { name: "projects", path: "/projects" },
    {
      name: "new-project",
      path: "/projects/new",
      prepare: async (p) => {
        await p.getByLabel("Name").fill("Todo App");
        await p.getByLabel(/Initial idea/).fill("A fast, keyboard-first todo app that works offline.\n\n- Capture a task in under 2 seconds\n- Share a list with one person");
        await p.getByLabel("Name").blur();
      },
    },
    { name: "project-idea", path: `/projects/${recipeId}` },
    { name: "project-overview", path: `/projects/${todoId}` },
    { name: "project-docs", path: `/projects/${todoId}/docs?path=${encodeURIComponent("features/task-lists.md")}` },
    {
      name: "project-synced",
      path: `/projects/${todoId}/docs`,
      prepare: async (p) => {
        await p.getByRole("button", { name: "Sync docs" }).click();
        await p.getByRole("status").waitFor();
      },
    },
    { name: "project-features", path: `/projects/${todoId}/features` },
    { name: "board", path: `/projects/${todoId}/board` },
    { name: "board-global", path: "/board" },
    { name: "slice", path: `/projects/${todoId}/slices/TODO-3` },
    {
      name: "slice-review",
      path: `/projects/${todoId}/slices/TODO-6`,
      prepare: async (p) => {
        await p.locator("#reviews").scrollIntoViewIfNeeded();
        await p.evaluate(() => document.querySelector("#reviews")?.scrollIntoView({ block: "start" }));
      },
    },
    { name: "project-settings", path: `/projects/${todoId}/settings` },
    {
      name: "new-slice",
      path: `/projects/${todoId}/slices/new?feature=task-lists`,
      prepare: async (p) => {
        await p.getByLabel("Title").fill("Archive a list");
        await p.getByLabel("Goal").fill("Users can archive a list they no longer need and restore it later.");
        await p.getByLabel("Instructions").fill("Add an archived_at column to lists\nHide archived lists from the sidebar\nAdd an Archived view with Restore");
        await p.getByLabel("Acceptance criteria").fill("Archived lists disappear from the sidebar\nRestoring brings the list back with its tasks");
      },
    },
    { name: "doc-edit", path: `/projects/${todoId}/docs/edit?path=${encodeURIComponent("features/task-lists.md")}` },
    {
      name: "command-palette",
      path: "/",
      prepare: async (p) => {
        await p.keyboard.press("ControlOrMeta+k");
        await p.getByRole("option").first().waitFor();
        await p.waitForTimeout(250);
      },
    },
    { name: "deadlines", path: "/deadlines" },
    { name: "prompts", path: `/prompts?project=${todoId}` },
  ];
}

async function capture(list: Shot[]) {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const scheme of ["dark", "light"] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: scheme, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      for (const s of list) {
        await page.goto(BASE + s.path, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await s.prepare?.(page);
        await page.mouse.move(0, 899);
        await page.waitForTimeout(150);
        const file = join(out, `${s.name}-${scheme}.jpg`);
        await page.screenshot({ path: file, type: "jpeg", quality: 85, fullPage: s.fullPage ?? false });
        console.log(`✓ ${s.name}-${scheme}.jpg`);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

async function waitFor(url: string) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`nothing answered on ${url}`);
}

function stop(p: ChildProcess) {
  if (!p.killed) p.kill("SIGTERM");
  spawnSync("sh", ["-c", `lsof -ti tcp:${PORT} | xargs kill 2>/dev/null || true`]);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
