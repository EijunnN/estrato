import { readFileSync, statSync } from "node:fs";
import { Glob } from "bun";

const cache = new Map<string, { mtime: number; names: string[] }>();
export function manifest() {
  const files = Array.from(new Glob("assets/*/*.glb").scanSync("."))
    .sort()
    .map((path) => {
      const { size, mtimeMs } = statSync(path);
      let hit = cache.get(path);
      if (!hit || hit.mtime !== mtimeMs) {
        const buf = readFileSync(path);
        const { nodes } = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12))) as {
          nodes: { name: string; mesh?: number }[];
        };
        hit = { mtime: mtimeMs, names: nodes.filter((n) => n.mesh !== undefined).map((n) => n.name) };
        cache.set(path, hit);
      }
      return { path: path.replaceAll("\\", "/"), size, ...hit };
    });
  const scripts = Array.from(new Glob("tools/blender/**/*.py").scanSync(".")).map((p) => p.replaceAll("\\", "/"));
  return Response.json({ files, scripts }, { headers: { "Cache-Control": "no-store" } });
}
