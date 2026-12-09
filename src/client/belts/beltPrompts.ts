import { MACHINES } from "../../shared/data/machines";
import { BELT_ITEM, type BeltTier, portKindOf } from "../../shared/data/ports";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { HEIGHT_HINT, supportWord } from "../elevation/SupportHeight";
import type { InteractPrompt } from "../systems/Interaction";
import type { BeltTarget, PortRef } from "./beltTargets";

const name = (m: MachineState) => MACHINES[m.type].name;

/** The T hint while laying belt or pipe: what T switches to. */
export const routeHint = (style: RouteStyle) => (style === "straight" ? "T: Curvo" : "T: 90°");
/** "12 cintas" or "12 Mk2", and the R hint when the player carries both kinds. */
const stock = (inv: Inventory, tier: BeltTier) => {
  const n = inv[BELT_ITEM[tier]] ?? 0;
  const both = (inv.belt ?? 0) > 0 && (inv.belt2 ?? 0) > 0;
  return `${n} ${tier === 2 ? "Mk2" : "cintas"}${both ? ` · R: ${tier === 2 ? "Mk1" : "Mk2"}` : ""}`;
};

/** No start picked yet: what the crosshair is on (a machine and its nearest port, of either kind). */
export function startPrompt(
  aimed: MachineState | null,
  port: number | null,
  taken: boolean,
  inv: Inventory,
  tier: BeltTier,
): InteractPrompt {
  if (!aimed)
    return {
      key: "⇄",
      label: `Apunta a una boca: cian salida, ámbar entrada · ${stock(inv, tier)} · Clic der. cancelar`,
    };
  const kind = port === null ? null : portKindOf(aimed, port);
  if (!kind) return { key: "✕", label: `${name(aimed)}: no mueve objetos` };
  const mouth = kind === "out" ? "salida" : "entrada";
  if (taken) return { key: "✕", label: `${name(aimed)}: esa ${mouth} ya tiene cinta` };
  return { key: "CLIC", label: `Empezar en la ${mouth} de ${name(aimed)} · ${stock(inv, tier)}` };
}

/** Laying from `source` toward a port of kind `want`: what a click would do, or why it would not. */
export function layPrompt(
  source: PortRef,
  want: "in" | "out",
  target: BeltTarget | null,
  aimed: MachineState | null,
  inv: Inventory,
  tier: BeltTier,
  style: RouteStyle = "curve",
): InteractPrompt {
  const t = routeHint(style);
  if (!target) {
    const mouth = want === "in" ? "entrada" : "salida";
    if (aimed && aimed.id !== source.machine.id) return { key: "✕", label: `${name(aimed)}: no tiene ${mouth}` };
    if (want === "out")
      return {
        key: "⇄",
        label: `Cinta hasta la entrada de ${name(source.machine)} · apunta a una salida (cian) · ${t}`,
      };
    const why = (inv.belt ?? 0) > 0 ? "o al suelo para un soporte" : "(sin cintas normales para un soporte)";
    return { key: "⇄", label: `Cinta desde ${name(source.machine)} · apunta a una entrada (ámbar) ${why} · ${t}` };
  }
  const up = target.kind === "support" ? ` · ${supportWord(target)} · ${HEIGHT_HINT}` : "";
  if (!target.check.ok) return { key: "✕", label: `${target.check.reason}${up} · ${t}` };
  const kind = tier === 2 ? "Mk2" : "cintas";
  const span = `${target.check.path.length.toFixed(1)} m · ${target.check.cost} de ${stock(inv, tier)}`;
  if (target.kind === "support")
    return { key: "CLIC", label: `${supportWord(target)} y seguir · ${span} +1 cinta · ${t} · ${HEIGHT_HINT}` };
  return {
    key: "CLIC",
    label: `Conectar con ${name(target.to.machine)} con ${kind} · ${span} · ${t} · Clic der. terminar`,
  };
}

/** An aimed belt: E takes it up; laying Mk2, a click on a plain one upgrades it where it lies. */
export function takeUpPrompt(b: BeltState, tier: BeltTier, inv: Inventory): InteractPrompt {
  const back = `devuelve ${b.cost} ${b.tier === 2 ? "Mk2" : "cintas"}${b.items.length > 0 ? ` y ${b.items.length} objetos` : ""}`;
  if (tier !== 2 || b.tier === 2) return { key: "E", label: `Quitar cinta${b.tier === 2 ? " Mk2" : ""} · ${back}` };
  const have = inv.belt2 ?? 0;
  const up = have >= b.cost ? `mejorar a Mk2 (${b.cost} de ${have} Mk2)` : `Mk2: necesitas ${b.cost} (tienes ${have})`;
  return { key: "CLIC", label: `${up} · E quitar, ${back}` };
}
