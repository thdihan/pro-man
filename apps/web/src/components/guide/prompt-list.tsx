import { PROMPT_STEP_META, PROMPT_STEPS, PROMPTS } from "@proman/core/prompts";
import { PromptBox } from "@/components/prompt-box";

/** Every prompt template, grouped by step. Rendered from the same library the app uses. */
export function PromptList() {
  return (
    <div className="space-y-6">
      {PROMPT_STEPS.map((step) => (
        <div key={step}>
          <p className="text-[14px] font-semibold text-ink">{PROMPT_STEP_META[step].label}</p>
          <div className="mt-2 space-y-3">
            {PROMPTS.filter((t) => t.step === step).map((t) => (
              <div key={t.id}>
                <p className="mb-1 text-[13px] text-ink-muted">
                  <span className="font-medium text-ink">{t.title}</span> · {t.when}
                </p>
                <PromptBox label={t.title} text={t.text} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
