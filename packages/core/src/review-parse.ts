import type { CommentSeverity } from "./constants.ts";

/** One checklist item in a review file. `line` is the 0-based line in the raw file. */
export type ReviewComment = {
  index: number;
  line: number;
  done: boolean;
  severity: CommentSeverity;
  location: string | null;
  text: string;
};

export type CommentCounts = { total: number; open: number; mustOpen: number; shouldOpen: number; nitOpen: number };

const ITEM = /^(\s*[-*]\s+)\[( |x|X)\](\s+.*)?$/;
const SEVERITY = /^\*\*(must|should|nit)\*\*\s*/i;
const LOCATION = /^`([^`]+)`\s*/;

/**
 * Reads the checklist items of a review file. Only items under "## Comments" count when that
 * section exists; otherwise every checklist item in the body does. Items without a severity are
 * treated as `should`. Indented lines that follow an item are part of it.
 */
export function parseReviewComments(raw: string): ReviewComment[] {
  const lines = raw.split(/\r?\n/);
  let start = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
    if (end > 0) start = end + 1;
  }
  const hasSection = lines.slice(start).some((l) => /^##\s+comments\s*$/i.test(l));
  const out: ReviewComment[] = [];
  let inSection = !hasSection;
  let fence = false;
  let current: ReviewComment | null = null;

  for (let i = start; i < lines.length; i++) {
    const l = lines[i]!;
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) {
      if (current && /^\s{2,}/.test(l)) current.text += `\n${l.trim()}`;
      continue;
    }
    const heading = l.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      current = null;
      if (hasSection && heading[1]!.length <= 2) inSection = /^comments\s*$/i.test(heading[2]!.trim());
      continue;
    }
    if (!inSection) continue;
    const m = l.match(ITEM);
    if (m) {
      let rest = (m[3] ?? "").trim();
      let severity: CommentSeverity = "should";
      const sev = rest.match(SEVERITY);
      if (sev) {
        severity = sev[1]!.toLowerCase() as CommentSeverity;
        rest = rest.slice(sev[0].length);
      }
      let location: string | null = null;
      const loc = rest.match(LOCATION);
      if (loc) {
        location = loc[1]!;
        rest = rest.slice(loc[0].length);
      }
      rest = rest.replace(/^[:—–-]\s*/, "");
      current = { index: out.length, line: i, done: m[2] !== " ", severity, location, text: rest };
      out.push(current);
      continue;
    }
    if (current && l.trim() && /^\s{2,}/.test(l) && !/^\s*[-*]\s/.test(l)) current.text += `\n${l.trim()}`;
    else if (current && l.trim()) current = null;
  }
  return out;
}

export function countComments(comments: ReviewComment[]): CommentCounts {
  const open = comments.filter((c) => !c.done);
  return {
    total: comments.length,
    open: open.length,
    mustOpen: open.filter((c) => c.severity === "must").length,
    shouldOpen: open.filter((c) => c.severity === "should").length,
    nitOpen: open.filter((c) => c.severity === "nit").length,
  };
}

/** Text under "## Summary", if any. */
export function reviewSummary(body: string): string | null {
  const m = body.match(/^##\s+summary\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  const s = m?.[1]?.trim();
  return s ? s : null;
}

/** Sets the checkbox of comment `index`; returns null if the file has no such comment. */
export function setCommentDone(raw: string, index: number, done: boolean): string | null {
  const c = parseReviewComments(raw)[index];
  if (!c) return null;
  const lines = raw.split(/(?<=\n)/);
  lines[c.line] = lines[c.line]!.replace(/\[( |x|X)\]/, done ? "[x]" : "[ ]");
  return lines.join("");
}
