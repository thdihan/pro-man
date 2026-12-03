"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

export function ProjectTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/projects/${id}`;
  const tabs = [
    { href: base, label: "Overview", on: path === base },
    { href: `${base}/board`, label: "Board", on: path.startsWith(`${base}/board`) || path.startsWith(`${base}/slices`) },
    { href: `${base}/features`, label: "Features", on: path.startsWith(`${base}/features`) },
    { href: `${base}/docs`, label: "Docs", on: path.startsWith(`${base}/docs`) },
    { href: `${base}/settings`, label: "Settings", on: path.startsWith(`${base}/settings`) },
  ];
  return (
    <nav aria-label="Project sections" className="flex h-10 items-end gap-4 border-b border-hairline px-4 md:px-6">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={cx(
            "-mb-px border-b-2 pb-2 text-[13px] transition-colors duration-150",
            t.on ? "border-primary text-ink" : "border-transparent text-ink-subtle hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
