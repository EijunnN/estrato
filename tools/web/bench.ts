import { core } from "../../src/client/startup/library";
import type { Entry } from "../../src/server/http/site";

const root = "dist/site";
const files: Record<string, Entry> = await Bun.file(root + "/files.json").json();
const html = await Bun.file(root + "/index.html").text();
const models: Record<string, string> = JSON.parse(html.match(/id="asset-paths" type="application\/json">([^<]+)/)![1]);
const paths = Object.keys(files);
const menu = paths.filter((p) => p === "/" || p.endsWith(".css") || p.startsWith("/web/main-"));
const engine = [...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
if (!engine.length) throw Error("Missing runtime");
const world = [...menu, ...engine, models["/assets/world/world.glb"], models["/assets/world/foliage.webp"]];
const initial = [
  ...world,
  ...[...core, "/assets/structures/structures.glb", "/assets/character/character.glb", "/assets/items/items.glb"].map(
    (k) => models[k],
  ),
];
const full = [...new Set([...world, ...Object.values(models)])];
const size = (urls: string[], ext: string) =>
  urls.reduce((sum, url) => {
    const file = Bun.file(root + (url === "/" ? "/index.html" : url) + (files[url].compressed ? ext : ""));
    if (!file.size) throw Error(url);
    return sum + file.size;
  }, 0);
for (const [stage, urls] of Object.entries({ menu, world, initial, full })) {
  console.log(stage, { requests: urls.length, gzip: size(urls, ".gz"), brotli: size(urls, ".br") });
}
