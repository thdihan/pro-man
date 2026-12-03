"use client";

import { startTransition, useActionState, useState, useTransition, type FormEvent } from "react";
import {
  connectFolderAction,
  deleteProjectConfirmedAction,
  saveProjectAction,
  scaffoldDocsAction,
  unlinkProjectAction,
  writeManifestAction,
  type ActionState,
} from "@/app/actions";
import { Button, cx, inputClass } from "./ui";

/**
 * Like useActionState, but submits through onSubmit so React doesn't reset the form afterwards:
 * when the server refuses (e.g. a bad date), everything the user typed is still there.
 */
export function useFormSubmit(fn: (prev: ActionState, form: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(fn, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(form));
  };
  return [state, onSubmit, pending] as const;
}

export function ActionMessage({ state }: { state: ActionState }) {
  if (!state?.error && !state?.message) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={cx("text-[13px]", state.error ? "text-danger" : "text-success")}>
      {state.error ?? state.message}
    </p>
  );
}

const label = "text-[13px] font-medium text-ink";
const hint = "text-[12px] text-ink-subtle";

export function GeneralForm({ id, name, prefix, idea, due }: { id: string; name: string; prefix: string; idea: string; due: string }) {
  const [state, onSubmit, pending] = useFormSubmit(saveProjectAction.bind(null, id));
  return (
    <form onSubmit={onSubmit} className="space-y-4 p-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px_170px]">
        <div className="space-y-1.5">
          <label htmlFor="name" className={label}>Name</label>
          <input id="name" name="name" required defaultValue={name} className={inputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="prefix" className={label}>Prefix</label>
          <input id="prefix" value={prefix} readOnly aria-describedby="prefix-hint" className={cx(inputClass, "font-mono text-ink-subtle")} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="due" className={label}>Deadline</label>
          <input id="due" name="due" type="date" defaultValue={due} className={inputClass} />
        </div>
      </div>
      <p id="prefix-hint" className={hint}>
        The prefix can't be changed: it's part of every slice ID and file name.
      </p>
      <div className="space-y-1.5">
        <label htmlFor="idea" className={label}>
          Idea note <span className="font-normal text-ink-subtle">(Markdown)</span>
        </label>
        <textarea id="idea" name="idea" rows={6} defaultValue={idea} className={cx(inputClass, "h-auto py-2 leading-relaxed")} />
        <p className={hint}>Shown on the Overview until project-docs/README.md exists. Create project-docs uses it as the README's pitch.</p>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}

export function FolderForm({ id, localPath, hasDocs, hasReadme, hasManifest }: { id: string; localPath: string | null; hasDocs: boolean; hasReadme: boolean; hasManifest: boolean }) {
  const [state, onSubmit, pending] = useFormSubmit(connectFolderAction.bind(null, id));
  const [result, setResult] = useState<ActionState>(undefined);
  const [last, setLast] = useState<"link" | "other">("link");
  const [path, setPath] = useState(localPath ?? "");
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      setLast("other");
      setResult(await fn());
    });

  return (
    <div className="space-y-4 p-4">
      <form onSubmit={(e) => { setLast("link"); onSubmit(e); }} className="space-y-1.5">
        <label htmlFor="path" className={label}>Repository folder</label>
        <div className="flex gap-2">
          <input
            id="path"
            name="path"
            required
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/Users/you/Developer/todo-app"
            aria-describedby="path-hint"
            className={cx(inputClass, "font-mono text-[12.5px]")}
          />
          <Button type="submit" variant={localPath ? "secondary" : "primary"} disabled={pending} className="shrink-0">
            {pending ? "Linking…" : localPath ? "Change folder" : "Link folder"}
          </Button>
        </div>
        <p id="path-hint" className={hint}>
          The absolute path to the repo root, the folder that holds (or will hold) <span className="font-mono">project-docs/</span>. In a terminal, <span className="font-mono">cd</span> into the repo and run{" "}
          <span className="font-mono">pwd</span>.
        </p>
        {last === "link" && <ActionMessage state={state} />}
      </form>

      {localPath && (
        <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
          {!hasReadme && (
            <Button variant="primary" disabled={busy} onClick={() => run(() => scaffoldDocsAction(id))}>
              Create project-docs
            </Button>
          )}
          {hasDocs && !hasManifest && (
            <Button disabled={busy} onClick={() => run(() => writeManifestAction(id))}>
              Write .proman.json
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (confirm("Unlink this folder? ProMan forgets the synced docs, slices and reviews. Your files are not touched; link again to get them back.")) run(() => unlinkProjectAction(id));
            }}
          >
            Unlink
          </Button>
        </div>
      )}
      {last === "other" && <ActionMessage state={result} />}
    </div>
  );
}

export function DeleteProjectForm({ id, prefix }: { id: string; prefix: string }) {
  const [state, onSubmit, pending] = useFormSubmit(deleteProjectConfirmedAction.bind(null, id));
  return (
    <form onSubmit={onSubmit} className="space-y-3 p-4">
      <p className="text-[13px] text-ink-muted">
        Deletes the project from ProMan with its synced docs, slices and reviews. Files in your repo are not touched.
      </p>
      <div className="space-y-1.5">
        <label htmlFor="confirm" className={label}>
          Type <span className="font-mono">{prefix}</span> to confirm
        </label>
        <div className="flex gap-2">
          <input id="confirm" name="confirm" autoComplete="off" className={cx(inputClass, "max-w-40 font-mono uppercase")} />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-8 items-center rounded-md border border-danger/40 px-3 text-[13px] font-medium text-danger hover:bg-danger/10 disabled:opacity-60"
          >
            {pending ? "Deleting…" : "Delete project"}
          </button>
        </div>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}
