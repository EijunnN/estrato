import { readFileSync } from "node:fs";

export interface Entry {
  mime: string;
  tag: string;
  compressed: boolean;
}
export function coding(header: string) {
  const weights = new Map(
    header
      .toLowerCase()
      .split(",")
      .map((token) => {
        const [key, q] = token.trim().split(/\s*;\s*q\s*=\s*/);
        return [key, q === undefined ? 1 : Number(q)] as const;
      }),
  );
  const weight = (key: string) => weights.get(key) ?? weights.get("*") ?? 0;
  const br = weight("br"),
    gzip = weight("gzip");
  return br > 0 && br >= gzip ? ".br" : gzip > 0 ? ".gz" : "";
}

// Serve only artifacts in this release. A stale HTML entry must revalidate before referencing new chunks.
export function staticSite(root: string) {
  const files: Record<string, Entry> = JSON.parse(readFileSync(`${root}/files.json`, "utf8"));
  return (req: Request) => {
    const path = new URL(req.url).pathname;
    if (!Object.hasOwn(files, path)) return null;
    if (req.method !== "GET" && req.method !== "HEAD")
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const file = files[path]!;
    const ext = file.compressed ? coding(req.headers.get("accept-encoding") ?? "") : "";
    const tag = `"${file.tag}${ext}"`;
    const headers = new Headers({
      "Content-Type": file.mime,
      "Cache-Control": path === "/" ? "no-cache" : "public, max-age=31536000, immutable",
      ETag: tag,
      Vary: "Accept-Encoding",
    });
    if (ext) headers.set("Content-Encoding", ext === ".br" ? "br" : "gzip");
    if (req.headers.get("if-none-match")?.split(/,\s*/).includes(tag))
      return new Response(null, { status: 304, headers });
    const body = Bun.file(root + (path === "/" ? "/index.html" : path) + ext);
    if (req.method === "HEAD") headers.set("Content-Length", String(body.size));
    return new Response(req.method === "HEAD" ? null : body, { headers });
  };
}
