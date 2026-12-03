import { getProject } from "./projects.ts";
import { suggestNextSteps, type NextStep } from "./prompts.ts";
import { listSlices } from "./slices.ts";
import { getDoc } from "./sync.ts";

/** Next-step suggestions for one project (see suggestNextSteps). */
export async function projectNextSteps(project: string, limit = 3): Promise<NextStep[]> {
  const p = await getProject(project);
  const [readme, slices] = await Promise.all([getDoc(p.id, "README.md"), listSlices({ projectId: p.id })]);
  return suggestNextSteps(
    {
      prefix: p.prefix,
      status: p.status,
      linked: Boolean(p.localPath),
      synced: Boolean(p.lastSyncedAt),
      hasReadme: Boolean(readme),
      slices: slices.map((s) => ({
        key: s.key,
        title: s.title,
        status: s.status,
        order: s.sortOrder ?? s.seq,
        featureSlug: s.featureSlug,
        review: s.review ? { verdict: s.review.verdict, blocking: s.review.blocking } : null,
      })),
    },
    limit,
  );
}
