import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Separate build dir lets the screenshot pipeline build/run alongside `next dev`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  pageExtensions: ["ts", "tsx", "mdx"],
  transpilePackages: ["@proman/core"],
  serverExternalPackages: ["@libsql/client", "libsql"],
};

const withMDX = createMDX({
  options: {
    // Plugin names as strings so the config stays serializable for Turbopack.
    remarkPlugins: [["remark-gfm", {}]],
    rehypePlugins: [["rehype-slug", {}], ["rehype-highlight", { detect: false }]],
  },
});

export default withMDX(config);
