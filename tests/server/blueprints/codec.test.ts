import { expect, test } from "bun:test";
import { decodeBlueprint, encodeBlueprint } from "../../../src/shared/blueprints/codec";
import { block } from "./module";

test("compact URL-safe UTF-8, validates before accepting imports", () => {
  const bp = { ...block, name: "Módulo · α" };
  const code = encodeBlueprint(bp);
  expect(code).toMatch(/^ESTRATO-BP1:[\w-]+$/);
  expect(decodeBlueprint(code)).toEqual({ ok: true, bp });
  for (const bad of ["ESTRATO-BP1:ew", "{}", "ESTRATO-BP1:@@@@", `${code}!`])
    expect(decodeBlueprint(bad).ok).toBeFalse();
  for (const patch of [
    { machines: Array(81).fill(bp.machines[0]) },
    { machines: [{ ...bp.machines[0], type: "pump", recipe: undefined }] },
    { cables: [{ a: 1, b: 6 }] },
    { name: " " },
    { machines: [null] },
    { structures: [{ ...bp.structures[0], dy: 17 }] },
    { belts: [{ ...bp.belts[0], fromPort: 12 }] },
    { machines: [{ ...bp.machines[0], input: { logs: 4 } }] },
  ]) {
    expect(decodeBlueprint(encodeBlueprint({ ...bp, ...patch } as typeof bp)).ok).toBeFalse();
  }
});

test("even a standalone forbidden kit, a forged payload and oversized modules are rejected", () => {
  const bare = { ...block, structures: [], belts: [], pipes: [], cables: [] };
  const part = { type: "smelter", dx: 0, dy: 0, dz: 0, rot: 0 } as const;
  const accepts = (bp: unknown) => decodeBlueprint(encodeBlueprint(bp as typeof block)).ok;
  expect(accepts({ ...bare, machines: [part] })).toBeTrue();
  for (const type of ["extractor", "pump", "gas_collector", "nexus", "train_station", "constructor", "__proto__"]) {
    expect(accepts({ ...bare, machines: [{ ...part, type }] })).toBeFalse();
  }
  for (const fields of [
    { recipe: "steel_beam" },
    { filters: ["any", "none", "overflow"] },
    { fuel: { coal: 20 } },
    { rot: 4 },
    { dx: 25 },
    { dy: -17 },
    { channel: 2 },
    { floors: 4 },
  ]) {
    expect(accepts({ ...bare, machines: [{ ...part, ...fields }] })).toBeFalse();
  }
  expect(
    accepts({
      ...bare,
      machines: [
        { ...part, dx: -14 },
        { ...part, dx: 14 },
      ],
    }),
  ).toBeFalse();
  expect(accepts({ ...bare, machines: Array(80).fill(part) })).toBeTrue();
  expect(accepts({ ...bare, machines: Array(81).fill(part) })).toBeFalse();
  expect(
    accepts({ ...bare, structures: [0, 8, 16, 24].map((dx) => ({ ...part, type: "foundation", dx })) }),
  ).toBeFalse();
});
