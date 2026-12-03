"use client";

import { PRIORITIES, SLICE_STATUSES } from "@proman/core/schema-public";
import Link from "next/link";
import { useState } from "react";
import { createFeatureAction, createSliceAction, saveDocAction } from "@/app/actions";
import { SLICE_STATUS_META } from "@/lib/status";
import { ActionMessage, useFormSubmit } from "./project-settings";
import { Button, buttonClass, cx, inputClass } from "./ui";

const label = "text-[13px] font-medium text-ink";
const hint = "text-[12px] text-ink-subtle";
const area = cx(inputClass, "h-auto py-2 leading-relaxed");
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

function Field({ id, title, children, help }: { id: string; title: React.ReactNode; children: React.ReactNode; help?: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={label}>
        {title}
      </label>
      {children}
      {help && <p className={hint}>{help}</p>}
    </div>
  );
}

function PrioritySelect({ defaultValue = "medium", allowNone = false }: { defaultValue?: string; allowNone?: boolean }) {
  return (
    <select id="priority" name="priority" defaultValue={defaultValue} className={inputClass}>
      {allowNone && <option value="">None</option>}
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>
          {p[0]!.toUpperCase() + p.slice(1)}
        </option>
      ))}
    </select>
  );
}

function Actions({ pending, verb, cancel }: { pending: boolean; verb: string; cancel: string }) {
  return (
    <div className="flex items-center gap-2">
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Saving…" : verb}
      </Button>
      <Link href={cancel} className={buttonClass("ghost")}>
        Cancel
      </Link>
    </div>
  );
}

export function NewFeatureForm({ projectId }: { projectId: string }) {
  const [state, onSubmit, pending] = useFormSubmit(createFeatureAction.bind(null, projectId));
  const [title, setTitle] = useState("");
  return (
    <form onSubmit={onSubmit} className="space-y-4 p-4">
      <Field id="title" title="Title" help={<>Saved as <span className="font-mono">project-docs/features/{slugify(title) || "<slug>"}.md</span></>}>
        <input id="title" name="title" required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task lists" className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="priority" title="Priority">
          <PrioritySelect allowNone defaultValue="" />
        </Field>
        <Field id="due" title="Due date">
          <input id="due" name="due" type="date" className={inputClass} />
        </Field>
      </div>
      <Field id="summary" title="What it does" help="One short paragraph. The file also gets empty User stories, Rules & edge cases, Out of scope and Open questions sections to fill in.">
        <textarea id="summary" name="summary" rows={4} className={area} placeholder="Users can group tasks into lists, rename them and reorder them." />
      </Field>
      <ActionMessage state={state} />
      <Actions pending={pending} verb="Create feature" cancel={`/projects/${projectId}/features`} />
    </form>
  );
}

export function NewSliceForm({ projectId, nextKey, features, feature }: { projectId: string; nextKey: string; features: { slug: string; title: string }[]; feature?: string }) {
  const [state, onSubmit, pending] = useFormSubmit(createSliceAction.bind(null, projectId));
  const [title, setTitle] = useState("");
  return (
    <form onSubmit={onSubmit} className="space-y-4 p-4">
      <Field id="title" title="Title" help={<>Saved as <span className="font-mono">project-docs/slices/{nextKey}-{slugify(title) || "<slug>"}.md</span>. The ID is reserved when you create it.</>}>
        <input id="title" name="title" required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Create and rename lists" className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Field id="feature" title="Feature">
            <select id="feature" name="feature" defaultValue={feature ?? ""} className={inputClass}>
              <option value="">No feature</option>
              {features.map((f) => (
                <option key={f.slug} value={f.slug}>
                  {f.title}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field id="status" title="Status">
          <select id="status" name="status" defaultValue="todo" className={inputClass}>
            {SLICE_STATUSES.filter((s) => s !== "dropped").map((s) => (
              <option key={s} value={s}>
                {SLICE_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="priority" title="Priority">
          <PrioritySelect />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field id="due" title="Due date">
          <input id="due" name="due" type="date" className={inputClass} />
        </Field>
      </div>
      <Field id="goal" title="Goal" help="What the user can do when this slice is done, in one or two sentences.">
        <textarea id="goal" name="goal" rows={2} className={area} />
      </Field>
      <Field id="scope" title="Scope & boundaries" help="One per line, e.g. In: … / Out: …">
        <textarea id="scope" name="scope" rows={2} className={area} placeholder={"In: create and rename\nOut: reordering (later slice)"} />
      </Field>
      <Field id="instructions" title="Instructions" help="One step per line; they become a numbered list.">
        <textarea id="instructions" name="instructions" rows={4} className={area} placeholder={"Add a lists table\nAdd create and rename endpoints\nTest: names are unique per user"} />
      </Field>
      <Field id="criteria" title="Acceptance criteria" help="One per line; each becomes a checkbox you tick when it's met.">
        <textarea id="criteria" name="criteria" rows={4} className={area} placeholder={"A list can be created with a name\nRenaming keeps the tasks in it"} />
      </Field>
      <Field id="constraints" title="Constraints (optional)" help="One per line.">
        <textarea id="constraints" name="constraints" rows={2} className={area} />
      </Field>
      <ActionMessage state={state} />
      <Actions pending={pending} verb={`Create ${nextKey}`} cancel={`/projects/${projectId}/board`} />
    </form>
  );
}

export function DocEditor({ projectId, path, content, hash }: { projectId: string; path?: string; content: string; hash?: string }) {
  const [state, onSubmit, pending] = useFormSubmit(saveDocAction.bind(null, projectId));
  const [text, setText] = useState(content);
  const [newPath, setNewPath] = useState("");
  const create = !path;
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3">
      {create ? (
        <Field id="path" title="File path" help="Inside project-docs/. Folders are created as needed.">
          <div className="flex items-center gap-1">
            <span className="font-mono text-[12.5px] text-ink-subtle">project-docs/</span>
            <input id="path" name="path" required autoFocus value={newPath} onChange={(e) => setNewPath(e.target.value)} placeholder="notes/meeting-2027-01-10.md" className={cx(inputClass, "font-mono text-[12.5px]")} />
          </div>
        </Field>
      ) : (
        <>
          <input type="hidden" name="path" value={path} />
          <input type="hidden" name="hash" value={hash ?? ""} />
        </>
      )}
      <input type="hidden" name="create" value={create ? "1" : "0"} />
      <label htmlFor="content" className="sr-only">
        Markdown
      </label>
      <textarea
        id="content"
        name="content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className={cx(inputClass, "min-h-[60dvh] flex-1 resize-y py-3 font-mono text-[12.5px] leading-relaxed")}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : create ? "Create file" : "Save"}
        </Button>
        {!create && state?.error?.includes("has changed") && (
          <Button
            type="submit"
            name="force"
            value="1"
            disabled={pending}
            title="The file was edited outside ProMan since the last sync. This replaces it with your text."
          >
            Overwrite the file
          </Button>
        )}
        <Link href={`/projects/${projectId}/docs${path ? `?path=${encodeURIComponent(path)}` : ""}`} className={buttonClass("ghost")}>
          Cancel
        </Link>
        <p className={hint}>Saving writes the file in your repo, then syncs.</p>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}
