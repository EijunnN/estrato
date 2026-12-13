import { nextTier } from "../../shared/build/families";
import { MACHINES } from "../../shared/data/machines";
import { BELT_ITEM, type BeltTier, beltTier, portKindOf } from "../../shared/data/ports";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { HEIGHT_HINT, supportWord } from "../elevation/SupportHeight";
import type { InteractPrompt } from "../systems/Interaction";
import type { BeltTarget, PortRef } from "./beltTargets";

const name = (m: MachineState) => MACHINES[m.type].name;

/** The T hint while laying belt or pipe: what T switches to. */
export const routeHint = (style: RouteStyle) => (style === "straight" ? "T: Curvo" : "T: 90°");
/** How each tier reads: after a count, as what R switches to, as one stretch, and in the variant hint. */
const COUNT: Record<BeltTier, string> = { 1: "cintas", 2: "Mk2", 3: "conductos" };
const SHORT: Record<BeltTier, string> = { 1: "Mk1", 2: "Mk2", 3: "Conducto" };
const ONE: Record<BeltTier, string> = { 1: "cinta", 2: "cinta Mk2", 3: "conducto" };
const NAME: Record<BeltTier, string> = { 1: "Cinta", 2: "Mk2", 3: "Conducto" };
/** "12 cintas", "12 Mk2" or "12 conductos", and the R hint when the player carries another kind. */
const stock = (inv: Inventory, tier: BeltTier) => {
  const next = nextTier(tier, inv);
  return `${inv[BELT_ITEM[tier]] ?? 0} ${COUNT[tier]}${next ? ` · R: ${SHORT[next]}` : ""}`;
};
/** "E variante · Cinta → Mk2" while no start is picked and the player carries another kind. */
export const variantHint = (tier: BeltTier, inv: Inventory) => {
  const next = nextTier(tier, inv);
  return next ? `E variante · ${NAME[tier]} → ${NAME[next]}` : undefined;
};
/** What the inventory page adds about a tier's item. */
export const LAY_NOTE: Record<BeltTier, string> = {
  1: "",
  2: " Mk2: el doble de rápida; clic en una cinta normal la mejora sin vaciarla.",
  3: " Conducto: 6 m/s junto a un anclaje gravitacional con energía (sin él, como una cinta normal); clic en una cinta la mejora sin vaciarla.",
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
  const what = tier === 3 ? "Conducto" : "Cinta";
  if (!target) {
    const mouth = want === "in" ? "entrada" : "salida";
    if (aimed && aimed.id !== source.machine.id) return { key: "✕", label: `${name(aimed)}: no tiene ${mouth}` };
    if (want === "out")
      return {
        key: "⇄",
        label: `${what} hasta la entrada de ${name(source.machine)} · apunta a una salida (cian) · ${t}`,
      };
    const why = (inv.belt ?? 0) > 0 ? "o al suelo para un soporte" : "(sin cintas normales para un soporte)";
    return { key: "⇄", label: `${what} desde ${name(source.machine)} · apunta a una entrada (ámbar) ${why} · ${t}` };
  }
  const up = target.kind === "support" ? ` · ${supportWord(target)} · ${HEIGHT_HINT}` : "";
  if (!target.check.ok) return { key: "✕", label: `${target.check.reason}${up} · ${t}` };
  const span = `${target.check.path.length.toFixed(1)} m · ${target.check.cost} de ${stock(inv, tier)}`;
  if (target.kind === "support")
    return { key: "CLIC", label: `${supportWord(target)} y seguir · ${span} +1 cinta · ${t} · ${HEIGHT_HINT}` };
  return {
    key: "CLIC",
    label: `Conectar con ${name(target.to.machine)} con ${COUNT[tier]} · ${span} · ${t} · Clic der. terminar`,
  };
}

/** An aimed belt: E takes it up; laying a better kind (Mk2, conduit), a click upgrades it where it lies. */
export function takeUpPrompt(b: BeltState, tier: BeltTier, inv: Inventory): InteractPrompt {
  const was = beltTier(b.tier);
  const back = `devuelve ${b.cost} ${COUNT[was]}${b.items.length > 0 ? ` y ${b.items.length} objetos` : ""}`;
  if (tier <= was) return { key: "E", label: `Quitar ${ONE[was]} · ${back}` };
  const [have, to] = [inv[BELT_ITEM[tier]] ?? 0, tier === 3 ? "conducto" : "Mk2"];
  const up =
    have >= b.cost
      ? `mejorar a ${to} (${b.cost} de ${have} ${COUNT[tier]})`
      : `${SHORT[tier]}: necesitas ${b.cost} (tienes ${have})`;
  return { key: "CLIC", label: `${up} · E quitar, ${back}` };
}
