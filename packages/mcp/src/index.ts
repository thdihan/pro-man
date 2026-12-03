import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  createProject,
  dbPath,
  getDb,
  getProject,
  linkProject,
  listDocs,
  listFeatures,
  listProjects,
  getSlice,
  listSlices,
  listReviews,
  projectNextSteps,
  setReviewComment,
  nextSliceId,
  PROJECT_STATUSES,
  PROMAN_VERSION,
  setProjectStatus,
  setSliceStatus,
  SLICE_STATUSES,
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
  "proman_list_slices",
  "proman_get_slice",
  "proman_next_slice_id",
  "proman_set_slice_status",
  "proman_list_reviews",
  "proman_set_review_comment",
  "proman_next_step",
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

const reviewBrief = (r: {
  sliceKey: string;
  round: number;
  verdict: string;
  commit: string | null;
  date: string | null;
  resolved: boolean;
  total: number;
  open: number;
  mustOpen: number;
  shouldOpen: number;
  nitOpen: number;
  docPath: string;
  comments?: { index: number; done: boolean; severity: string; location: string | null; text: string }[];
}) => ({
  slice: r.sliceKey,
  round: r.round,
  verdict: r.verdict,
  commit: r.commit,
  date: r.date,
  resolved: r.resolved,
  open: { must: r.mustOpen, should: r.shouldOpen, nit: r.nitOpen },
  comments: r.comments?.map(({ index, done, severity, location, text }) => ({ index, resolved: done, severity, location, text })) ?? `${r.total - r.open}/${r.total} resolved`,
  file: `project-docs/${r.docPath}`,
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
    description: "Create a project in the idea phase. The prefix starts every slice ID (TODO → TODO-1).",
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
    description:
      "Re-read project-docs/**/*.md from the linked folder. Feature docs (features/<slug>.md) slices (slices/<ID>-<slug>.md with id/feature/status front-matter) and reviews (reviews/<ID>-review-<n>.md with slice/round/verdict front-matter) are rebuilt from the files. Returns counts and warnings to show the user.",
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
    description: "List feature docs with their derived state (not_planned, planned, in_progress, done) and slice counts.",
    inputSchema: { project: projectRef.optional() },
  },
  ({ project }) =>
    run(async () => {
      const projectId = project ? (await getProject(project)).id : undefined;
      return (await listFeatures({ projectId })).map(({ slug, title, state, sliceCount, doneCount, due, priority, docPath, projectPrefix }) => ({
        project: projectPrefix,
        slug,
        title,
        state,
        slices: `${doneCount}/${sliceCount} done`,
        due,
        priority,
        doc: `project-docs/${docPath}`,
      }));
    }),
);

const sliceBrief = (s: Awaited<ReturnType<typeof listSlices>>[number]) => ({
  id: s.key,
  title: s.title,
  status: s.status,
  feature: s.featureSlug,
  priority: s.priority,
  due: s.due,
  acceptance: `${s.acDone}/${s.acTotal}`,
  file: `project-docs/${s.docPath}`,
  project: s.projectPrefix,
  review: s.review ? { round: s.review.round, verdict: s.review.verdict, openMustShould: s.review.blocking } : null,
});

server.registerTool(
  "proman_list_slices",
  {
    description: "List slices (units of work on the Kanban board) in plan order. Filter by project, status, feature slug or due date.",
    inputSchema: {
      project: projectRef.optional(),
      status: z.enum(SLICE_STATUSES).optional(),
      feature: z.string().optional().describe("Feature slug, e.g. task-lists"),
      dueBefore: z.string().optional().describe("ISO date, e.g. 2027-01-31"),
    },
  },
  ({ project, status, feature, dueBefore }) =>
    run(async () => {
      const projectId = project ? (await getProject(project)).id : undefined;
      return (await listSlices({ projectId, status, feature, dueBefore })).map(sliceBrief);
    }),
);

