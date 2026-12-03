"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
import { GUIDE_NAV, READY_PAGES } from "@/lib/guide-nav";

export function GuideSidebar() {
  const path = usePathname();
  return (
    <nav aria-label="Guide" className="text-[13px]">
      {GUIDE_NAV.map((section) => (
        <div key={section.title} className="mb-5">
          <p className="px-2 pb-1 text-[12px] font-medium text-ink-tertiary">{section.title}</p>
          <ul>
            {section.pages.map((p) =>
              p.ready ? (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    aria-current={path === p.href ? "page" : undefined}
                    className={cx(
                      "flex h-7 items-center rounded-md px-2 transition-colors duration-150",
                      path === p.href ? "bg-surface-3 text-ink" : "text-ink-subtle hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    {p.title}
                  </Link>
                </li>
              ) : (
                <li key={p.href} className="flex h-7 items-center justify-between px-2 text-ink-tertiary">
                  <span className="truncate">{p.title}</span>
                  <span className="text-[11px]">Soon</span>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function GuidePager() {
  const path = usePathname();
  const i = READY_PAGES.findIndex((p) => p.href === path);
  if (i < 0) return null;
  const prev = READY_PAGES[i - 1];
  const next = READY_PAGES[i + 1];
  return (
    <nav aria-label="Previous and next page" className="mt-12 grid grid-cols-2 gap-3 border-t border-hairline pt-6">
      {prev ? (
        <Link href={prev.href} className="group rounded-lg border border-hairline px-4 py-3 hover:border-hairline-strong hover:bg-surface-2">
          <span className="flex items-center gap-1 text-[12px] text-ink-subtle">
            <ArrowLeft className="size-3" /> Previous
          </span>
          <span className="text-[14px] text-ink">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={next.href} className="group rounded-lg border border-hairline px-4 py-3 text-right hover:border-hairline-strong hover:bg-surface-2">
          <span className="flex items-center justify-end gap-1 text-[12px] text-ink-subtle">
            Next <ArrowRight className="size-3" />
          </span>
          <span className="text-[14px] text-ink">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}
