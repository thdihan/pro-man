"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { SidebarContent, useNavProjects } from "./sidebar";

/** Below 768px the sidebar is hidden; this button opens it as a drawer. */
export function MobileNav() {
  const projects = useNavProjects();
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();

  useEffect(() => {
    ref.current?.close();
  }, [path]);

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label="Open navigation"
        className="-ml-2 grid size-10 shrink-0 place-items-center rounded-md text-ink-subtle hover:bg-surface-2 hover:text-ink md:hidden"
      >
        <Menu className="size-4" strokeWidth={1.75} />
      </button>
      <dialog
        ref={ref}
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="mobile-drawer m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-hairline bg-surface-1 p-0 text-ink"
      >
        <div className="relative flex h-full flex-col">
          <SidebarContent projects={projects} />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close navigation"
            className="absolute top-1 right-1 grid size-10 place-items-center rounded-md text-ink-subtle hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </dialog>
    </>
  );
}
