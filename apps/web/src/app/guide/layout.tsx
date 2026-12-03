import { ChevronDown } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { GuidePager, GuideSidebar } from "./guide-nav";

export const metadata = { title: { default: "Guide", template: "%s · Guide · ProMan" } };

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Guide" />
      <main id="main" className="mx-auto grid w-full max-w-[1200px] flex-1 gap-6 px-4 py-6 md:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <details className="group rounded-lg border border-hairline bg-surface-1 lg:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center justify-between px-3 text-[13px] font-medium text-ink">
            Guide contents
            <ChevronDown className="size-4 text-ink-subtle transition-transform duration-150 group-open:rotate-180" strokeWidth={1.75} />
          </summary>
          <div className="border-t border-hairline px-1 pt-3">
            <GuideSidebar />
          </div>
        </details>
        <aside className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-112px)] lg:self-start lg:overflow-y-auto">
          <GuideSidebar />
        </aside>
        <article className="min-w-0">
          <div className="doc guide">{children}</div>
          <div className="max-w-[72ch]">
            <GuidePager />
          </div>
        </article>
      </main>
    </>
  );
}
