import type { NextStep } from "@proman/core";
import Link from "next/link";
import { HelpLink } from "./help-link";
import { PromptBox } from "./prompt-box";
import { Card } from "./ui";

/** The in-app way to do a step, for people who don't use an agent. */
export function manualWay(step: NextStep, projectId: string): { label: string; href: string } | null {
  const base = `/projects/${projectId}`;
  switch (step.promptId) {
    case "connect":
      return { label: "Link the folder in Settings", href: `${base}/settings` };
    case "write-docs":
      return { label: "Create project-docs in Settings", href: `${base}/settings` };
    case "plan-slices":
      return { label: "Create a slice", href: `${base}/slices/new` };
    case "add-slice":
      return { label: "Create a slice", href: `${base}/slices/new` };
    case "review-docs":
      return { label: "Read and edit the docs", href: `${base}/docs` };
    case "sync":
      return { label: "Press Sync docs at the top of the page", href: base };
    case "project-status":
      return { label: "Change the status at the top of the page", href: base };
    case "push":
    case "start-slice":
    case "request-review":
    case "address-review":
    case "learn-slice":
    case "stuck":
      return step.slice ? { label: `Open ${step.slice}`, href: `${base}/slices/${step.slice}` } : null;
    default:
      return null;
  }
}

function ManualLink({ step, projectId }: { step: NextStep; projectId: string }) {
  const way = manualWay(step, projectId);
  if (!way) return null;
  return (
    <p className="text-[12px] text-ink-subtle">
      No agent?{" "}
      <Link href={way.href} className="text-ink underline-offset-2 hover:underline">
        {way.label}
      </Link>
    </p>
  );
}

/** "Next step" card: what to ask the agent now, worked out from the project's state. */
export function NextStepsCard({ steps, projectId }: { steps: NextStep[]; projectId: string }) {
  if (steps.length === 0) return null;
  const [first, ...rest] = steps;
  return (
    <Card title="Next step" action={<HelpLink href="/guide/app/prompts" label="How next-step prompts work" />}>
      <div className="space-y-2 p-4">
        <p className="text-[13px] font-medium text-ink">{first!.title}</p>
        <p className="text-[12px] leading-relaxed text-ink-subtle">{first!.reason}</p>
        <PromptBox label={first!.title} text={first!.prompt} />
        <ManualLink step={first!} projectId={projectId} />
      </div>
      {rest.length > 0 && (
        <ul className="space-y-3 border-t border-hairline p-4">
          {rest.map((s) => (
            <li key={`${s.promptId}-${s.slice ?? ""}`}>
              <p className="mb-1.5 text-[12px] text-ink-subtle">{s.reason}</p>
              <PromptBox label={s.title} text={s.prompt} />
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-hairline px-4 py-2 text-[12px]">
        <Link href={`/prompts?project=${projectId}`} className="text-ink-subtle hover:text-ink">
          All prompts for this project
        </Link>
      </p>
    </Card>
  );
}
