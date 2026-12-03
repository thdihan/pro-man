"use client";

import { Check, Copy } from "lucide-react";
import { Fragment, useRef, useState } from "react";
import { cx } from "./ui";

/** Highlights `{slice}`-style variables and the `…` the user fills in. */
function Highlighted({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\{(?:prefix|slice|feature)\}|…)/).map((part, i) =>
        part === "…" ? (
          <mark key={i} title="Add your own words here" className="rounded-xs bg-primary/15 px-0.5 text-primary-hover">
            …
          </mark>
        ) : /^\{\w+\}$/.test(part) ? (
          <mark key={i} title="Filled in from the project or slice" className="rounded-xs bg-warning/15 px-0.5 text-warning">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * A prompt to paste into the agent, with a copy button. ProMan never talks to the agent itself,
 * so every step of the workflow is offered this way (IDEA.md step 9).
 */
export function PromptBox({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLElement>(null);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Clipboard API blocked (unfocused frame, no permission): select the text and try the legacy
      // command, so at worst the prompt is selected and ⌘C / Ctrl+C works.
      const el = codeRef.current;
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        try {
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <div className={cx("flex items-start gap-2 rounded-md border border-hairline bg-surface-2 py-1.5 pr-1.5 pl-2.5", className)}>
      <code ref={codeRef} className="min-w-0 flex-1 py-0.5 font-mono text-[12px] leading-relaxed break-words text-ink">
        <Highlighted text={text} />
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy prompt${label ? `: ${label}` : ""}`}
        title={copied ? "Copied" : "Copy"}
        className="grid size-6 shrink-0 place-items-center rounded-sm text-ink-subtle transition-colors duration-150 hover:bg-surface-3 hover:text-ink"
      >
        {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}
