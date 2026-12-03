"use client";

import type { ProjectStatus } from "@proman/core";
import { BookOpen, CalendarClock, FolderKanban, KanbanSquare, LayoutDashboard, MessageSquareText, Search } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { StatusDot } from "./status";
import { cx } from "./ui";

export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/board", label: "Board", icon: KanbanSquare },
  { href: "/deadlines", label: "Deadlines", icon: CalendarClock },
  { href: "/prompts", label: "Prompts", icon: MessageSquareText },
];


type SidebarProject = { id: string; name: string; prefix: string; status: ProjectStatus };

const NavContext = createContext<SidebarProject[]>([]);

/** Makes the recent-project list available to the mobile drawer, which lives in each page header. */
export function NavProvider({ projects, children }: { projects: SidebarProject[]; children: ReactNode }) {
  return <NavContext.Provider value={projects}>{children}</NavContext.Provider>;
}

export function useNavProjects() {
  return useContext(NavContext);
}

const item = (on: boolean) =>
  cx(
    "flex h-10 items-center gap-2.5 rounded-md px-2 text-[14px] transition-colors duration-150 md:h-8 md:text-[13px]",
    on ? "bg-surface-3 text-ink" : "text-ink-subtle hover:bg-surface-2 hover:text-ink",
  );

/** Logo, main nav, recent projects and the guide link: shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ projects }: { projects: SidebarProject[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-2 px-4">
        <span aria-hidden className="grid size-5 place-items-center rounded-xs bg-primary font-mono text-[11px] font-semibold text-on-primary">
          P
        </span>
        <span className="text-[14px] font-semibold tracking-tight">ProMan</span>
      </div>
      <div className="px-2">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("proman:palette"))}
          className="flex h-10 w-full items-center gap-2.5 rounded-md border border-hairline bg-surface-2 px-2 text-[14px] md:h-8 md:text-[13px] text-ink-subtle transition-colors duration-150 hover:border-hairline-strong hover:text-ink"
        >
          <Search className="size-4" strokeWidth={1.75} />
          Search
          <kbd className="ml-auto hidden rounded-xs border border-hairline px-1 font-mono text-[11.5px] text-ink-tertiary md:inline">⌘K</kbd>
        </button>
      </div>

      <nav aria-label="Main" className="flex flex-col gap-px px-2 pt-2">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={item(active(href))}>
            <Icon className="size-4" strokeWidth={1.75} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-6 flex min-h-0 flex-1 flex-col px-2">
        <p className="px-2 pb-1 text-[12px] font-medium text-ink-tertiary">Recent projects</p>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {projects.length === 0 && <li className="px-2 py-1 text-[13px] text-ink-tertiary">None yet</li>}
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                aria-current={path.startsWith(`/projects/${p.id}`) ? "page" : undefined}
                className={item(path.startsWith(`/projects/${p.id}`))}
              >
                <StatusDot status={p.status} />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto font-mono text-[11.5px] text-ink-tertiary">{p.prefix}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-hairline p-2">
        <Link href="/guide" aria-current={path.startsWith("/guide") ? "page" : undefined} className={item(path.startsWith("/guide"))}>
          <BookOpen className="size-4" strokeWidth={1.75} />
          Guide
        </Link>
      </div>
    </>
  );
}

export function Sidebar({ projects }: { projects: SidebarProject[] }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-hairline bg-surface-1 md:flex">
      <SidebarContent projects={projects} />
    </aside>
  );
}
