import type { Blueprint } from "../../../src/shared/blueprints/blueprint";

const base = { dy: 0, rot: 0 };
export const block: Blueprint = {
  id: "forge",
  author: "Ana",
  name: "Forja 01",
  structures: [-8, 0, 8].flatMap((dx) => [0, 8].map((dz) => ({ ...base, type: "foundation" as const, dx, dz }))),
  machines: [
    { ...base, type: "smelter", dx: -8, dz: 0, recipe: "ferrite_ingot" },
    { ...base, type: "smelter", dx: -8, dz: 8, recipe: "ferrite_ingot" },
    { ...base, type: "smart_splitter", dx: 0, dz: 6, filters: ["none", "ferrite_ingot", "overflow"] },
    { ...base, type: "pole", dx: 0, dz: 0 },
    { ...base, type: "generator", dx: 8, dz: 0 },
    { ...base, type: "storage", dx: 8, dz: 6 },
  ],
  belts: [
    { from: 0, to: 2, fromPort: 1, toPort: 0, tier: 1, style: "straight" },
    { from: 2, to: 5, fromPort: 2, toPort: 0, tier: 2, style: "straight" },
  ],
  pipes: [],
  cables: [
    { a: 3, b: 0 },
    { a: 3, b: 1 },
    { a: 3, b: 4 },
  ],
};
