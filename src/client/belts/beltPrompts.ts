import { nextTier } from "../../shared/build/families";
import { MACHINES } from "../../shared/data/machines";
import { BELT_ITEM, type BeltTier, beltRank, beltTier, portKindOf } from "../../shared/data/ports";
import { t } from "../../shared/i18n/t";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { heightHint, supportWord } from "../elevation/SupportHeight";
import type { InteractPrompt } from "../systems/Interaction";
import type { BeltTarget, PortRef } from "./beltTargets";

const name = (m: MachineState) => MACHINES[m.type].name;
const click = () => t("fieldUi.keyClick");

/** The T hint while laying belt or pipe: what T switches to. */
export const routeHint = (style: RouteStyle) => (style === "straight" ? t("fieldUi.bpCurve") : "T: 90°");
/** How each tier reads: after a count, as what R switches to, as one stretch, and in the variant hint. */
const count = (tier: BeltTier) =>
  tier >= 4 ? short(tier) : tier === 2 ? "Mk2" : t(tier === 1 ? "fieldUi.btBelts" : "fieldUi.btConduits");
const short = (tier: BeltTier) => (tier === 3 ? t("fieldUi.btConduitCap") : `Mk${tier >= 4 ? tier - 1 : tier}`);
const one = (tier: BeltTier) =>
  tier >= 4 ? short(tier) : t(tier === 1 ? "fieldUi.btBelt" : tier === 2 ? "fieldUi.btMk2Belt" : "fieldUi.btConduit");
const nameOf = (tier: BeltTier) =>
  tier >= 4 ? short(tier) : tier === 2 ? "Mk2" : t(tier === 1 ? "fieldUi.btBeltCap" : "fieldUi.btConduitCap");
/** "12 cintas", "12 Mk2" or "12 conductos", and the R hint when the player carries another kind. */
const stock = (inv: Inventory, tier: BeltTier) => {
  const next = nextTier(tier, inv);
  return `${inv[BELT_ITEM[tier]] ?? 0} ${count(tier)}${next ? ` · R: ${short(next)}` : ""}`;
};
/** "E variante · Cinta → Mk2" while no start is picked and the player carries another kind. */
export const variantHint = (tier: BeltTier, inv: Inventory) => {
  const next = nextTier(tier, inv);
  return next ? t("fieldUi.bpVariant", { from: nameOf(tier), to: nameOf(next) }) : undefined;
};
/** What the inventory page adds about a tier's item. */
export const layNote = (tier: BeltTier) =>
  tier >= 4 ? short(tier) : tier === 1 ? "" : t(tier === 2 ? "fieldUi.bpNote2" : "fieldUi.bpNote3");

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
      label: t("fieldUi.bpAimStart", { stock: stock(inv, tier) }),
    };
  const kind = port === null ? null : portKindOf(aimed, port);
  if (!kind) return { key: "✕", label: t("fieldUi.bpNoMove", { name: name(aimed) }) };
  const [nm, st] = [name(aimed), stock(inv, tier)];
  if (taken) return { key: "✕", label: t(kind === "out" ? "fieldUi.bpTakenOut" : "fieldUi.bpTakenIn", { name: nm }) };
  return {
    key: click(),
    label: t(kind === "out" ? "fieldUi.bpStartOut" : "fieldUi.bpStartIn", { name: nm, stock: st }),
  };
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
  const hint = routeHint(style);
  const what = t(tier === 3 ? "fieldUi.btConduitCap" : "fieldUi.btBeltCap");
  if (!target) {
    if (aimed && aimed.id !== source.machine.id)
      return { key: "✕", label: t(want === "in" ? "fieldUi.bpNoIn" : "fieldUi.bpNoOut", { name: name(aimed) }) };
    const vars = { what, name: name(source.machine), hint };
    if (want === "out") return { key: "⇄", label: t("fieldUi.bpToIn", vars) };
    return { key: "⇄", label: t((inv.belt ?? 0) > 0 ? "fieldUi.bpFromGround" : "fieldUi.bpFromNoBelt", vars) };
  }
  const up = target.kind === "support" ? ` · ${supportWord(target)} · ${heightHint()}` : "";
  if (!target.check.ok) return { key: "✕", label: `${target.check.reason}${up} · ${hint}` };
  const span = t("fieldUi.bpSpan", {
    len: target.check.path.length.toFixed(1),
    cost: target.check.cost,
    stock: stock(inv, tier),
  });
  if (target.kind === "support")
    return {
      key: click(),
      label: t("fieldUi.bpSupport", { word: supportWord(target), span, hint, height: heightHint() }),
    };
  return {
    key: click(),
    label: t("fieldUi.bpConnect", { name: name(target.to.machine), count: count(tier), span, hint }),
  };
}

/** An aimed belt: E takes it up; laying a better kind (Mk2, conduit), a click upgrades it where it lies. */
export function takeUpPrompt(b: BeltState, tier: BeltTier, inv: Inventory): InteractPrompt {
  const was = beltTier(b.tier);
  const vars = { cost: b.cost, count: count(was), n: b.items.length };
  const back = t(b.items.length > 0 ? "fieldUi.bpBackItems" : "fieldUi.bpBack", vars);
  if (beltRank(tier) <= beltRank(was)) return { key: "E", label: t("fieldUi.bpTakeUp", { one: one(was), back }) };
  const [have, to] = [inv[BELT_ITEM[tier]] ?? 0, tier === 3 ? t("fieldUi.btConduit") : short(tier)];
  const up =
    have >= b.cost
      ? t("fieldUi.bpUpgrade", { to, cost: b.cost, have, count: count(tier) })
      : t("fieldUi.bpNeed", { short: short(tier), cost: b.cost, have });
  return { key: click(), label: t("fieldUi.bpUpTake", { up, back }) };
}
