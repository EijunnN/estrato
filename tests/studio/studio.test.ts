import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { manifest } from "../../src/server/studio/manifest";
import { MACHINES } from "../../src/shared/data/machines";
import { type Catalog, catalog } from "../../src/studio/catalog";
import { brief, normalize, parseView } from "../../src/studio/review/data";

const data: Catalog = await manifest().json();
const rows = catalog(data);
test("each review has a unique key and an existing source, including procedural assets", () => {
  expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  expect(rows.filter((r) => !existsSync(r.source))).toEqual([]);
  expect(rows.filter((r) => !r.file && r.kind !== "special")).toEqual([]);
  expect(rows.find((r) => r.id === "titan")?.source).toBe("src/client/freight/titan.ts");
  expect(rows.find((r) => r.id === "condor")?.block).toBe("G13");
});
test("machine catalog points to real geometry and distinguishes kits from vehicles", () => {
  expect(
    rows
      .filter((r) => r.kind === "machine")
      .map((r) => r.id)
      .sort(),
  ).toEqual(Object.keys(MACHINES).sort());
  const parts = new Set(data.files.flatMap((f) => f.names));
  expect(rows.flatMap((r) => r.parts).filter((p) => !parts.has(p))).toEqual([]);
  expect(rows.find((r) => r.id === "pump3")).toMatchObject({ lod: true, source: "tools/blender/machines/pump3.py" });
  expect(rows.find((r) => r.id === "item_rover")?.kind).toBe("item");
});
test("a review can be shared with a reproducible view but malformed state cannot move the camera", () => {
  const v = {
    pose: [3.8, 4, 0, 0, 1.2, 0],
    hue: 40,
    state: 1,
    light: 3,
    lod: 0,
    pins: ["pump4"],
    flags: ["human"],
    copies: "10",
  };
  expect(parseView(JSON.stringify(v))).toEqual(v);
  for (const value of [
    { pose: [0] },
    { light: 9 },
    { pins: ["1", "2", "3", "4"] },
    { copies: "9999999" },
    { flags: [1] },
  ])
    expect(parseView(JSON.stringify({ ...v, ...value }))).toBeUndefined();
  expect(parseView("broken")).toBeUndefined();
});
test("accent independent search and handoff identify the exact model and requested change", () => {
  expect(normalize("  TITÁN ")).toBe("titan");
  const e = rows.find((r) => r.id === "geothermal")!;
  const text = brief(e, { status: "Remodelar", notes: "Cambiar el rotor" }, "/studio?model=geothermal");
  for (const s of ["geothermal", e.file, e.source, "Cambiar el rotor", "Remodelar"]) expect(text).toContain(s);
});
