import { MACHINES } from "../../shared/data/machines";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import type { InteractPrompt } from "../systems/Interaction";
import type { BeltTarget, PortRef } from "./beltTargets";

const name = (m: MachineState) => MACHINES[m.type].name;

/** No start picked yet: what the crosshair is on (a machine and its nearest port, of either kind). */
export function startPrompt(
  aimed: MachineState | null,
  port: number | null,
  taken: boolean,
  have: number,
): InteractPrompt {
  if (!aimed)
    return { key: "⇄", label: `Apunta a una boca: cian salida, ámbar entrada · ${have} cintas · Clic der. cancelar` };
  const kind = port === null ? null : MACHINES[aimed.type].ports[port]?.kind;
  if (!kind) return { key: "✕", label: `${name(aimed)}: no mueve objetos` };
  const mouth = kind === "out" ? "salida" : "entrada";
  if (taken) return { key: "✕", label: `${name(aimed)}: esa ${mouth} ya tiene cinta` };
  return { key: "CLIC", label: `Empezar en la ${mouth} de ${name(aimed)} · ${have} cintas` };
}

/** Laying from `source` toward a port of kind `want`: what a click would do, or why it would not. */
export function layPrompt(
  source: PortRef,
  want: "in" | "out",
  target: BeltTarget | null,
  aimed: MachineState | null,
  inv: Inventory,
): InteractPrompt {
  const have = inv.belt ?? 0;
  if (!target) {
    const mouth = want === "in" ? "entrada" : "salida";
    if (aimed && aimed.id !== source.machine.id) return { key: "✕", label: `${name(aimed)}: no tiene ${mouth}` };
    if (want === "out")
      return { key: "⇄", label: `Cinta hasta la entrada de ${name(source.machine)} · apunta a una salida (cian)` };
    const why = have > 0 ? "o al suelo para un soporte" : "(sin cintas para un soporte)";
    return { key: "⇄", label: `Cinta desde ${name(source.machine)} · apunta a una entrada (ámbar) ${why}` };
  }
  if (!target.check.ok) return { key: "✕", label: target.check.reason };
  const span = `${target.check.path.length.toFixed(1)} m · ${target.check.cost} de ${have} cintas`;
  if (target.kind === "support")
    return { key: "CLIC", label: `Colocar soporte y seguir · ${span} +1 · Clic der. terminar` };
  return { key: "CLIC", label: `Conectar con ${name(target.to.machine)} · ${span} · Clic der. terminar` };
}

/** E on an aimed belt. */
export const takeUpPrompt = (cost: number, riding: number): InteractPrompt => ({
  key: "E",
  label: `Quitar cinta · devuelve ${cost} cintas${riding > 0 ? ` y ${riding} objetos` : ""}`,
});
