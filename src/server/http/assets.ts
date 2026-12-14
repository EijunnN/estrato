import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "bun";

/** Only these files are served: game models, foliage atlas and local AURA speech. */
const ASSET = /^\/assets\/(world|machines|items|structures|character|horizon)\/[a-z0-9_-]+\.(glb|webp)$/;
const TYPES: Record<string, string> = { mp3: "audio/mpeg", glb: "model/gltf-binary", webp: "image/webp" };

interface Cached {
  tag: string;
  raw: Uint8Array<ArrayBuffer>;
  gz: Uint8Array<ArrayBuffer> | null;
}
const cache = new Map<string, Cached>();

/** Read (and gzip, once per version of the file) an asset; webp is already compressed and is left as it is. */
function load(path: string, root: string): Cached | null {
  const file = `${root}${path}`;
  let st: ReturnType<typeof statSync>;
  try {
    st = statSync(file);
  } catch {
    return null;
  }
  const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const hit = cache.get(path);
  if (hit?.tag === tag) return hit;
  const raw = Uint8Array.from(readFileSync(file));
  const entry = { tag, raw, gz: path.endsWith(".glb") ? Uint8Array.from(gzipSync(raw, { level: 6 })) : null };
  cache.set(path, entry);
  return entry;
}

/**
 * GET /assets/...: the .glb models, gzipped when the browser accepts it (machines.glb shrinks to about a
 * quarter), with an ETag so a reload only revalidates. Null if the path is not an asset (let the next route try).
 */
export function serveAsset(req: Request, root = "."): Response | null {
  const path = new URL(req.url).pathname;
  if (!ASSET.test(path) && !/^\/assets\/aura\/(en\/)?[a-z0-9_]+\.mp3$/.test(path)) return null;
  const a = load(path, root);
  if (!a) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": TYPES[path.slice(path.lastIndexOf(".") + 1)] ?? "application/octet-stream",
    "Cache-Control": "no-cache",
    ETag: a.tag,
    Vary: "Accept-Encoding",
  };
  if (req.headers.get("if-none-match") === a.tag) return new Response(null, { status: 304, headers });
  const gzip = a.gz && /\bgzip\b/.test(req.headers.get("accept-encoding") ?? "");
  if (gzip) headers["Content-Encoding"] = "gzip";
  return new Response(gzip ? a.gz : a.raw, { headers });
}
