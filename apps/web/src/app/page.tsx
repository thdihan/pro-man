import { getSetting } from "@proman/core";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CustomizeDashboard } from "@/components/customize-dashboard";
import { PageBody, PageHeader } from "@/components/page-header";
import { buttonClass } from "@/components/ui";
import { DEFAULT_LAYOUT, SIZE_CLASS, WIDGETS, type LayoutItem } from "@/widgets/registry";

export default async function Dashboard() {
  const saved = await getSetting<LayoutItem[]>("dashboard.layout", DEFAULT_LAYOUT);
  const layout = saved.filter((i) => WIDGETS.some((w) => w.id === i.id));
  const rendered = await Promise.all(
    layout.map(async (item) => ({ item, node: await WIDGETS.find((w) => w.id === item.id)!.render() })),
  );

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <CustomizeDashboard
              widgets={WIDGETS.map(({ id, title, description, defaultSize }) => ({ id, title, description, defaultSize }))}
              layout={layout}
            />
            <Link href="/projects/new" className={buttonClass("primary")}>
              <Plus className="size-4" /> New project
            </Link>
          </>
        }
      />
      <PageBody>
        <div className="grid grid-cols-12 items-start gap-3">
          {rendered.map(({ item, node }) => (
            <div key={item.id} className={SIZE_CLASS[item.size]}>
              {node}
            </div>
          ))}
        </div>
      </PageBody>
    </>
  );
}
