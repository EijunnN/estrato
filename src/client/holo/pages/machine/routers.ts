import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { onPort } from "./belts";
import { rows } from "./common";

const HOW = {
  splitter:
    "Cada objeto que entra sale por la siguiente salida libre, por turnos (1 → 2 → 3). Las salidas sin cinta o atascadas se saltan: la línea nunca se para mientras quede una libre.",
  merger:
    "Toma un objeto de cada entrada por turnos (1 → 2 → 3) y los manda todos por la salida del frente, sin dar prioridad a ninguna cinta.",
} as const;

/** Splitter / merger, left column: what it holds, how many mouths have a belt, how it shares. */
export function routerPanel(c: HoloContext, m: MachineState) {
  if (m.type !== "splitter" && m.type !== "merger") return;
  const { ui } = c;
  label(ui, m.type === "splitter" ? "EN EL DIVISOR" : "EN EL UNIFICADOR", 36, 250);
  const held = (Object.keys(m.items) as ItemId[]).find((id) => (m.items[id] ?? 0) > 0);
  if (held) {
    ui.itemIcon(held, 36, 266, 44);
    ui.text(ITEMS[held].name, 92, 296, { size: 19, bold: true });
  } else ui.text("Vacío", 36, 294, { size: 18, color: C.dim });
  const ports = MACHINES[m.type].ports;
  const belts = c.beltsOf(m.id);
  const laid = (kind: "in" | "out") =>
    ports.filter((p, i) => p.kind === kind && belts.some((b) => onPort(b, m.id, i))).length;
  const of = (kind: "in" | "out") => ports.filter((p) => p.kind === kind).length;
  const riding = belts.reduce((n, b) => n + b.items.length, 0);
  rows(
    c,
    [
      ["Entradas con cinta", `${laid("in")} / ${of("in")}`],
      ["Salidas con cinta", `${laid("out")} / ${of("out")}`],
      ["En tránsito por sus cintas", `${riding}`],
    ],
    344,
  );
  ui.wrap(HOW[m.type], 36, 452, 596, 24, { size: 16, color: C.dim });
}
