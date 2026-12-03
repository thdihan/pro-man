/**
 * Prompt templates (PLAN.md §8). Client-safe: no DB imports. The app, the guide and the MCP use
 * these, so the wording stays the same everywhere. `{prefix}`, `{slice}` and `{feature}` are filled
 * in from context; `…` is where the user adds their own words.
 */
export const PROMPT_STEPS = ["connect", "plan", "build", "review", "ship", "learn"] as const;
export type PromptStep = (typeof PROMPT_STEPS)[number];

export const PROMPT_STEP_META: Record<PromptStep, { label: string; description: string }> = {
  connect: { label: "Connect", description: "Link a repo to its ProMan project and keep docs in sync." },
  plan: { label: "Plan", description: "Turn the idea into docs, features and slices." },
  build: { label: "Build", description: "Work through slices one at a time." },
  review: { label: "Review", description: "Get committed work reviewed and fix the comments." },
  ship: { label: "Ship", description: "Push approved work and move the project forward." },
  learn: { label: "Learn", description: "Get unstuck or learn what a slice needs." },
};

export type PromptVar = "prefix" | "slice" | "feature";
export type PromptSkill = "proman-mcp" | "project-mentor" | "learning-mentor";

export type PromptTemplate = {
  id: string;
  title: string;
  step: PromptStep;
  skill: PromptSkill;
  /** When to use it, in one sentence. */
  when: string;
  text: string;
};

export const PROMPTS: PromptTemplate[] = [
  {
    id: "connect",
    title: "Connect this repo",
    step: "connect",
    skill: "proman-mcp",
    when: "In the project's folder, the first time you work on it with your agent.",
    text: "/proman-mcp check initial setup for {prefix}",
  },
  {
    id: "sync",
    title: "Sync docs",
    step: "connect",
    skill: "proman-mcp",
    when: "After you or the agent changed files in project-docs/.",
    text: "/proman-mcp sync docs for {prefix}",
  },
  {
    id: "write-docs",
    title: "Write the project docs",
    step: "plan",
    skill: "project-mentor",
    when: "You have an idea (a line or a page) and want proper docs: overview, architecture, features.",
    text: "/project-mentor prepare the project docs for {prefix} from this idea: …",
  },
  {
    id: "review-docs",
    title: "Check the docs are ready",
    step: "plan",
    skill: "project-mentor",
    when: "Docs exist; you want a senior engineer's opinion before planning the build.",
    text: "/project-mentor review the docs of {prefix} and tell me what is missing before development",
  },
  {
    id: "plan-slices",
    title: "Plan the slices",
    step: "plan",
    skill: "project-mentor",
    when: "Docs are ready; break the work into slices with instructions and acceptance criteria.",
    text: "/project-mentor make {prefix} ready for development: write the development plan and slices",
  },
  {
    id: "add-slice",
    title: "Add a slice",
    step: "plan",
    skill: "project-mentor",
    when: "You need one more piece of work in a feature.",
    text: "/project-mentor add a slice to {feature} in {prefix}: …",
  },
  {
    id: "next-slice",
    title: "What should I work on?",
    step: "build",
    skill: "proman-mcp",
    when: "You're not sure which slice to pick up next.",
    text: "/proman-mcp what should I work on next in {prefix}?",
  },
  {
    id: "start-slice",
    title: "Start a slice",
    step: "build",
    skill: "project-mentor",
    when: "You're picking up a slice.",
    text: "/project-mentor start {slice}: read the slice and its feature doc, then guide me through the instructions",
  },
  {
    id: "request-review",
    title: "Request a review",
    step: "review",
    skill: "project-mentor",
    when: "You've built the slice and committed your work.",
    text: "/project-mentor review {slice}: I've committed my work",
  },
  {
    id: "address-review",
    title: "Review my fixes",
    step: "review",
    skill: "project-mentor",
    when: "You've fixed the comments from the last review round.",
    text: "/project-mentor I've fixed the review comments on {slice}; review again",
  },
  {
    id: "push",
    title: "Push approved work",
    step: "ship",
    skill: "project-mentor",
    when: "The slice is approved and every must/should comment is resolved.",
    text: "/project-mentor {slice} is approved; check everything is resolved and help me push",
  },
  {
    id: "project-status",
    title: "Move the project forward",
    step: "ship",
    skill: "proman-mcp",
    when: "A phase is finished, e.g. every slice is done.",
    text: "/proman-mcp {prefix} is finished with this phase; suggest the next project status and set it if I agree",
  },
  {
    id: "stuck",
    title: "I'm stuck",
    step: "learn",
    skill: "learning-mentor",
    when: "Something doesn't work and you don't know why.",
    text: "/learning-mentor I'm stuck on {slice}: …",
  },
  {
    id: "learn-slice",
    title: "Teach me what this slice needs",
    step: "learn",
    skill: "learning-mentor",
    when: "The slice uses something you haven't learned yet.",
    text: "/learning-mentor teach me what I need to know to build {slice}, step by step",
  },
];

