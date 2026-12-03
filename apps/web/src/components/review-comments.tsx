"use client";

import type { CommentSeverity } from "@proman/core/schema-public";
import { Check } from "lucide-react";
import { Fragment, useOptimistic, useState, useTransition } from "react";
import { setReviewCommentAction } from "@/app/actions";
import { SEVERITY_META } from "@/lib/status";
import { cx } from "./ui";

export type CommentView = { index: number; done: boolean; severity: CommentSeverity; location: string | null; text: string };

/** Renders `code` spans and line breaks; review comments are short, so no full Markdown here. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line.split(/(`[^`]+`)/).map((part, j) =>
            part.startsWith("`") && part.endsWith("`") && part.length > 1 ? (
              <code key={j} className="rounded-xs bg-surface-2 px-1 font-mono text-[0.9em]">
                {part.slice(1, -1)}
              </code>
            ) : (
              <Fragment key={j}>{part}</Fragment>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Review comments with checkboxes. Ticking one rewrites the checkbox in the review file, so the
 * agent sees the same state in the repo.
 */
export function ReviewComments({
  projectId,
  sliceKey,
  round,
  comments,
}: {
  projectId: string;
  sliceKey: string;
  round: number;
  comments: CommentView[];
}) {
  const [optimistic, setOptimistic] = useOptimistic(comments, (state, next: { index: number; done: boolean }) =>
    state.map((c) => (c.index === next.index ? { ...c, done: next.done } : c)),
  );
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (c: CommentView) =>
    start(async () => {
      setError(null);
      setOptimistic({ index: c.index, done: !c.done });
      const r = await setReviewCommentAction(projectId, sliceKey, round, c.index, !c.done, c.text);
      if (!r.ok) setError(r.error);
    });

  return (
    <>
      {error && (
        <p role="alert" className="border-b border-hairline px-4 py-2 text-[12px] text-danger">
          {error}
        </p>
      )}
      <ul>
        {optimistic.map((c) => {
          const sev = SEVERITY_META[c.severity];
          return (
            <li key={c.index} className="flex gap-3 border-b border-hairline px-4 py-3 last:border-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={c.done}
                aria-label={`${c.done ? "Reopen" : "Resolve"} comment ${c.index + 1}`}
                onClick={() => toggle(c)}
                className={cx(
                  "mt-0.5 grid size-4 shrink-0 place-items-center rounded-xs border transition-colors duration-150",
                  c.done ? "border-success bg-success text-canvas" : "border-hairline-strong hover:border-ink-subtle",
                )}
              >
                {c.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
              </button>
              <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
                <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span title={sev.hint} className={cx("rounded-xs border px-1 text-[12px] leading-4 font-medium", sev.className, c.done && "opacity-60")}>
                    {sev.label}
                  </span>
                  {c.location && <span className="font-mono text-[12px] break-all text-ink-subtle">{c.location}</span>}
                </div>
                <p className={c.done ? "text-ink-tertiary" : "text-ink-muted"}>
                  <InlineText text={c.text} />
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
