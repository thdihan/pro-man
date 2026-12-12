/**
 * Guide diagrams as inline SVG. Colors come from theme tokens so they follow light/dark.
 * Convention: solid accent outline = part of ProMan; dashed outline = yours (browser, agent, repo).
 */
import type { ReactNode } from "react";

const C = {
  ink: "var(--ink)",
  muted: "var(--ink-muted)",
  subtle: "var(--ink-subtle)",
  line: "var(--ink-tertiary)",
  surface: "var(--surface-2)",
  canvas: "var(--surface-1)",
  hair: "var(--hairline-strong)",
  accent: "color-mix(in srgb, var(--primary) 70%, var(--hairline-strong))",
  font: "var(--font-sans)",
  mono: "var(--font-mono)",
};

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,1 L9,5 L0,9 z" fill={C.line} />
      </marker>
    </defs>
  );
}

type BoxProps = { x: number; y: number; w: number; h: number; title: string; sub?: string; mine?: boolean; mono?: boolean };

function Box({ x, y, w, h, title, sub, mine = false, mono = false }: BoxProps) {
  const cx = x + w / 2;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        fill={mine ? C.canvas : C.surface}
        stroke={mine ? C.hair : C.accent}
        strokeWidth={mine ? 1 : 1.25}
        strokeDasharray={mine ? "4 3" : undefined}
      />
      <text x={cx} y={sub ? y + h / 2 - 4 : y + h / 2 + 4.5} textAnchor="middle" fill={C.ink} fontSize={13} fontWeight={600} fontFamily={C.font}>
        {title}
      </text>
      {sub && (
        <text x={cx} y={y + h / 2 + 13} textAnchor="middle" fill={C.subtle} fontSize={12} fontFamily={mono ? C.mono : C.font}>
          {sub}
        </text>
      )}
    </g>
  );
}

function Arrow({ d, marker, dashed }: { d: string; marker: string; dashed?: boolean }) {
  return <path d={d} fill="none" stroke={C.line} strokeWidth={1.25} strokeDasharray={dashed ? "4 3" : undefined} markerEnd={`url(#${marker})`} />;
}

function Label({ x, y, children, anchor = "middle", mono }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; mono?: boolean }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={C.subtle} fontSize={12} fontFamily={mono ? C.mono : C.font}>
      {children}
    </text>
  );
}

function Legend({ x, y }: { x: number; y: number }) {
  return (
    <g fontFamily={C.font} fontSize={12} fill={C.subtle}>
      <rect x={x} y={y} width={18} height={11} rx={3} fill={C.surface} stroke={C.accent} strokeWidth={1.25} />
      <text x={x + 24} y={y + 9.5}>ProMan</text>
      <rect x={x + 80} y={y} width={18} height={11} rx={3} fill={C.canvas} stroke={C.hair} strokeDasharray="4 3" />
      <text x={x + 104} y={y + 9.5}>Yours</text>
    </g>
  );
}

function Svg({ w, h, title, desc, children }: { w: number; h: number; title: string; desc: string; children: ReactNode }) {
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={`${id}-t ${id}-d`}>
      <title id={`${id}-t`}>{title}</title>
      <desc id={`${id}-d`}>{desc}</desc>
      {children}
    </svg>
  );
}

/* ---------------------------------------------------------------- */