server.registerTool(
  "proman_get_slice",
  {
    description: "Get one slice with its full Markdown (instructions, acceptance criteria) and its feature doc. Read this before starting or reviewing a slice.",
    inputSchema: { project: projectRef, slice: z.string().describe("Slice ID, e.g. TODO-12") },
  },
  ({ project, slice }) =>
    run(async () => {
      const r = await getSlice(project, slice);
      return {
        id: r.slice.key,
        title: r.slice.title,
        status: r.slice.status,
        acceptance: `${r.slice.acDone}/${r.slice.acTotal}`,
        file: `project-docs/${r.slice.docPath}`,
        content: r.content,
        feature: r.feature ? { slug: r.feature.slug, title: r.feature.title, file: `project-docs/${r.feature.docPath}`, content: r.featureContent } : null,
        otherSlicesInFeature: r.siblings.map((s) => ({ id: s.key, title: s.title, status: s.status })),
        reviews: r.reviews.map(reviewBrief),
        nextReview: {
          round: (r.reviews[0]?.round ?? 0) + 1,
          file: `project-docs/reviews/${r.slice.key}-review-${(r.reviews[0]?.round ?? 0) + 1}.md`,
        },
      };
    }),
);

server.registerTool(
  "proman_next_slice_id",
  {
    description: "Reserve the next slice ID for a project (e.g. TODO-13). Use it as `id` in the new slice file's front-matter and in its file name.",
    inputSchema: { project: projectRef },
  },
  ({ project }) => run(async () => ({ id: await nextSliceId(project) })),
);

server.registerTool(
  "proman_set_slice_status",
  {
    description: `Move a slice on the board: ${SLICE_STATUSES.join(" | ")}. Rewrites the status line in the slice file, then updates ProMan. Typical flow: todo → in_progress → in_review → changes_requested ↔ in_review → done.`,
    inputSchema: { project: projectRef, slice: z.string(), status: z.enum(SLICE_STATUSES) },
  },
  ({ project, slice, status }) =>
    run(async () => {
      const s = await setSliceStatus(project, slice, status);
      return { id: s.key, status: s.status, file: `project-docs/${s.docPath}` };
    }),
);


server.registerTool(
  "proman_list_reviews",
  {
    description:
      "List review rounds (newest first). A review is resolved when no must/should comment is open. Use openOnly to find reviews that still need work.",
    inputSchema: {
      project: projectRef.optional(),
      slice: z.string().optional().describe("Slice ID, e.g. TODO-12"),
      openOnly: z.boolean().optional().describe("Only reviews with open must/should comments"),
    },
  },
  ({ project, slice, openOnly }) =>
    run(async () => {
      const projectId = project ? (await getProject(project)).id : undefined;
      return (await listReviews({ projectId, sliceKey: slice, openOnly })).map((r) => ({ project: r.projectPrefix, sliceTitle: r.sliceTitle, ...reviewBrief(r) }));
    }),
);

server.registerTool(
  "proman_set_review_comment",
  {
    description:
      "Mark one review comment resolved (or open again). Rewrites the checkbox in the review file, then updates ProMan. Comment indexes come from proman_get_slice (reviews[].comments[].index).",
    inputSchema: {
      project: projectRef,
      slice: z.string().describe("Slice ID, e.g. TODO-12"),
      round: z.number().int().min(1),
      index: z.number().int().min(0),
      resolved: z.boolean(),
    },
  },
  ({ project, slice, round, index, resolved }) =>
    run(async () => {
      const r = await setReviewComment(project, slice, round, index, resolved);
      return reviewBrief(r);
    }),
);

server.registerTool(
  "proman_next_step",
  {
    description:
      "Suggest what the user should do next in a project, most important first, based on its connection, docs, slices and reviews. Each suggestion includes the ready-to-use prompt the app shows. Use it for 'what should I work on next?'.",
    inputSchema: { project: projectRef, limit: z.number().int().min(1).max(10).optional() },
  },
  ({ project, limit }) => run(async () => projectNextSteps(project, limit ?? 3)),
);

await server.connect(new StdioServerTransport());
