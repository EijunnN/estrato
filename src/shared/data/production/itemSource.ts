import { FLUIDS, type FluidKind } from "../../fluids/kinds";
import { FORGING, SYNTHESIS } from "../../gravity/forge";
import { t } from "../../i18n/t";
import { milling, millTypes, seams } from "../../mills/cycles";
import { PROCESSES } from "../../petro/recipes";
import { PLANTS, type Plant } from "../../petro/types";
import type { Science } from "../../physics/catalog";
import { cycles } from "../../physics/cycles";
import { ITEMS, type ItemId } from "../items";
import { ASSEMBLING } from "./assembling";
import { MANUFACTURING } from "./manufacturing";
import { REFINING } from "./refining";
import { SMELTING } from "./smelting";

/** The machines that turn materials into products (each is also its kit's item id). */
export type Producer =
  | Plant
  | keyof typeof milling
  | "excavator"
  | Science
  | "smelter"
  | "assembler"
  | "refinery"
  | "manufacturer"
  | "graviton_synth"
  | "field_forge";

const byPlant = <V>(f: (type: Plant) => V) => Object.fromEntries(PLANTS.map((p) => [p, f(p)])) as Record<Plant, V>;
const fluidShort = (fluid: FluidKind) =>
  fluid === "water" ? t("codex.fluidWater") : fluid === "gas" ? t("codex.fluidGas") : FLUIDS[fluid].name;

/**
 * What each producer makes, in the order a player meets the machines (the first one is an item's usual source). A
 * refinery's rows carry their ingredients ("Carbón + Gas"): the same machine makes very different things.
 */
const OUTPUTS: Record<Producer, readonly { output: ItemId; via?: () => string }[]> = {
  ...(Object.fromEntries(
    Object.entries(cycles).map(([id, c]) => [
      id,
      id === "cooling_tower" ? [] : [{ output: c.makes[0] }, ...(c.extra ? [{ output: c.extra[0] }] : [])],
    ]),
  ) as Record<Science, { output: ItemId }[]>),
  ...(Object.fromEntries(millTypes.map((k) => [k, [{ output: milling[k].makes[0] }]])) as Record<
    keyof typeof milling,
    { output: ItemId }[]
  >),
  excavator: seams.map((output) => ({ output })),
  smelter: SMELTING,
  assembler: ASSEMBLING,
  refinery: REFINING.map((r) => ({ output: r.output, via: () => `${ITEMS[r.input].short} + ${fluidShort(r.fluid)}` })),
  manufacturer: MANUFACTURING,
  graviton_synth: [{ output: SYNTHESIS.makes[0] }],
  field_forge: FORGING.map((f) => ({ output: f.makes[0] })),
  // Last: a plant is a second way to what an older machine already made (polymer, resin, sulfur).
  ...byPlant((type) =>
    PROCESSES.filter((r) => r.machine === type).flatMap((r) => r.makes.map(([output]) => ({ output }))),
  ),
};
const PRODUCERS = Object.keys(OUTPUTS) as Producer[];

const isProducer = (v: string): v is Producer => (PRODUCERS as string[]).includes(v);

/** The machines that make `item` (none: it is gathered, or only made by hand). */
export const producersOf = (item: ItemId): Producer[] =>
  PRODUCERS.filter((m) => OUTPUTS[m].some((r) => r.output === item));

/** What a machine kit's machine makes, each item once (none: not a producer). */
export const productsOf = (machine: ItemId): ItemId[] =>
  isProducer(machine) ? [...new Set(OUTPUTS[machine].map((r) => r.output))] : [];

/** The name of the machine that usually makes `item` ("Refinería"), or null. */
export function producerName(item: ItemId): string | null {
  const m = producersOf(item)[0];
  return m ? ITEMS[m].name : null;
}

/** A short hint of where `item` is made: "Fundidora", "Refinería · Carbón + Gas"... (null: not made by a machine). */
export function itemSource(item: ItemId): string | null {
  const m = producersOf(item)[0];
  if (!m) return null;
  const via = OUTPUTS[m].find((r) => r.output === item)?.via?.();
  return via ? `${ITEMS[m].name} · ${via}` : ITEMS[m].name;
}