export function ArchitectureDiagram() {
  const m = "arch-arrow";
  return (
    <Svg
      w={830}
      h={420}
      title="ProMan architecture"
      desc="You use the web app in a browser; your AI agent talks to the ProMan MCP server over HTTP. Both go through the ProMan API, a Python FastAPI service that stores data in a local SQLite file and reads Markdown from your repo's project-docs folder. The agent writes those Markdown files. In Docker, the web app and the API run as two containers."
    >
      <Defs id={m} />
      <Legend x={650} y={8} />

      <Box x={20} y={40} w={170} h={64} title="You" sub="browser" mine />
      <Box x={20} y={250} w={170} h={64} title="AI agent" sub="Claude Code · Antigravity" mine />
      <Box x={250} y={40} w={180} h={64} title="Web app" sub="Next.js · :4317" />
      <Box x={250} y={250} w={180} h={64} title="MCP server" sub=":4318/mcp · proman_*" />
      <Box x={490} y={150} w={150} h={64} title="ProMan API" sub="FastAPI · sync" />
      <Box x={668} y={150} w={150} h={64} title="SQLite" sub="~/.proman/proman.db" mono />
      <Box x={668} y={300} w={150} h={64} title="Your repo" sub="project-docs/" mine mono />

      <Arrow d="M190,72 H246" marker={m} />
      <Label x={218} y={64}>uses</Label>
      <Arrow d="M190,282 H246" marker={m} />
      <Label x={218} y={274}>calls</Label>

      <Arrow d="M430,72 H565 V146" marker={m} />
      <Arrow d="M430,282 H565 V218" marker={m} />
      <Arrow d="M640,182 H664" marker={m} />
      <Arrow d="M640,204 H652 V332 H664" marker={m} />
      <Label x={646} y={270} anchor="end">reads Markdown</Label>

      <Arrow d="M105,314 V396 H743 V368" marker={m} dashed />
      <Label x={420} y={389}>writes docs (project-mentor skill)</Label>

      <g fontFamily={C.font} fontSize={12} fill={C.subtle}>
        <text x={105} y={340} textAnchor="middle">+ skills: proman-mcp,</text>
        <text x={105} y={354} textAnchor="middle">project-mentor</text>
      </g>
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

export function ConnectSequenceDiagram() {
  const m = "seq-arrow";
  const lanes = [
    { x: 90, title: "You", mine: true },
    { x: 300, title: "AI agent", mine: true },
    { x: 530, title: "ProMan MCP", mine: false },
    { x: 740, title: "Your repo", mine: true },
  ];
  const [YOU, AGENT, MCP, REPO] = lanes.map((l) => l.x) as [number, number, number, number];
  const msgs: { from: number; to: number; text: string; ret?: boolean; mono?: boolean }[] = [
    { from: YOU, to: AGENT, text: "/proman-mcp check initial setup", mono: true },
    { from: AGENT, to: MCP, text: "proman_health", mono: true },
    { from: MCP, to: AGENT, text: "ok · version · tools", ret: true },
    { from: AGENT, to: REPO, text: "read .proman.json (if any)" },
    { from: AGENT, to: MCP, text: "proman_get_project / list_projects", mono: true },
    { from: AGENT, to: MCP, text: "proman_link_project(project, path)", mono: true },
    { from: MCP, to: AGENT, text: "manifest", ret: true },
    { from: AGENT, to: REPO, text: "write project-docs/.proman.json" },
    { from: AGENT, to: MCP, text: "proman_verify_link", mono: true },
    { from: MCP, to: REPO, text: "check folder, README, features/" },
    { from: MCP, to: AGENT, text: "checklist ✓ / ⚠", ret: true },
    { from: AGENT, to: YOU, text: "“Ready.” + checklist", ret: true },
  ];
  const top = 100;
  const step = 36;
  const bottom = top + (msgs.length - 1) * step + 24;

  return (
    <Svg
      w={830}
      h={bottom + 10}
      title="Connect handshake"
      desc="Sequence of calls when you ask your agent to check the initial setup: health check, find the project, link the folder, write the manifest file, verify, and report a checklist."
    >
      <Defs id={m} />
      {lanes.map((l) => (
        <g key={l.title}>
          <Box x={l.x - 75} y={16} w={150} h={40} title={l.title} mine={l.mine} />
          <line x1={l.x} y1={56} x2={l.x} y2={bottom} stroke={C.hair} strokeDasharray="2 4" />
        </g>
      ))}
      {msgs.map((msg, i) => {
        const y = top + i * step;
        const dir = msg.to > msg.from ? 1 : -1;
        return (
          <g key={i}>
            <Arrow d={`M${msg.from + dir * 4},${y} H${msg.to - dir * 6}`} marker={m} dashed={msg.ret} />
            <Label x={(msg.from + msg.to) / 2} y={y - 7} mono={msg.mono}>
              {`${i + 1}. `}
              {msg.text}
            </Label>
          </g>
        );
      })}
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

const LIFECYCLE = [
  { id: "idea", label: "Idea", color: "var(--color-st-idea)" },
  { id: "planning", label: "Planning", color: "var(--color-st-planning)" },
  { id: "ready", label: "Ready for dev", color: "var(--color-st-ready)" },
  { id: "in_development", label: "In development", color: "var(--color-st-in-development)" },
  { id: "in_review", label: "In review", color: "var(--color-st-in-review)" },
  { id: "done", label: "Done", color: "var(--color-st-done)" },
  { id: "maintenance", label: "Maintenance", color: "var(--color-st-maintenance)" },
];

function StateChip({ x, y, w, label, color }: { x: number; y: number; w: number; label: string; color: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={32} rx={16} fill={`color-mix(in srgb, ${color} 14%, transparent)`} stroke={`color-mix(in srgb, ${color} 45%, transparent)`} />
      <circle cx={x + 14} cy={y + 16} r={3} fill={color} />
      <text x={x + 24} y={y + 20.5} fill={color} fontSize={12} fontWeight={600} fontFamily={C.font}>
        {label}
      </text>
    </g>
  );
}

export function LifecycleDiagram() {
  const m = "life-arrow";
  const gap = 22;
  const y = 70;
  const widths = LIFECYCLE.map((s) => Math.round(s.label.length * 6.9 + 36));
  const xs = widths.map((_, i) => 10 + widths.slice(0, i).reduce((a, b) => a + b + gap, 0));
  const w = (i: number) => widths[i]!;
  const devX = xs[3]! + w(3) / 2;
  const reviewX = xs[4]! + w(4) / 2;
  return (
    <Svg
      w={830}
      h={210}
      title="Project lifecycle"
      desc="Projects move from Idea to Planning, Ready for development, In development, In review, Done and Maintenance. In review can go back to In development. On hold and Archived can be reached from any status."
    >
      <Defs id={m} />
      {LIFECYCLE.map((s, i) => (
        <g key={s.id}>
          <StateChip x={xs[i]!} y={y} w={w(i)} label={s.label} color={s.color} />
          {i < LIFECYCLE.length - 1 && <Arrow d={`M${xs[i]! + w(i) + 1},${y + 16} H${xs[i + 1]! - 2}`} marker={m} />}
        </g>
      ))}
      <Arrow d={`M${reviewX},${y - 2} C${reviewX},${y - 40} ${devX},${y - 40} ${devX},${y - 4}`} marker={m} dashed />
      <Label x={(devX + reviewX) / 2} y={y - 36}>changes needed</Label>

      <line x1={12} y1={136} x2={818} y2={136} stroke={C.hair} strokeDasharray="2 4" />
      <Label x={12} y={160} anchor="start">From any status (side states):</Label>
      <StateChip x={210} y={146} w={88} label="On hold" color="var(--color-st-on-hold)" />
      <StateChip x={312} y={146} w={94} label="Archived" color="var(--color-st-archived)" />
      <Label x={424} y={166} anchor="start">On hold remembers the previous status so you can resume.</Label>
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

export function SyncFlowDiagram() {
  const m = "sync-arrow";
  const files = ["project-docs/", "  README.md", "  features/", "    task-lists.md", "  slices/", "    TODO-3-reorder.md"];
  return (
    <Svg
      w={830}
      h={250}
      title="Docs sync"
      desc="The Sync docs button or the proman_sync_docs tool reads every Markdown file in project-docs. All files become readable docs with README.md as the project overview; files in features/ become features, and files in slices/ with an id in their front-matter become slice cards on the board. All of it appears in the app."
    >
      <Defs id={m} />
      <g>
        <rect x={12} y={50} width={200} height={170} rx={8} fill={C.canvas} stroke={C.hair} strokeDasharray="4 3" />
        <text x={28} y={74} fill={C.ink} fontSize={13} fontWeight={600} fontFamily={C.font}>
          Your repo
        </text>
        {files.map((f, i) => (
          <text key={f} x={28} y={100 + i * 19} fill={i === 0 ? C.muted : C.subtle} fontSize={11.5} fontFamily={C.mono} xmlSpace="preserve">
            {f}
          </text>
        ))}
      </g>

      <Box x={265} y={4} w={180} h={40} title="Sync docs button" />
      <Label x={355} y={62} mono>or proman_sync_docs</Label>
      <Arrow d="M355,68 V100" marker={m} />
      <Box x={270} y={104} w={170} h={60} title="Sync" sub="parse front-matter · hash" />
      <Arrow d="M212,134 H266" marker={m} />

      <Box x={490} y={60} w={160} h={56} title="Docs" sub="README.md = overview" />
      <Box x={490} y={156} w={160} h={56} title="Features & slices" sub="features/ · slices/" />
      <Arrow d="M440,134 H462 V88 H486" marker={m} />
      <Arrow d="M440,134 H462 V184 H486" marker={m} />

      <Box x={680} y={104} w={146} h={60} title="App" sub="Board, docs, dashboard" />
      <Arrow d="M650,88 H664 V128 H676" marker={m} />
      <Arrow d="M650,184 H664 V140 H676" marker={m} />
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

export function SliceWorkflowDiagram() {
  const m = "flow-arrow";
  const steps = [
    { title: "Write docs", sub: "project-mentor", file: "features/*.md", mine: false },
    { title: "Plan slices", sub: "project-mentor", file: "slices/ + plan", mine: false },
    { title: "Build", sub: "you", file: "your commits", mine: true },
    { title: "Review", sub: "project-mentor", file: "reviews/*.md", mine: false },
    { title: "Push", sub: "you", file: "git push", mine: true },
  ];
  const x = (i: number) => 10 + i * 170;
  return (
    <Svg
      w={830}
      h={250}
      title="Slice workflow"
      desc="project-mentor writes the docs and plans slices. You build each slice and commit it. project-mentor reviews it and writes a review file; if changes are requested you go back to building, otherwise you push. When you're stuck while building, learning-mentor helps with hints and examples, then hands back."
    >
      <Defs id={m} />
      <Arrow d={`M${x(3) + 70},40 V18 H${x(2) + 70} V36`} marker={m} />
      <Label x={(x(2) + x(3)) / 2 + 70} y={12}>changes requested</Label>
      {steps.map((s, i) => (
        <g key={s.title}>
          <Box x={x(i)} y={40} w={140} h={56} title={s.title} sub={s.sub} mine={s.mine} mono={!s.mine} />
          <Label x={x(i) + 70} y={118} mono>
            {s.file}
          </Label>
          {i < steps.length - 1 && <Arrow d={`M${x(i) + 140},68 H${x(i + 1) - 4}`} marker={m} />}
        </g>
      ))}
      <Box x={x(2)} y={176} w={140} h={50} title="learning-mentor" sub="hints, not answers" />
      <Arrow d={`M${x(2) + 55},126 V172`} marker={m} dashed />
      <Arrow d={`M${x(2) + 85},176 V130`} marker={m} dashed />
      <Label x={x(2) + 50} y={154} anchor="end">stuck?</Label>
      <Label x={x(2) + 92} y={154} anchor="start">back to the slice</Label>
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

export function SkillsDiagram() {
  const m = "skills-arrow";
  const skills = [
    { title: "proman-mcp", sub: "tools & conventions" },
    { title: "project-mentor", sub: "docs, slices, reviews" },
    { title: "learning-mentor", sub: "hints, not answers" },
  ];
  return (
    <Svg
      w={830}
      h={290}
      title="Skills, agent and MCP"
      desc="You type a prompt into your agent. The agent loads three skills. proman-mcp tells it which ProMan MCP tool to call; the MCP server reads and writes the ProMan database that the web app shows. project-mentor writes docs, slices and reviews as Markdown in your repo's project-docs folder, and ProMan reads that folder when you sync. Every skill works without ProMan."
    >
      <Defs id={m} />
      <Box x={10} y={118} w={110} h={52} title="You" sub="a prompt" mine />
      <Arrow d="M120,144 H176" marker={m} />

      <rect x={180} y={20} width={220} height={250} rx={10} fill={C.canvas} stroke={C.hair} strokeDasharray="4 3" />
      <text x={290} y={44} textAnchor="middle" fill={C.ink} fontSize={13} fontWeight={600} fontFamily={C.font}>
        Your agent
      </text>
      <text x={290} y={60} textAnchor="middle" fill={C.subtle} fontSize={12} fontFamily={C.font}>
        Claude Code, Codex, …
      </text>
      {skills.map((s, i) => (
        <Box key={s.title} x={200} y={76 + i * 62} w={180} h={48} title={s.title} sub={s.sub} />
      ))}

      <Box x={470} y={74} w={160} h={52} title="MCP server" sub="HTTP · proman_*" mono />
      <Arrow d="M380,100 H466" marker={m} />
      <Label x={423} y={92}>calls</Label>

      <Box x={680} y={74} w={140} h={52} title="ProMan" sub="app + database" />
      <Arrow d="M630,100 H676" marker={m} />

      <Box x={470} y={196} w={160} h={52} title="Your repo" sub="project-docs/*.md" mine mono />
      <Arrow d="M380,162 C430,162 420,222 466,222" marker={m} />
      <Label x={432} y={262}>writes Markdown</Label>
      <Arrow d="M630,222 H750 V130" marker={m} />
      <Label x={690} y={214}>sync reads</Label>

      <Legend x={10} y={270} />
    </Svg>
  );
}

/* ---------------------------------------------------------------- */

export function TwoWaysDiagram() {
  const m = "two-ways-arrow";
  return (
    <Svg
      w={760}
      h={250}
      title="Two ways to work"
      desc="You can work through your agent, whose skills call the MCP server and write Markdown, or through the ProMan app's forms: Settings, New feature, New slice and the doc editor. Both write project-docs in your repo. ProMan reads that folder when you sync and shows it on the board, features and docs pages."
    >
      <Defs id={m} />
      <Box x={10} y={98} w={100} h={52} title="You" mine />
      <Box x={180} y={30} w={190} h={56} title="Your agent + skills" sub="prompts, MCP tools" mine />
      <Box x={180} y={162} w={190} h={56} title="ProMan app" sub="Settings, forms, editor" />
      <Arrow d="M110,116 C140,116 145,58 176,58" marker={m} />
      <Arrow d="M110,132 C140,132 145,190 176,190" marker={m} />
      <Box x={440} y={96} w={150} h={56} title="Your repo" sub="project-docs/*.md" mine mono />
      <Arrow d="M370,58 C405,58 405,112 436,112" marker={m} />
      <Arrow d="M370,190 C405,190 405,136 436,136" marker={m} />
      <Label x={405} y={50}>writes</Label>
      <Label x={405} y={210}>writes</Label>
      <Box x={640} y={96} w={110} h={56} title="ProMan" sub="board, docs" />
      <Arrow d="M590,124 H636" marker={m} />
      <Label x={613} y={116}>sync</Label>
      <Legend x={10} y={232} />
    </Svg>
  );
}
