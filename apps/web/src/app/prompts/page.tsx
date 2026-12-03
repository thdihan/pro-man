import { fillPrompt, listProjects, PROMPT_STEP_META, PROMPT_STEPS, PROMPTS } from "@proman/core";
import Link from "next/link";
import { HelpLink } from "@/components/help-link";
import { PageBody, PageHeader } from "@/components/page-header";
import { PromptBox } from "@/components/prompt-box";
import { cx } from "@/components/ui";

export const metadata = { title: "Prompts" };

export default async function PromptsPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const projects = (await listProjects()).filter((p) => p.status !== "archived");
  const selected = projects.find((p) => p.id === project);

  const tab = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium whitespace-nowrap",
        on ? "bg-surface-3 text-ink" : "text-ink-subtle hover:text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader title="Prompts" actions={<HelpLink href="/guide/app/prompts" label="How prompts work" />} />
      <PageBody>
        <div className="max-w-5xl">
          <p className="max-w-[68ch] text-[13px] leading-relaxed text-ink-subtle">
            ProMan doesn&apos;t talk to your agent; your agent drives ProMan when you prompt it. Copy a prompt, paste it into your agent, and replace
            the <mark className="rounded-xs bg-primary/15 px-0.5 text-primary-hover">…</mark> with your own words. Highlighted{" "}
            <mark className="rounded-xs bg-warning/15 px-0.5 text-warning">{"{slice}"}</mark> values are filled in on a slice&apos;s page.
          </p>

          {projects.length > 0 && (
            <nav aria-label="Fill in a project" className="-mx-1 mt-4 flex gap-1 overflow-x-auto">
              {tab("/prompts", "Any project", !selected)}
              {projects.map((p) => tab(`/prompts?project=${p.id}`, p.name, selected?.id === p.id))}
            </nav>
          )}

          <div className="mt-6 space-y-10">
            {PROMPT_STEPS.map((step) => {
              const items = PROMPTS.filter((t) => t.step === step);
              const meta = PROMPT_STEP_META[step];
              return (
                <section key={step} aria-labelledby={`step-${step}`}>
                  <h2 id={`step-${step}`} className="text-[15px] font-semibold text-ink">
                    {meta.label}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-ink-subtle">{meta.description}</p>
                  <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                    {items.map((t) => (
                      <li key={t.id} id={t.id} className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface-1 p-4">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-[13px] font-medium text-ink">{t.title}</h3>
                          <span className="font-mono text-[11px] text-ink-tertiary">{t.skill}</span>
                        </div>
                        <p className="text-[12px] leading-relaxed text-ink-subtle">{t.when}</p>
                        <PromptBox className="mt-auto" label={t.title} text={fillPrompt(t.text, { prefix: selected?.prefix })} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      </PageBody>
    </>
  );
}
