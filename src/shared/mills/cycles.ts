import type { MachineType } from "../data/machines";
import type { Cycle } from "../rules/production";
export const milling = {
  crusher: { uses: [["limestone", 2]], makes: ["aggregate", 4], seconds: 4 },
  rolling_mill: { uses: [["ferrite_ingot", 2]], makes: ["metal_sheet", 3], seconds: 4 },
  wire_mill: { uses: [["copper_ingot", 1]], makes: ["copper_wire", 4], seconds: 3 },
  foundry: {
    uses: [
      ["bauxite", 2],
      ["nickel", 1],
      ["coal", 1],
    ],
    makes: ["alloy", 3],
    seconds: 6,
  },
  mixer: {
    uses: [
      ["crude_oil", 1],
      ["sulfur", 2],
      ["lithium", 1],
    ],
    makes: ["resin", 4],
    seconds: 6,
  },
  concrete_plant: { uses: [["aggregate", 3]], fluid: ["water", 6], makes: ["concrete", 2], seconds: 4 },
  press: {
    uses: [
      ["metal_sheet", 3],
      ["alloy", 2],
    ],
    makes: ["casing", 2],
    seconds: 6,
  },
  chip_fab: {
    uses: [
      ["quartz", 2],
      ["copper_wire", 6],
      ["resin", 2],
    ],
    makes: ["advanced_circuit", 2],
    seconds: 8,
  },
} satisfies Partial<Record<MachineType, Cycle>>;
export const isMill = (type: string): type is keyof typeof milling => Object.hasOwn(milling, type);
export const millTypes = Object.keys(milling) as (keyof typeof milling)[];
export const seams = ["limestone", "quartz", "sulfur", "crude_oil", "bauxite", "lithium", "nickel"] as const;
export function seam(id: number) {
  let h = Math.imul(id ^ (id >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return { item: seams[h % seams.length]!, purity: [0.75, 1, 1, 1.5][(h >>> 12) % 4]! };
}
export function richness(type: MachineType, node: number | null) {
  return node !== null && ["excavator", "extractor2", "extractor3"].includes(type) ? seam(node).purity : 1;
}

/** Deposit-mounted labs use production cycles, not the fractional ore buffer. */
export const drillsOre = (type: MachineType) =>
  type === "extractor" || type === "extractor2" || type === "extractor3" || type === "excavator";
