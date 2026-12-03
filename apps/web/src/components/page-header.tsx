import type { ReactNode } from "react";

/** 48px top bar with breadcrumb/title on the left and actions on the right. */
export function PageHeader({ title, crumbs, actions }: { title: ReactNode; crumbs?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-hairline bg-canvas/90 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        {crumbs && <span className="flex items-center gap-2 text-ink-subtle">{crumbs}</span>}
        <h1 className="truncate font-medium text-ink">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-6">{children}</main>;
}
