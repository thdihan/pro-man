import matter from "gray-matter";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

/** Renders a synced Markdown doc (front-matter stripped). Relative .md links resolve inside the project's docs viewer. */
export function Markdown({ source, projectId, docPath }: { source: string; projectId?: string; docPath?: string }) {
  let body = source;
  try {
    body = matter(source).content;
  } catch {
    /* keep raw */
  }
  const base = docPath?.includes("/") ? docPath.slice(0, docPath.lastIndexOf("/") + 1) : "";

  return (
    <div className="doc">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug, [rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          img({ src, alt, ...rest }) {
            let url = typeof src === "string" ? src : "";
            if (projectId && url && !/^([a-z]+:|\/|#)/i.test(url)) {
              const resolved = new URL(url, `http://x/${base}`).pathname.slice(1);
              url = `/projects/${projectId}/asset?path=${encodeURIComponent(decodeURIComponent(resolved))}`;
            }
            // eslint-disable-next-line @next/next/no-img-element
            return <img src={url} alt={alt ?? ""} loading="lazy" {...rest} />;
          },
          a({ href = "", children, ...rest }) {
            if (projectId && /^(?![a-z]+:|#|\/).+\.md(#.*)?$/i.test(href)) {
              const [file, hash] = href.split("#");
              const resolved = new URL(file!, `http://x/${base}`).pathname.slice(1);
              return (
                <a href={`/projects/${projectId}/docs?path=${encodeURIComponent(resolved)}${hash ? `#${hash}` : ""}`} {...rest}>
                  {children}
                </a>
              );
            }
            const external = /^https?:/.test(href);
            return (
              <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} {...rest}>
                {children}
              </a>
            );
          },
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
