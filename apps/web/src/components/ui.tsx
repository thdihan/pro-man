import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const btn = {
  base: "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none",
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "bg-surface-2 text-ink border border-hairline hover:bg-surface-3 hover:border-hairline-strong",
  ghost: "text-ink-subtle hover:text-ink hover:bg-surface-2",
  danger: "border border-danger/40 text-danger hover:bg-danger/10",
};

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(variant: ButtonVariant = "secondary", extra?: string) {
  return cx(btn.base, btn[variant], extra);
}

export function Button({ variant = "secondary", className, ...props }: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function Chip({ color, label, className }: { color: string; label: string; className?: string }) {
  return (
    <span
      className={cx("inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-[12px] font-medium whitespace-nowrap", className)}
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

export function IdToken({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center rounded-xs border border-hairline bg-surface-2 px-1.5 font-mono text-[11.5px] font-medium text-ink-subtle">
      {children}
    </span>
  );
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-lg border border-hairline bg-surface-1", className)}>
      {(title || action) && (
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-hairline px-4">
          <h2 className="text-[13px] font-medium text-ink-subtle">{title}</h2>
          {action}
        </header>
      )}
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 px-4 py-6 text-[13px] text-ink-subtle">
      <p>{children}</p>
      {action}
    </div>
  );
}

export const inputClass =
  "h-8 w-full rounded-md border border-hairline bg-surface-1 px-3 text-[14px] text-ink placeholder:text-ink-tertiary hover:border-hairline-strong focus:border-hairline-strong focus:outline-2 focus:outline-[var(--focus-ring)]";
