/**
 * User guide table of contents (PLAN.md §9). A page with `ready: false` is listed as "Soon"
 * until its page.mdx exists — flip it to true in the same commit that adds the page.
 */
export type GuidePage = { href: string; title: string; ready: boolean };
export type GuideSection = { title: string; pages: GuidePage[] };

export const GUIDE_NAV: GuideSection[] = [
  {
    title: "Getting started",
    pages: [
      { href: "/guide", title: "What is ProMan?", ready: true },
      { href: "/guide/install", title: "Install & run", ready: true },
      { href: "/guide/connect-mcp", title: "Connect your agent", ready: true },
      { href: "/guide/install-skills", title: "Install the skills", ready: true },
      { href: "/guide/first-project", title: "Your first project", ready: true },
    ],
  },
  {
    title: "Concepts",
    pages: [
      { href: "/guide/concepts/projects", title: "Projects, prefixes & feature IDs", ready: false },
      { href: "/guide/concepts/statuses", title: "Lifecycle statuses", ready: false },
      { href: "/guide/concepts/project-docs", title: "The project-docs folder", ready: false },
      { href: "/guide/concepts/sync", title: "How syncing works", ready: false },
      { href: "/guide/concepts/data", title: "Where data lives", ready: false },
    ],
  },
  {
    title: "Using the app",
    pages: [
      { href: "/guide/app/dashboard", title: "Dashboard & widgets", ready: false },
      { href: "/guide/app/projects", title: "Creating projects", ready: false },
      { href: "/guide/app/project-page", title: "The project page", ready: false },
      { href: "/guide/app/sync", title: "Syncing docs", ready: false },
      { href: "/guide/app/docs-reader", title: "Docs reader", ready: false },
      { href: "/guide/app/features", title: "Features & deadlines", ready: false },
    ],
  },
  {
    title: "Skills",
    pages: [
      { href: "/guide/skills/proman-mcp", title: "proman-mcp", ready: false },
      { href: "/guide/skills/project-mentor", title: "project-mentor", ready: false },
      { href: "/guide/skills/learning-mentor", title: "learning-mentor", ready: false },
    ],
  },
  {
    title: "Reference",
    pages: [
      { href: "/guide/reference/mcp-tools", title: "MCP tools", ready: false },
      { href: "/guide/workflows/idea-to-done", title: "Workflow: idea → done", ready: false },
      { href: "/guide/troubleshooting", title: "Troubleshooting & FAQ", ready: false },
    ],
  },
];

export const READY_PAGES = GUIDE_NAV.flatMap((s) => s.pages.filter((p) => p.ready));
