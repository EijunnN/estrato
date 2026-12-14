import { altDef } from "../../shared/capsules/alts";
import { type CapsuleState, partsNeeded, powerDone } from "../../shared/capsules/capsule";
import type { CapsuleSite } from "../../shared/capsules/sites";
import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { ClientMsg, Inventory } from "../../shared/net/protocol";
import { cycleOf } from "../../shared/rules/production";
import type { InteractPrompt } from "../systems/Interaction";

export interface CapsuleOffer {
  prompt: InteractPrompt;
  /** What E sends (nothing: E does nothing here). */
  send?: ClientMsg;
  /** E opens the black box's choice of recipes instead. */
  choose?: boolean;
}

/** "Ensamblador · 1 Ling. Titanio + 2 Ling. Cobre → 2 Circuito · 4 s": what an alternative recipe does. */
export function altLine(id: string): string {
  const def = altDef(id);
  const c = def && cycleOf({ type: def.machine, recipe: id });
  if (!def || !c) return id;
  const uses = c.uses.map(([item, n]) => `${n} ${ITEMS[item].short}`).join(" + ");
  const fluid = c.fluid
    ? ` + ${c.fluid[1]} L ${t(c.fluid[0] === "gas" ? "plantMore.fluidGas" : "plantMore.fluidWater")}`
    : "";
  const extra = c.extra ? ` + ${c.extra[1]} ${ITEMS[c.extra[0]].short}` : "";
  return `${MACHINES[def.machine].name} · ${uses}${fluid} → ${c.makes[1]} ${ITEMS[c.makes[0]].short}${extra} · ${c.seconds} s`;
}

/**
 * What looking at a crashed capsule offers: hand over the parts it lacks (if the player carries any), plug its
 * socket into the grid, wait while it charges, open its black box, or read what it gave.
 */
export function capsulePrompt(site: CapsuleSite, s: CapsuleState, inv: Inventory): CapsuleOffer {
  if (s.pick) {
    const got =
      s.pick === "core" ? ITEMS.overclock_core.name : t("plantMore.altPick", { name: altDef(s.pick)?.name ?? s.pick });
    return { prompt: { key: "✓", label: t("plantMore.recovered", { got }) } };
  }
  if (s.open)
    return {
      prompt: { key: "E", label: t("plantMore.openBox"), subtitle: t("plantMore.pickAlt") },
      choose: true,
    };
  const parts = partsNeeded(site, s);
  const list = parts.map(([item, need, got]) => `${ITEMS[item].short} ${got}/${need}`).join(" · ");
  const power = site.seconds
    ? t("plantMore.powerLine", { kw: site.kw, s: site.seconds, charge: Math.floor(s.charge) })
    : "";
  const subtitle = [list, power].filter(Boolean).join("  ·  ");
  const carried = parts.some(([item, need, got]) => got < need && (inv[item] ?? 0) > 0);
  if (carried)
    return {
      prompt: { key: "E", label: t("plantMore.giveParts"), subtitle },
      send: { t: "capsule_give", id: site.id },
    };
  if (site.seconds && !powerDone(site, s)) {
    const plug: ClientMsg = { t: "capsule_power", id: site.id };
    if (s.link === undefined)
      return { prompt: { key: "E", label: t("plantMore.plugIn", { kw: site.kw }), subtitle }, send: plug };
    if (s.fed) return { prompt: { key: "⚡", label: t("plantMore.feeding"), subtitle } };
    return { prompt: { key: "E", label: t("plantMore.gridShort"), subtitle }, send: plug };
  }
  return { prompt: { key: "✕", label: t("plantMore.partsMissing"), subtitle } };
}
