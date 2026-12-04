import { ProManError, readDocAsset } from "@proman/core";

/**
 * Serves an image from the project's project-docs/ folder, e.g. /projects/prj_x/asset?path=diagrams/flow.svg,
 * so diagrams referenced from docs show in the reader. SVGs are sandboxed: no scripts, no external loads.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = new URL(req.url).searchParams.get("path") ?? "";
  try {
    const { data, type } = await readDocAsset(id, path);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "no-cache",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    const status = e instanceof ProManError ? (e.code === "not_found" ? 404 : 400) : 500;
    return new Response(e instanceof Error ? e.message : "Can't read the file.", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
