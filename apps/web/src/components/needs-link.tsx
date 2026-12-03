import Link from "next/link";
import { buttonClass, Empty } from "./ui";

/** Shown instead of a form that writes files when the project has no linked folder yet. */
export function NeedsLink({ projectId, what }: { projectId: string; what: string }) {
  return (
    <div className="max-w-2xl rounded-lg border border-hairline bg-surface-1">
      <Empty
        action={
          <Link href={`/projects/${projectId}/settings`} className={buttonClass("primary")}>
            Link a folder
          </Link>
        }
      >
        {what} are written as Markdown files in your repo, so link the project to its folder first.
      </Empty>
    </div>
  );
}
