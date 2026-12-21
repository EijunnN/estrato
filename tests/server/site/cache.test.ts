import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coding, staticSite } from "../../../src/server/http/site";

test("precompressed responses respect negotiated encodings and exclusions", () => {
  expect(coding("gzip, br")).toBe(".br");
  expect(coding("br;q=0.1, gzip")).toBe(".gz");
  expect(coding("br;q=0, *;q=1")).toBe(".gz");
  expect(coding("gzip;q=0, br;q=0")).toBe("");
  expect(coding("identity")).toBe("");
});
test("only release assets are immutable and validators vary with compression", async () => {
  const root = mkdtempSync(join(tmpdir(), "estrato-site-"));
  try {
    const entry = { compressed: true, tag: "abc", mime: "text/javascript" };
    await Bun.write(
      join(root, "files.json"),
      JSON.stringify({ "/web/test.js": entry, "/": { ...entry, mime: "text/html" } }),
    );
    await Bun.write(join(root, "index.html"), "menu");
    await Bun.write(join(root, "web/test.js.gz"), Bun.gzipSync("client"));
    const site = staticSite(root);
    const fetch = (path: string, encoding = "identity", tag = "") =>
      site(new Request(`http://localhost${path}`, { headers: { "accept-encoding": encoding, "if-none-match": tag } }));
    expect(fetch("/files.json")).toBeNull();
    const head = site(new Request("http://localhost/", { method: "HEAD" }))!;
    expect(head.body).toBeNull();
    expect(head.headers.get("content-length")).toBe("4");
    expect(site(new Request("http://localhost/", { method: "POST" }))?.status).toBe(405);
    expect(fetch("/")?.headers.get("cache-control")).toBe("no-cache");
    const response = fetch("/web/test.js", "gzip")!;
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
    expect(new TextDecoder().decode(Bun.gunzipSync(await response.bytes()))).toBe("client");
    const tag = response.headers.get("etag")!;
    expect(fetch("/web/test.js", "gzip", tag)?.status).toBe(304);
    expect(fetch("/web/test.js", "br", tag)?.status).toBe(200);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
