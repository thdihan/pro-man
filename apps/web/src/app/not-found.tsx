import Link from "next/link";
import { PageBody, PageHeader } from "@/components/page-header";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Not found" />
      <PageBody>
        <p className="mb-4 text-[13px] text-ink-subtle">That page or project doesn't exist.</p>
        <Link href="/projects" className={buttonClass("secondary")}>Back to projects</Link>
      </PageBody>
    </>
  );
}
