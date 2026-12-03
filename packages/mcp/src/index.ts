import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  createProject,
  dbPath,
  FEATURE_STATUSES,
  getDb,
  getProject,
  linkProject,
  listDocs,
  listFeatures,
  listProjects,
  nextFeatureId,
  PROJECT_STATUSES,
  PROMAN_VERSION,
  setProjectStatus,
  syncDocs,
  verifyLink,
  type Project,
} from "@proman/core";

const server = new McpServer({ name: "proman", version: PROMAN_VERSION });

const TOOLS = [
  "proman_health",
  "proman_list_projects",
  "proman_get_project",
  "proman_create_project",
  "proman_set_project_status",
  "proman_link_project",
  "proman_verify_link",
  "proman_sync_docs",
  "proman_list_features",
  "proman_next_feature_id",
];

const ok = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

async function run(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (err) {
    return { isError: true, content: [{ type: "text" as const, text: err instanceof Error ? err.message : String(err) }] };
  }
}

const brief = (p: Project) => ({
  id: p.id,
  name: p.name,
  prefix: p.prefix,
  status: p.status,
  localPath: p.localPath,
  lastSyncedAt: p.lastSyncedAt,
  updatedAt: p.updatedAt,
});

const projectRef = z.string().describe("Project id (prj_…) or prefix (e.g. TODO)");

server.registerTool(
  "proman_health",
  { description: "Check that ProMan is reachable. Call first in every session. Returns version, database path and the available tools." },
  () =>
    run(async () => {
      await getDb();
      return { ok: true, version: PROMAN_VERSION, database: dbPath(), tools: TOOLS };
    }),
);

server.registerTool(
  "proman_list_projects",
  {
    description: "List projects, newest activity first. Optionally filter by lifecycle status.",
    inputSchema: { status: z.enum(PROJECT_STATUSES).optional() },
  },
  ({ status }) => run(async () => (await listProjects({ status })).map(brief)),
);

server.registerTool(
  "proman_get_project",
  { description: "Get one project with its idea note and synced doc list.", inputSchema: { project: projectRef } },
  ({ project }) =>
    run(async () => {
      const p = await getProject(project);
      return { ...p, docs: await listDocs(p.id) };
    }),
);

server.registerTool(
  "proman_create_project",
  {
    description: "Create a project in the idea phase. Prefix is used for feature ids (TODO → TODO-1).",
    inputSchema: {
      name: z.string().min(1),
      prefix: z.string().describe("2–8 chars, letter first, e.g. TODO"),
      idea: z.string().optional().describe("Optional initial idea note (Markdown)"),
    },
  },
  (args) => run(async () => brief(await createProject(args))),
);

server.registerTool(
  "proman_set_project_status",
  {
    description: `Move a project through its lifecycle: ${PROJECT_STATUSES.join(" → ")}. Ask the user before archiving or skipping stages.`,
    inputSchema: { project: projectRef, status: z.enum(PROJECT_STATUSES) },
  },
  ({ project, status }) =>
    run(async () => {
      const p = await getProject(project);
      return brief(await setProjectStatus(p.id, status));
    }),
);

server.registerTool(
  "proman_link_project",
  {
    description:
      "Link a project to its local repository folder (absolute path to the repo root, which contains project-docs/). Then write project-docs/.proman.json and call proman_verify_link.",
    inputSchema: { project: projectRef, localPath: z.string().describe("Absolute path to the repo root") },
  },
  ({ project, localPath }) =>
    run(async () => {
      const p = await getProject(project);
      const linked = await linkProject(p.id, localPath);
      return {
        ...brief(linked),
        manifest: { projectId: linked.id, prefix: linked.prefix, linkedAt: linked.linkedAt, server: "proman" },
        next: "Write `manifest` to project-docs/.proman.json, then call proman_verify_link.",
      };
    }),
);

server.registerTool(
  "proman_verify_link",
  { description: "Re-check a project's link and docs folder. Returns a checklist to show the user.", inputSchema: { project: projectRef } },
  ({ project }) =>
    run(async () => {
      const { project: p, ready, checks } = await verifyLink(project);
      return { ready, project: brief(p), checks };
    }),
);

server.registerTool(
  "proman_sync_docs",
  {
    description: "Re-read project-docs/**/*.md from the linked folder into ProMan. Feature docs (features/*.md with an `id` front-matter) become tracked features.",
    inputSchema: { project: projectRef },
  },
  ({ project }) =>
    run(async () => {
      const p = await getProject(project);
      return syncDocs(p.id);
    }),
);

server.registerTool(
  "proman_list_features",
  {
    description: "List features (from synced feature docs). Filter by project, status, or due date.",
    inputSchema: {
      project: projectRef.optional(),
      status: z.enum(FEATURE_STATUSES).optional(),
      dueBefore: z.string().optional().describe("ISO date, e.g. 2027-01-31"),
    },
  },
  ({ project, status, dueBefore }) =>
    run(async () => {
      const projectId = project ? (await getProject(project)).id : undefined;
      return listFeatures({ projectId, status, dueBefore });
    }),
);

server.registerTool(
  "proman_next_feature_id",
  {
    description: "Reserve the next feature id for a project (e.g. TODO-13). Use it as `id` in the new feature doc's front-matter.",
    inputSchema: { project: projectRef },
  },
  ({ project }) => run(async () => ({ id: await nextFeatureId(project) })),
);

await server.connect(new StdioServerTransport());
