import type { ReactNode } from "react";
import { MobileNav } from "./mobile-nav";

/** 48px top bar with breadcrumb/title on the left and actions on the right. */
export function PageHeader({ title, crumbs, actions }: { title: ReactNode; crumbs?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-hairline bg-canvas px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <MobileNav />
        {crumbs && <span className="hidden items-center gap-2 text-ink-subtle sm:flex">{crumbs}</span>}
        <h1 className="truncate font-medium text-ink">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-6">{children}</main>;
}
