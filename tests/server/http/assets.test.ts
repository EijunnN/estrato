import { expect, test } from "bun:test";
import { gunzipSync } from "bun";
import { serveAsset } from "../../../src/server/http/assets";

const get = (path: string, headers: Record<string, string> = {}) =>
  serveAsset(new Request(`http://localhost${path}`, { headers }));

test("models are served gzipped to browsers that accept it, whole to the rest, and revalidate by ETag", async () => {
  const file = new Uint8Array(await Bun.file("assets/machines/machines.glb").arrayBuffer());
  const gz = get("/assets/machines/machines.glb", { "Accept-Encoding": "gzip, deflate, br" });
  expect(gz?.status).toBe(200);
  expect(gz?.headers.get("Content-Encoding")).toBe("gzip");
  expect(gz?.headers.get("Vary")).toBe("Accept-Encoding");
  expect(gz?.headers.get("Content-Type")).toBe("model/gltf-binary");
  const packed = new Uint8Array(await gz!.arrayBuffer());
  expect(packed.length).toBeLessThan(file.length / 2);
  expect(gunzipSync(packed)).toEqual(file);
  const plain = get("/assets/machines/machines.glb");
  expect(plain?.headers.get("Content-Encoding")).toBeNull();
  expect((await plain!.arrayBuffer()).byteLength).toBe(file.length);
  const tag = plain?.headers.get("ETag") ?? "";
  expect(get("/assets/machines/machines.glb", { "If-None-Match": tag })?.status).toBe(304);
});

test("only the game's assets: anything else is not this route's", () => {
  expect(get("/assets/world/foliage.webp")?.headers.get("Content-Encoding")).toBeNull(); // already compressed
  expect(get("/assets/../package.json")).toBeNull();
  expect(get("/assets/machines/nope.glb")?.status).toBe(404);
  expect(get("/api/rooms")).toBeNull();
});