export function getPrompt(id: string): PromptTemplate {
  const t = PROMPTS.find((p) => p.id === id);
  if (!t) throw new Error(`Unknown prompt "${id}"`);
  return t;
}

/** Fills `{prefix}`, `{slice}`, `{feature}`; unknown or missing variables are left as written. */
export function fillPrompt(text: string, vars: Partial<Record<PromptVar, string | null | undefined>>): string {
  return text.replace(/\{(prefix|slice|feature)\}/g, (m, k: PromptVar) => vars[k] || m);
}

/** Variables a template uses, in order of appearance. */
export function promptVars(text: string): PromptVar[] {
  return [...new Set([...text.matchAll(/\{(prefix|slice|feature)\}/g)].map((m) => m[1] as PromptVar))];
}

/* ---------- next step (pure; the DB wrapper lives in next-step.ts) ---------- */

export type NextStepInput = {
  prefix: string;
  status: string;
  linked: boolean;
  synced: boolean;
  hasReadme: boolean;
  slices: { key: string; title: string; status: string; order: number; featureSlug: string | null; review: { verdict: string; blocking: number } | null }[];
};

export type NextStep = { promptId: string; title: string; reason: string; prompt: string; slice?: string };

/**
 * Suggests what to ask the agent next, most important first (at most `limit`). Driven by the
 * project's state: connection, docs, then slices (changes requested → in review → in progress →
 * to do → backlog), then shipping.
 */
export function suggestNextSteps(s: NextStepInput, limit = 3): NextStep[] {
  const out: NextStep[] = [];
  const add = (promptId: string, reason: string, slice?: { key: string; featureSlug: string | null }) => {
    if (out.some((o) => o.promptId === promptId && o.slice === slice?.key)) return;
    const t = getPrompt(promptId);
    out.push({
      promptId,
      title: t.title,
      reason,
      prompt: fillPrompt(t.text, { prefix: s.prefix, slice: slice?.key, feature: slice?.featureSlug }),
      slice: slice?.key,
    });
  };
  const by = (status: string) => s.slices.filter((x) => x.status === status).sort((a, b) => a.order - b.order);

  if (s.status === "archived" || s.status === "on_hold") return out;
  const open = s.slices.filter((x) => !["done", "dropped"].includes(x.status));
  if ((s.status === "done" || s.status === "maintenance") && open.length === 0) {
    add("plan-slices", "The project is finished. When there's new work, plan it as slices.");
    add("add-slice", "Or add a single slice for a fix.");
    return out.slice(0, limit);
  }

  if (!s.linked) {
    add("connect", "This project isn't linked to a folder yet. Open the repo in your agent and connect it.");
    add("write-docs", "Then turn the idea into docs.");
    return out.slice(0, limit);
  }
  if (!s.synced || !s.hasReadme) {
    add("write-docs", "The repo is linked but has no project docs yet.");
    add("sync", "If the docs already exist, sync them.");
    return out.slice(0, limit);
  }
  if (s.slices.length === 0) {
    add("review-docs", "Docs are in. Check nothing important is missing.");
    add("plan-slices", "Then break the work into slices for the board.");
    return out.slice(0, limit);
  }

  for (const x of by("changes_requested")) add("address-review", `${x.key} has review comments to fix. When they're fixed, ask for the next round.`, x);
  for (const x of by("in_review")) {
    if (x.review && x.review.verdict === "approved" && x.review.blocking === 0) add("push", `${x.key} is approved.`, x);
    else add("request-review", `${x.key} is waiting for review.`, x);
  }
  for (const x of by("in_progress")) add("request-review", `When ${x.key} is built and committed, ask for a review.`, x);
  const stuckOn = by("in_progress")[0];
  if (stuckOn) add("stuck", `Stuck on ${stuckOn.key}? Ask learning-mentor.`, stuckOn);
  const nextTodo = by("todo")[0] ?? by("backlog")[0];
  if (nextTodo) add("start-slice", `${nextTodo.key} is next on the board.`, nextTodo);

  const live = s.slices.filter((x) => x.status !== "dropped");
  if (live.length > 0 && live.every((x) => x.status === "done")) {
    add("project-status", "Every slice is done.");
    add("plan-slices", "Or plan the next round of slices.");
  }
  return out.slice(0, limit);
}
