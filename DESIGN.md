---
version: 0.1
name: ProMan
description: "Calm, dense, dark-first dashboard for a developer's projects. Derived from the Linear-style analysis in design/awesome-design-md/linear.app/DESIGN.md and adapted from a marketing site to an app: sidebar shell, data widgets, status chips, Markdown reader. Near-black canvas, four-step surface ladder with hairline borders, one lavender-blue accent used scarcely, a restrained status palette that carries meaning — never decoration."

colors:
  # dark (default)
  canvas: "#08090a"
  surface-1: "#0f1011"
  surface-2: "#141516"
  surface-3: "#18191a"
  surface-4: "#1c1d1f"
  hairline: "#23252a"
  hairline-strong: "#34343a"
  ink: "#f7f8f8"
  ink-muted: "#d0d6e0"
  ink-subtle: "#8a8f98"
  ink-tertiary: "#7a7f87"   # ≥4.5:1 on canvas; it carries text
  primary: "#5e6ad2"
  primary-hover: "#828fff"
  on-primary: "#ffffff"
  focus-ring: "rgba(94,106,210,0.5)"
  # semantic / status (chip text on a 14% tint of itself: each passes 4.5:1)
  status-idea: "#8a8f98"
  status-planning: "#a78bfa"
  status-ready: "#4cb3d4"
  status-in-development: "#f2c94c"
  status-in-review: "#f2994a"
  status-done: "#4cb782"
  status-maintenance: "#8b93ee"
  status-on-hold: "#868690"
  status-archived: "#868690"
  danger: "#eb5757"
  warning: "#f2994a"
  success: "#4cb782"

colors-light:
  canvas: "#fbfbfc"
  surface-1: "#ffffff"
  surface-2: "#f5f6f7"
  surface-3: "#eff0f2"
  surface-4: "#e8e9ec"
  hairline: "#e6e7ea"
  hairline-strong: "#d6d8dc"
  ink: "#0f1011"
  ink-muted: "#3c4149"
  ink-subtle: "#5a5e66"
  ink-tertiary: "#6f737a"
  primary: "#5e6ad2"
  primary-hover: "#4f5bc4"
  # light status hues are darker so chip text keeps 4.5:1
  status-idea: "#5f636b"
  status-planning: "#6247d0"
  status-ready: "#1a6f86"
  status-in-development: "#7a6000"
  status-in-review: "#9a520c"
  status-done: "#18704a"
  status-maintenance: "#4f5bc4"
  status-on-hold: "#5f636b"
  status-archived: "#5f636b"
  danger: "#b83535"
  warning: "#9a520c"
  success: "#18704a"

typography:
  fontSans: "Inter, -apple-system, system-ui, Segoe UI, Roboto, sans-serif"
  fontMono: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
  page-title:   { size: 20px, weight: 600, lineHeight: 1.3, tracking: -0.3px }
  section-title:{ size: 15px, weight: 600, lineHeight: 1.4, tracking: -0.1px }
  widget-title: { size: 13px, weight: 500, lineHeight: 1.4, tracking: 0 }
  body:         { size: 14px, weight: 400, lineHeight: 1.5, tracking: 0 }
  body-sm:      { size: 13px, weight: 400, lineHeight: 1.5, tracking: 0 }
  caption:      { size: 12px, weight: 400, lineHeight: 1.4, tracking: 0 }
  metric:       { size: 28px, weight: 600, lineHeight: 1.1, tracking: -0.6px, numeric: tabular-nums }
  mono-id:      { size: 12px, weight: 500, family: fontMono }   # TODO-12, prj_…
  doc-h1:       { size: 28px, weight: 600, lineHeight: 1.2, tracking: -0.6px }
  doc-body:     { size: 15px, weight: 400, lineHeight: 1.7, maxWidth: 72ch }

spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 24px, xl: 32px, xxl: 48px }
rounded: { xs: 4px, sm: 6px, md: 8px, lg: 12px, pill: 9999px }

layout:
  sidebar-width: 240px
  sidebar-collapsed: 56px
  topbar-height: 48px
  content-max: 1440px
  dashboard-grid: { columns: 12, rowHeight: 80px, gap: 12px }
---

## Overview

ProMan is a working tool, not a showcase. The interface should feel like a quiet instrument panel: dense enough to read the state of every project at a glance, calm enough to sit open all day. Hierarchy comes from the **surface ladder + hairlines**, not shadows or color. The lavender accent marks *the one thing to act on* (primary button, focus, selected nav item). Status colors carry lifecycle meaning and appear only inside status chips, progress bars and chart series.

