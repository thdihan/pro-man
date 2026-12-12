import { ProManError, readDocAsset } from "@proman/core";

/**
 * Serves an image from the project's project-docs/ folder, e.g. /projects/prj_x/asset?path=diagrams/flow.svg,
 * so diagrams referenced from docs show in the reader. The API reads the file and sets the safety headers
 * (SVGs are sandboxed: no scripts, no external loads); this route passes them on.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = new URL(req.url).searchParams.get("path") ?? "";
  try {
    const { data, type, headers } = await readDocAsset(id, path);
    return new Response(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": headers.get("cache-control") ?? "no-cache",
        "Content-Security-Policy": headers.get("content-security-policy") ?? "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    const status = e instanceof ProManError ? (e.code === "not_found" ? 404 : e.code === "unavailable" ? 503 : 400) : 500;
    return new Response(e instanceof Error ? e.message : "Can't read the file.", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
