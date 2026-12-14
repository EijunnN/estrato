import { machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/**
 * The ground end of the crown: a rectenna that feeds whatever network its cable joins. It makes nothing itself: it
 * holds a small prepaid charge (MJ, in `charge`) that the project tops up from the crown's accumulator and the
 * network spends, so each megajoule is taken from the accumulator once and used once.
 */
/** What a beam receiver keeps besides its prepaid `charge`: the rate the crown lets it give now (kW). */
export interface BeamFields {
  beamKW?: number;
}
export const RECEIVER_ITEMS = {
  beam_receiver: {
    kind: "machine",
    name: "Receptor de haz",
    short: "Receptor",
    description: "Recibe hasta 50 MW de la Corona de Horizonte y los entrega a la red a la que lo conectes.",
    color: "#ffb05a",
    stackSize: 5,
  },
} satisfies Record<string, ItemBody>;
export const RECEIVER_MACHINES = {
  beam_receiver: machine({
    ...{ type: "beam_receiver", item: "beam_receiver", name: "Receptor de haz" },
    ...{ outputKW: 50000, radius: 5, height: 11, maxLinks: 4 },
  }),
};
export const RECEIVER_RECIPES: Recipe[] = [
  {
    ...{ id: "beam_receiver", output: "beam_receiver", category: "power", tech: "horizon", seconds: 12, count: 1 },
    inputs: { heavy_frame: 12, superconductor: 16, singular_sensor: 2, quantum_cpu: 4 },
  },
];
export const RECEIVER_DEPLOY = { beam_receiver: RECEIVER_ITEMS.beam_receiver.description };
