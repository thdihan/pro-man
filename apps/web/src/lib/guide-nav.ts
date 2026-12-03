/**
 * User guide table of contents (PLAN.md §9). A page with `ready: true` is listed as "Soon"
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
      { href: "/guide/concepts/projects", title: "Projects & prefixes", ready: true },
      { href: "/guide/concepts/slices", title: "Features, slices & reviews", ready: true },
      { href: "/guide/concepts/statuses", title: "Lifecycle statuses", ready: true },
      { href: "/guide/concepts/project-docs", title: "The project-docs folder", ready: true },
      { href: "/guide/concepts/sync", title: "How syncing works", ready: true },
      { href: "/guide/concepts/data", title: "Where data lives", ready: true },
    ],
  },
  {
    title: "Using the app",
    pages: [
      { href: "/guide/app/dashboard", title: "Dashboard & widgets", ready: true },
      { href: "/guide/app/search", title: "Search & shortcuts", ready: true },
      { href: "/guide/app/projects", title: "Creating projects", ready: true },
      { href: "/guide/app/project-page", title: "The project page", ready: true },
      { href: "/guide/app/settings", title: "Project settings", ready: true },
      { href: "/guide/app/manual", title: "Without an agent", ready: true },
      { href: "/guide/app/board", title: "Board & slices", ready: true },
      { href: "/guide/app/sync", title: "Syncing docs", ready: true },
      { href: "/guide/app/docs-reader", title: "Docs reader", ready: true },
      { href: "/guide/app/features", title: "Features & deadlines", ready: true },
      { href: "/guide/app/reviews", title: "Reviews", ready: true },
      { href: "/guide/app/prompts", title: "Prompts", ready: true },
    ],
  },
  {
    title: "Skills",
    pages: [
      { href: "/guide/skills/proman-mcp", title: "proman-mcp", ready: true },
      { href: "/guide/skills/project-mentor", title: "project-mentor", ready: true },
      { href: "/guide/skills/learning-mentor", title: "learning-mentor", ready: true },
    ],
  },
  {
    title: "Reference",
    pages: [
      { href: "/guide/reference/mcp-tools", title: "MCP tools", ready: true },
      { href: "/guide/workflows/idea-to-done", title: "Workflow: idea → done", ready: true },
      { href: "/guide/troubleshooting", title: "Troubleshooting & FAQ", ready: true },
    ],
  },
];

export const READY_PAGES = GUIDE_NAV.flatMap((s) => s.pages.filter((p) => p.ready));
