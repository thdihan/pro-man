"use client";

import { useActionState, useState } from "react";
import { createProjectAction } from "@/app/actions";
import { Button, inputClass } from "@/components/ui";

function suggestPrefix(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const p = words.length === 1 ? words[0]!.slice(0, 4) : words.map((w) => w[0]).join("").slice(0, 6);
  return /^[A-Z]/.test(p) && p.length >= 2 ? p : "";
}

export function NewProjectForm() {
  const [state, action, pending] = useActionState(createProjectAction, undefined);
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [touched, setTouched] = useState(false);
  const shownPrefix = touched ? prefix : suggestPrefix(name);

  return (
    <form action={action} className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="name" className="text-[13px] font-medium">Name</label>
        <input id="name" name="name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Todo App" className={inputClass} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="prefix" className="text-[13px] font-medium">Prefix</label>
        <input
          id="prefix"
          name="prefix"
          required
          value={shownPrefix}
          onChange={(e) => {
            setTouched(true);
            setPrefix(e.target.value.toUpperCase());
          }}
          placeholder="TODO"
          maxLength={8}
          pattern="[A-Za-z][A-Za-z0-9]{1,7}"
          aria-describedby="prefix-hint"
          className={`${inputClass} max-w-40 font-mono uppercase`}
        />
        <p id="prefix-hint" className="text-[12px] text-ink-subtle">
          Feature IDs use it: <span className="font-mono text-ink-muted">{shownPrefix || "TODO"}-1</span>. 2–8 letters or digits, starting with a letter.
        </p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="idea" className="text-[13px] font-medium">
          Initial idea <span className="font-normal text-ink-subtle">(optional, Markdown)</span>
        </label>
        <textarea id="idea" name="idea" rows={8} placeholder="I want to make a TODO web application…" className={`${inputClass} h-auto py-2 leading-relaxed`} />
      </div>
      {state?.error && (
        <p role="alert" className="text-[13px] text-danger">{state.error}</p>
      )}
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Creating…" : "Create project"}
      </Button>
    </form>
  );
}
