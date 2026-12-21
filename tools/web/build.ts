import { brotliCompressSync, constants } from "node:zlib";
import { basename } from "node:path";
import type { Entry } from "../../src/server/http/site";
import { MACHINE_PARTS } from "../../src/client/machines/machineLibrary";
import { splitLibrary } from "./split";
const root = "dist/site";
const files: Record<string, Entry> = {};
const groups: Record<string, string[]> = {};
const models: Record<string, string> = {};
const hash = (data: Uint8Array) => new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 20);
async function write(path: string, data: Uint8Array, mime: string) {
  const out = root + (path === "/" ? "/index.html" : path);
  const compressed = !mime.startsWith("image/") && !mime.startsWith("font/");
  files[path] = { mime, tag: hash(data), compressed };
  await Bun.write(out, data);
  if (compressed) {
    const br = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } });
    await Bun.write(out + ".br", br);
    await Bun.write(out + ".gz", Bun.gzipSync(data, { level: 7 }));
    console.log(path, data.length, br.length);
  }
}
async function model(key: string, data: Uint8Array) {
  const name = basename(key).replace(".", `-${hash(data)}.`);
  const path = "/web/" + name;
  models[key] = path;
  if (key.startsWith("/assets/machines/") || key.startsWith("/assets/horizon/")) {
    const b = Buffer.from(data);
    const nodes: { name: string }[] = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))).nodes;
    const names = new Set(nodes.map((n) => n.name));
    groups[key] = [];
    for (const [type, parts] of Object.entries(MACHINE_PARTS)) {
      if (!names.has(parts[0])) continue;
      if (!parts.every((part) => names.has(part))) throw Error("Incomplete machine: " + type);
      groups[key].push(type);
    }
  }
  await write(path, data, path.endsWith(".webp") ? "image/webp" : "model/gltf-binary");
}
for (const file of new Bun.Glob("assets/{world,items,character,structures,horizon,machines}/*.{glb,webp}").scanSync(
  ".",
)) {
  const path = "/" + file.replaceAll("\\", "/");
  const data = await Bun.file(file).bytes();
  if (path.endsWith("/machines.glb") || path.endsWith("/gravity.glb")) {
    const [core, late] = splitLibrary(data);
    await model(path, core);
    await model(path.replace(".glb", "-advanced.glb"), late);
  } else await model(path, data);
}
const result = await Bun.build({
  entrypoints: ["src/client/main.ts", "src/client/styles.css"],
  target: "browser",
  minify: true,
  splitting: true,
  publicPath: "/web/",
  naming: "[name]-[hash].[ext]",
  throw: true,
});
let html = await Bun.file("src/client/index.html").text();
const scripts = new Map<string, string>();
for (const output of result.outputs) {
  const path = "/web/" + basename(output.path);
  if (path.endsWith(".js")) scripts.set(path, await output.text());
  if (path.startsWith("/web/main-")) html = html.replace("./main.ts", path);
  if (path.startsWith("/web/styles-")) html = html.replace("./styles.css", path);
  const mime = path.endsWith(".js")
    ? "text/javascript;charset=utf-8"
    : path.endsWith(".css")
      ? "text/css;charset=utf-8"
      : path.endsWith(".woff2")
        ? "font/woff2"
        : "font/woff";
  await write(path, new Uint8Array(await output.arrayBuffer()), mime);
}
if (html.includes("./main.ts") || html.includes("./styles.css")) throw Error("Missing browser entry");
// Follow static imports from the engine entry only. Local simulation remains demand-loaded.
const early = new Set<string>();
function preload(path: string) {
  if (early.has(path) || path.startsWith("/web/main-")) return;
  early.add(path);
  for (const [, dependency] of scripts.get(path)!.matchAll(/(?:from|import)\s*["'](\/web\/[^"']+\.js)["']/g))
    preload(dependency);
}
for (const [path, js] of scripts) if (js.includes("estrato:engine")) preload(path);
if (!early.size) throw Error("Missing game module");
const hints =
  Array.from(early, (p) => `<link rel="modulepreload" href="${p}" fetchpriority="low">`).join("") +
  `<link rel="preload" as="fetch" href="${models["/assets/world/world.glb"]}" crossorigin fetchpriority="low"><link rel="preload" as="image" href="${models["/assets/world/foliage.webp"]}" crossorigin fetchpriority="low">`;
const types = Object.values(groups).flat();
if (Object.keys(MACHINE_PARTS).some((t) => !types.includes(t))) throw Error("Missing machine library");
html = html.replace(
  "</head>",
  hints + `<script id="model-groups" type="application/json">${JSON.stringify(groups)}</script></head>`,
);
html = html.replace(
  "</head>",
  `<script id="asset-paths" type="application/json">${JSON.stringify(models)}</script></head>`,
);
await write("/", new TextEncoder().encode(html), "text/html;charset=utf-8");
await Bun.write(root + "/files.json", JSON.stringify(files));
