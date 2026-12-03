import { CircleHelp } from "lucide-react";
import Link from "next/link";

/** Small "?" link from a screen to its user-guide page. */
export function HelpLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className="inline-grid size-6 place-items-center rounded-md text-ink-tertiary transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
    >
      <CircleHelp className="size-3.5" strokeWidth={1.75} />
    </Link>
  );
}
