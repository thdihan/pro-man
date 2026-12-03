import { PageHeader } from "@/components/page-header";
import { GuidePager, GuideSidebar } from "./guide-nav";

export const metadata = { title: { default: "Guide", template: "%s · Guide · ProMan" } };

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Guide" />
      <div className="mx-auto grid w-full max-w-[1200px] flex-1 gap-8 px-4 py-8 md:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-112px)] lg:self-start lg:overflow-y-auto">
          <GuideSidebar />
        </aside>
        <article className="min-w-0">
          <div className="doc guide">{children}</div>
          <div className="max-w-[72ch]">
            <GuidePager />
          </div>
        </article>
      </div>
    </>
  );
}