Dark is the default; light theme uses the `colors-light` set with the same structure.

## App shell

- **Sidebar** (`surface-1`, right hairline): logo, Search (⌘K) button, nav (Dashboard, Projects, Board, Deadlines, Prompts), recent projects with status dot, Guide at the bottom. Selected item = `surface-3` background + `ink`; others `ink-subtle`. Below 768px it becomes a left drawer (`<dialog>`, 288px, 40px rows) opened from a menu button in the top bar.
- **Top bar** (48px, solid `canvas`, bottom hairline): menu button (mobile), breadcrumb (hidden below 640px), title, page actions. Icon-only Sync below 640px.
- **Content**: `canvas` background, 24px padding, max 1440px.

## Components

- **Widget card** — `surface-1`, 1px `hairline`, `rounded.lg`, header row (widget-title in `ink-subtle`, optional action menu), body padding 16px. Draggable handle appears on hover in edit mode only. Edit mode shows a dashed `hairline-strong` outline and resize corners.
- **Metric tile** — widget card with `metric` number, caption label, optional delta in `success`/`danger`. Never put an icon tile above the number.
- **Status chip** — `rounded.pill`, 2px 8px, caption weight 500, 6px dot + label, text = status color, background = status color at 12% alpha. One chip per entity.
- **ID token** — `mono-id`, `ink-subtle`, `surface-2` background, `rounded.xs`, 1px 6px.
- **List / table row** — 36px height, bottom hairline, hover `surface-2`, selected `surface-3`. Columns: ID · title · status chip · priority icon · due · updated.
- **Priority** — icon bars (low/med/high) in `ink-subtle`; `urgent` in `danger`.
- **Deadline** — relative date ("in 3d"); overdue in `danger`, ≤3 days in `warning`.
- **Progress bar** — 4px, track `surface-3`, fill status color.
- **Buttons** — primary (`primary`/`on-primary`), secondary (`surface-2` + hairline), ghost (transparent, `ink-subtle` → `ink` on hover), danger (`danger` text + 40% `danger` border, 10% tint on hover; destructive confirms only). 32px height, `rounded.md`, 0 12px padding.
- **Inputs** — `surface-1`, hairline, `rounded.md`, 32px; focus = 2px `focus-ring`.
- **Kanban column** (project lifecycle board) — header: status chip + count; cards `surface-1`, `rounded.md`, 12px padding.
- **Markdown reader** — `doc-*` typography, 72ch measure, left doc-tree (file list from `project-docs/`), right "On this page" outline; code blocks `surface-2` + mono; "Synced 2m ago · Sync" in header.
- **Empty states** — one line of `ink-subtle` copy + one action. No illustrations.
- **Command palette** — `<dialog>` 560px wide at 12vh, `surface-2`, `hairline-strong`, popover shadow; 48px search row, grouped results (group label caption in `ink-tertiary`), 36px rows, active row `surface-4`, shortcut keys as mono kbd tokens. Groups: Actions, Go to, Projects, Slices, Guide, Theme.
- **Text floor** — nothing that carries meaning below 12px (mono IDs 11.5px); prose capped at 62ch.

## Charts

Follow status colors for series tied to lifecycle; otherwise use `primary` then `ink-subtle`. Hairline gridlines, no chart borders, tabular numbers, tooltips on `surface-3`.

## Motion

120–180ms ease-out for hover/press/panel; layout transitions on widget move only. Respect `prefers-reduced-motion`.

## Do

- Keep the accent scarce: one primary action per view.
- Use the surface ladder in order; don't skip levels.
- Prefer text + chip over icons; keep numbers tabular.
- Keyboard first: ⌘K palette, `c` new project, `g d` dashboard, `/` search.

## Don't

- No gradients, glows, glassmorphism, or nested cards.
- No colored backgrounds on whole cards; status color lives in chips/bars only.
- No pill-shaped primary buttons; no drop shadows on dark (allowed only for popovers: `0 8px 24px rgba(0,0,0,.4)`).
- No pure `#000` canvas.

## Accessibility

Body text ≥ 4.5:1 contrast (ink-subtle on canvas passes for ≥13px); never convey status by color alone (chip always has a label); visible focus ring on every interactive element; hit targets ≥ 32px (≥ 44px on touch).
