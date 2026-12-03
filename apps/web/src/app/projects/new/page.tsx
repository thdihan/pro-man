import Link from "next/link";
import { PageBody, PageHeader } from "@/components/page-header";
import { NewProjectForm } from "./form";

export const metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <>
      <PageHeader
        title="New project"
        crumbs={
          <>
            <Link href="/projects" className="hover:text-ink">Projects</Link>
            <span aria-hidden>/</span>
          </>
        }
      />
      <PageBody>
        <div className="max-w-xl">
          <p className="mb-6 text-[13px] text-ink-subtle">
            New projects start in the <span className="text-ink">Idea</span> phase. The idea note is optional — you can write it now or later.
          </p>
          <NewProjectForm />
        </div>
      </PageBody>
    </>
  );
}
