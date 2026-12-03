import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { Callout, Figure, Kbd, Result, Screenshot, Step, Steps } from "@/components/guide/blocks";
import { CopyPre } from "@/components/guide/copy-pre";
import { ArchitectureDiagram, ConnectSequenceDiagram, LifecycleDiagram, SyncFlowDiagram } from "@/components/guide/diagrams";

/** Components available in every guide .mdx page without importing. */
const components: MDXComponents = {
  pre: (props) => <CopyPre {...props} />,
  a: ({ href = "", ...props }) =>
    href.startsWith("/") ? <Link href={href} {...props} /> : <a href={href} target="_blank" rel="noreferrer" {...props} />,
  Steps,
  Step,
  Callout,
  Result,
  Screenshot,
  Figure,
  Kbd,
  ArchitectureDiagram,
  ConnectSequenceDiagram,
  LifecycleDiagram,
  SyncFlowDiagram,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
