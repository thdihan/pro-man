"use client";

import { BookOpen, CornerDownLeft, FileText, FolderKanban, Monitor, Moon, Plus, RefreshCw, Search, Sun, type LucideIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { paletteDataAction, syncDocsAction, type PaletteData } from "@/app/actions";
import { READY_PAGES } from "@/lib/guide-nav";
import { NAV } from "./sidebar";
import { cx } from "./ui";

type Command = {
  id: string;
  group: "Actions" | "Go to" | "Projects" | "Slices" | "Guide" | "Theme";
  label: string;
  hint?: string;
  keywords?: string;
  shortcut?: string;
  icon: LucideIcon;
  run: () => void;
};

export const OPEN_PALETTE = "proman:palette";
export const openPalette = () => window.dispatchEvent(new Event(OPEN_PALETTE));

type Theme = "light" | "dark" | "system";

export function applyTheme(theme: Theme) {
  if (theme === "system") {
    localStorage.removeItem("proman.theme");
    delete document.documentElement.dataset.theme;
  } else {
    localStorage.setItem("proman.theme", theme);
    document.documentElement.dataset.theme = theme;
  }
}

const typingIn = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** Every query word must appear in the label, hint or keywords. Labels that start with the query rank first. */
function rank(cmds: Command[], q: string): Command[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return cmds.filter((c) => c.group !== "Slices" && c.group !== "Guide");
  return cmds
    .map((c) => {
      const hay = `${c.label} ${c.hint ?? ""} ${c.keywords ?? ""}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      const label = c.label.toLowerCase();
      const score = label.startsWith(q.toLowerCase()) ? 0 : label.includes(words[0]!) ? 1 : 2;
      return { c, score };
    })
    .filter((x): x is { c: Command; score: number } => x !== null)
    .sort((a, b) => a.score - b.score)
    .slice(0, 40)
    .map((x) => x.c);
}

const GROUP_ORDER: Command["group"][] = ["Actions", "Go to", "Projects", "Slices", "Guide", "Theme"];

export function CommandPalette() {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const path = usePathname();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [data, setData] = useState<PaletteData | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, start] = useTransition();

  const open = useCallback(() => {
    const d = ref.current;
    if (!d || d.open) return;
    setQuery("");
    setActive(0);
    setNotice(null);
    d.showModal();
    start(async () => setData(await paletteDataAction()));
  }, []);
  const close = useCallback(() => ref.current?.close(), []);

  // ⌘K / Ctrl+K anywhere; "/" opens search; "c" new project; "g" then d/p/b/l/r for navigation.
  useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (ref.current?.open) close();
        else open();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typingIn(e.target) || ref.current?.open) return;
      if (e.key === "/") {
        e.preventDefault();
        open();
      } else if (e.key === "c") {
        router.push("/projects/new");
      } else if (e.key === "g") {
        g = Date.now();
      } else if (Date.now() - g < 1000) {
        const to = { d: "/", p: "/projects", b: "/board", l: "/deadlines", r: "/prompts", h: "/guide" }[e.key];
        if (to) router.push(to);
        g = 0;
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE, open);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE, open);
    };
  }, [open, close, router]);

  const projectId = path.match(/^\/projects\/(prj_[a-z0-9]+)/)?.[1];

  const commands = useMemo<Command[]>(() => {
    const go = (href: string) => () => {
      close();
      router.push(href);
    };
    const current = data?.projects.find((p) => p.id === projectId);
    const cmds: Command[] = [
      { id: "new-project", group: "Actions", label: "New project", icon: Plus, shortcut: "C", run: go("/projects/new") },
    ];
    if (current) {
      cmds.push(
        {
          id: "sync",
          group: "Actions",
          label: `Sync docs for ${current.name}`,
          keywords: "refresh reload read files",
          icon: RefreshCw,
          run: () =>
            start(async () => {
              setNotice("Syncing…");
              const r = await syncDocsAction(current.id);
              setNotice(r.ok ? `Synced ${r.result.docs} docs, ${r.result.slices} slices` : r.error);
              router.refresh();
            }),
        },
        { id: "new-slice", group: "Actions", label: `New slice in ${current.prefix}`, icon: Plus, run: go(`/projects/${current.id}/slices/new`) },
        { id: "new-feature", group: "Actions", label: `New feature in ${current.prefix}`, icon: Plus, run: go(`/projects/${current.id}/features/new`) },
        { id: "settings", group: "Actions", label: `${current.name} settings`, keywords: "link folder rename delete", icon: FolderKanban, run: go(`/projects/${current.id}/settings`) },
      );
    }
    const keys: Record<string, string> = { "/": "G D", "/projects": "G P", "/board": "G B", "/deadlines": "G L", "/prompts": "G R" };
    for (const n of NAV) cmds.push({ id: `nav-${n.href}`, group: "Go to", label: n.label, icon: n.icon, shortcut: keys[n.href], run: go(n.href) });
    cmds.push({ id: "nav-guide", group: "Go to", label: "Guide", icon: BookOpen, shortcut: "G H", run: go("/guide") });
    for (const p of data?.projects ?? []) {
      cmds.push({ id: `p-${p.id}`, group: "Projects", label: p.name, hint: p.prefix, keywords: p.status.replace("_", " "), icon: FolderKanban, run: go(`/projects/${p.id}`) });
    }
    for (const s of data?.slices ?? []) {
      cmds.push({ id: `s-${s.projectId}-${s.key}`, group: "Slices", label: `${s.key} ${s.title}`, hint: s.projectName, keywords: s.status.replace("_", " "), icon: FileText, run: go(`/projects/${s.projectId}/slices/${s.key}`) });
    }
    for (const g of READY_PAGES) cmds.push({ id: `g-${g.href}`, group: "Guide", label: g.title, keywords: "help docs guide", icon: BookOpen, run: go(g.href) });
    const theme = (t: Theme) => () => {
      applyTheme(t);
      close();
    };
    cmds.push(
      { id: "t-light", group: "Theme", label: "Light theme", keywords: "appearance mode", icon: Sun, run: theme("light") },
      { id: "t-dark", group: "Theme", label: "Dark theme", keywords: "appearance mode", icon: Moon, run: theme("dark") },
      { id: "t-system", group: "Theme", label: "System theme", keywords: "appearance mode auto", icon: Monitor, run: theme("system") },
    );
    return cmds;
  }, [data, projectId, router, close]);

  const results = useMemo(() => {
    const r = rank(commands, query);
    return query ? r : [...r].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  }, [commands, query]);
  const safeActive = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    list.current?.querySelector(`[data-index="${safeActive}"]`)?.scrollIntoView({ block: "nearest" });
  }, [safeActive]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % Math.max(results.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      results[safeActive]?.run();
    }
  };

  let lastGroup = "";
  return (
    <dialog
      ref={ref}
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="palette mx-auto mt-[12vh] w-[min(560px,calc(100vw-24px))] overflow-hidden rounded-lg border border-hairline-strong bg-surface-2 p-0 text-ink"
    >
      <div className="flex h-12 items-center gap-2.5 border-b border-hairline px-4">
        <Search aria-hidden className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
        <input
          ref={input}
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search projects, slices and the guide, or run a command"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={results[safeActive] ? `palette-${results[safeActive].id}` : undefined}
          aria-label="Search or run a command"
          className="h-full w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-tertiary"
        />
        <kbd className="shrink-0 rounded-xs border border-hairline px-1.5 font-mono text-[11.5px] text-ink-tertiary">Esc</kbd>
      </div>
      <div ref={list} id="palette-list" role="listbox" aria-label="Results" className="max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
        {results.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-ink-subtle">Nothing matches “{query}”.</p>}
        {results.map((c, i) => {
          const header = c.group !== lastGroup;
          lastGroup = c.group;
          const Icon = c.icon;
          return (
            <div key={c.id}>
              {header && <p className="px-2.5 pt-2.5 pb-1 text-[12px] font-medium text-ink-tertiary">{c.group}</p>}
              <div
                id={`palette-${c.id}`}
                role="option"
                aria-selected={i === safeActive}
                data-index={i}
                onMouseMove={() => setActive(i)}
                onClick={() => c.run()}
                className={cx(
                  "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-[13px]",
                  i === safeActive ? "bg-surface-4 text-ink" : "text-ink-muted",
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
                <span className="min-w-0 truncate">{c.label}</span>
                {c.hint && <span className="min-w-0 truncate text-[12px] text-ink-subtle">{c.hint}</span>}
                <span className="ml-auto flex shrink-0 items-center gap-1">
                  {c.shortcut?.split(" ").map((k) => (
                    <kbd key={k} className="rounded-xs border border-hairline px-1 font-mono text-[11.5px] text-ink-tertiary">
                      {k}
                    </kbd>
                  ))}
                  {i === safeActive && !c.shortcut && <CornerDownLeft aria-hidden className="size-3.5 text-ink-subtle" strokeWidth={1.75} />}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {notice && (
        <p role="status" className="border-t border-hairline px-4 py-2 text-[12px] text-ink-subtle">
          {notice}
        </p>
      )}
    </dialog>
  );
}
