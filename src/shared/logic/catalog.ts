import { type MachineDef, type MachineType, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** The logic network's three pieces (logic.ts has the rules; server/logic runs them). */
export const LOGIC_ITEMS = {
  logic_sensor: {
    name: "Sensor de estado",
    short: "Sensor",
    description:
      "Lee el almacén, tanque o batería más cercano (o las baterías de su red si lo cableas) y emite una señal por un canal lógico cuando se cumple su condición: Batería < 30 %, Polímero > 400…",
    kind: "machine",
    stackSize: 20,
    color: "#6dffb0",
  },
  power_switch: {
    name: "Interruptor eléctrico lógico",
    short: "Interruptor",
    description:
      "Va entre dos sectores de la red con un cable a cada lado. Se abre o cierra a mano (E) o solo, con la señal de un canal lógico: corta la fábrica secundaria cuando la batería baja y protege lo esencial.",
    kind: "machine",
    stackSize: 20,
    color: "#ffd24a",
  },
  sign_panel: {
    name: "Panel LED programable",
    short: "Panel LED",
    description:
      "Cartel industrial de 2,4 m: muestra el texto del equipo o lo que guarda la máquina de al lado, y pasa a rojo cuando salta la alarma de su canal lógico.",
    kind: "machine",
    stackSize: 20,
    color: "#ff9d5c",
  },
} satisfies Record<string, ItemBody>;

export const LOGIC_RECIPES: Recipe[] = [
  {
    ...{ id: "logic_sensor", tech: "logic", category: "power", output: "logic_sensor", count: 1, seconds: 3 },
    inputs: { circuit: 4, copper_ingot: 4, steel_beam: 1 },
  },
  {
    ...{ id: "power_switch", tech: "logic", category: "power", output: "power_switch", count: 1, seconds: 4 },
    inputs: { steel_beam: 4, circuit: 4, cable: 6 },
  },
  {
    ...{ id: "sign_panel", tech: "logic", category: "building", output: "sign_panel", count: 1, seconds: 3 },
    inputs: { steel_beam: 2, circuit: 3, polymer: 2 },
  },
];

/** None takes a belt or draws power: the sensor takes one cable (to read its network), the switch one on each side. */
export const LOGIC_MACHINES = {
  logic_sensor: machine({
    ...{ type: "logic_sensor", item: "logic_sensor", name: "Sensor de estado", radius: 0.6, height: 2.3, maxLinks: 1 },
  }),
  power_switch: machine({
    ...{ type: "power_switch", item: "power_switch", name: "Interruptor eléctrico lógico" },
    ...{ radius: 0.9, height: 2.7, maxLinks: 2 },
  }),
  sign_panel: machine({
    ...{ type: "sign_panel", item: "sign_panel", name: "Panel LED programable", radius: 1.3, height: 3.2 },
  }),
} satisfies Partial<Record<MachineType, MachineDef>>;
