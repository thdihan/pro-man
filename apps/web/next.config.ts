import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Separate build dir lets the screenshot pipeline build/run alongside `next dev`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  pageExtensions: ["ts", "tsx", "mdx"],
  // The Docker image runs the self-contained server that `next build` writes with NEXT_OUTPUT=standalone.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Monorepo root, so the standalone output includes packages/core.
  outputFileTracingRoot: join(dirname(fileURLToPath(import.meta.url)), "../.."),
  transpilePackages: ["@proman/core"],
};

const withMDX = createMDX({
  options: {
    // Plugin names as strings so the config stays serializable for Turbopack.
    remarkPlugins: [["remark-gfm", {}]],
    rehypePlugins: [["rehype-slug", {}], ["rehype-highlight", { detect: false }]],
  },
});

export default withMDX(config);
