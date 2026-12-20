import { shortage } from "../../shared/control/status";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { CATEGORIES, RECIPE_BY_ID } from "../../shared/data/recipes";
import { TECH_BY_ID, type TechState, techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { BeltState, CableState, Inventory, MachineState } from "../../shared/net/protocol";
import { liveCables, networks } from "../../shared/rules/network";
import { isStore } from "../../shared/storage/types";
import type { Line } from "./lines";

export type Node = MachineState;
export interface Facts {
  inv: Inventory;
  tech: TechState;
  machines: Node[];
  cables: CableState[];
  belts: Pick<BeltState, "from" | "to">[];
  queue: string[];
  moved: boolean;
  scanned: boolean;
  visited: boolean;
  crew: boolean;
  wiring: boolean;
  laying: boolean;
  placing: ItemId | null;
}
export type Target = "copper" | "ore" | "branches" | { machine: Node; port?: "in" | "out" };
export interface Hint {
  headline?: string;
  silent?: boolean;
  line: Line;
  action: string;
  step?: number;
  target?: Target;
  craft?: ItemId;
  use?: ItemId;
  button?: string;
}
export function tutorial(f: Facts): Hint {
  const { inv, machines: ms, tech } = f;
  const find = (type: MachineType) => ms.find((m) => m.type === type);
  const aim = (machine: Node, port?: "in" | "out") => ({ machine, port });
  let step = 1;
  const tip = (line: Line, action: string, target?: Target, button?: string): Hint => ({
    line,
    action,
    step,
    target,
    button,
  });
  if (!f.moved) return tip("move", t("auraDo.move"));
  step = 2;
  if (!f.scanned) return tip("scan", t("auraDo.scan"));
  if (f.crew && ms.length && !f.visited) return tip("visit", t("auraDo.visit"), aim(ms[0]!));
  const kit = (item: ItemId, line: Line, action: string, target?: Target): Hint => {
    const r = RECIPE_BY_ID.get(item)!;
    if (f.placing === item && inv[item]) return tip(line, action, target);
    if (inv[item]) return { ...tip(line, t("auraDo.inventory", { item: ITEMS[item].short }), target), use: item };
    if (f.queue.includes(item)) return tip("wait", t("auraDo.queued", { item: ITEMS[item].name }));
    for (const raw of ["ferrite_ore", "branches"] as const) {
      const need = r.inputs[raw] ?? 0,
        have = inv[raw] ?? 0;
      if (have < need) {
        const ore = raw === "ferrite_ore";
        return {
          ...tip(
            ore ? "ore" : "branches",
            t(ore ? "auraDo.needOre" : "auraDo.needBranches", { have, need, item: ITEMS[item].short }),
            ore ? "ore" : "branches",
          ),
          step: item === "extractor" ? (ore ? 3 : 4) : step,
        };
      }
    }
    const cat = CATEGORIES.find((c) => c.id === r.category)!.name;
    return { ...tip(line, t("auraDo.craft", { cat, item: ITEMS[item].short })), craft: item };
  };
  const drill = ms.find((m) => m.type === "extractor" && m.ore === "ferrite_ore");
  step = 5;
  if (!drill) return kit("extractor", "extractor", t("auraDo.extractor"), "ore");
  step = 6;
  const gen = find("generator");
  if (!gen && !drill.powered) return kit("generator", "generator", t("auraDo.generator"), aim(drill));
  const grid = networks(
    ms.map((m) => m.id),
    liveCables(new Map(ms.map((m) => [m.id, m])), f.cables),
  );
  function power(m: Node): Hint | undefined {
    if (m.standby) return tip("idle", t("auraDo.unpause", { name: MACHINES[m.type].name }), aim(m));
    if (m.powered) return;
    const ids = grid.find((g) => g.includes(m.id));
    const source = ms.find((g) => g.type === "generator" && ids?.includes(g.id));
    if (!source && gen)
      return kit(
        "cable",
        "wire",
        f.wiring ? t("auraDo.wireTo", { name: MACHINES[m.type].name }) : t("auraDo.wireGenerator"),
        aim(f.wiring ? m : gen),
      );
    if (source?.standby) return tip("idle", t("auraDo.resumeGenerator"), aim(source));
    if (source && shortage(source)) {
      const fuel = (["branches", "logs", "coal"] as const).find((k) => inv[k]);
      return fuel
        ? tip("fuel", t("auraDo.fuel", { item: ITEMS[fuel].short }), aim(source), `op:fuel:${fuel}`)
        : tip("branches", t("auraDo.branches"), "branches");
    }
    if (source) return tip("power", t("auraDo.grid"), aim(source));
  }
  step = 7;
  const off = power(drill);
  if (off) return off;
  step = 8;
  const furnace =
    ms.find((m) => m.type === "smelter" && (!m.recipe || m.recipe === "ferrite_ingot")) ?? find("smelter");
  if (!furnace) return kit("smelter", "smelter", t("auraDo.smelter"), aim(drill, "out"));
  const cold = power(furnace);
  if (cold) return cold;
  step = 9;
  const known = techDone(tech, "logistics");
  const due = known
    ? 0
    : (TECH_BY_ID.logistics.cost.ferrite_ingot ?? 0) - (tech.progress.logistics?.ferrite_ingot ?? 0);
  const hasBelt = !!inv.belt || f.queue.includes("belt");
  const into = f.belts.some((b) => b.to === furnace.id);
  const delivered = f.belts.some((b) => ms.some((m) => m.id === b.to && (isStore(m.type) || m.type === "nexus")));
  const need = due + (hasBelt || delivered ? 0 : RECIPE_BY_ID.get("belt")!.inputs.ferrite_ingot!);
  if ((inv.ferrite_ingot ?? 0) < need) {
    if (furnace.output?.ferrite_ingot)
      return tip("take", t("auraDo.takeIngots", { have: inv.ferrite_ingot ?? 0, need }), aim(furnace), "op:take");
    if (furnace.recipe && furnace.recipe !== "ferrite_ingot")
      return tip("load", t("auraDo.selectFerrite"), aim(furnace));
    if (furnace.working || furnace.input?.ferrite_ore)
      return tip("take", t("auraDo.smelting"), aim(furnace), "op:take");
    if (!inv.ferrite_ore) return tip("load", t("auraDo.takeOre"), aim(drill), "op:take");
    return tip("load", t("auraDo.loadOre"), aim(furnace), "op:load:ferrite_ore");
  }
  step = 10;
  const nexus = find("nexus");
  if (!nexus) return kit("nexus", "nexus", t("auraDo.nexus"), aim(furnace, "out"));
  step = 11;
  if (!known)
    return tech.active === "logistics"
      ? tip("research", t("auraDo.deliver", { n: due }), aim(nexus), "op:contribute")
      : tip("research", t("auraDo.research"), undefined, "research");
  step = 12;
  if (delivered) return tip("success", t("auraDo.success"));
  const ore = !into && !f.belts.some((b) => b.from === drill.id);
  const src = ore ? drill : furnace,
    dst = ore ? furnace : nexus;
  return kit(
    "belt",
    ore ? (f.laying ? "inlet" : "belt") : f.laying ? "connect" : "delivery",
    f.laying
      ? t("auraDo.beltIn", { name: MACHINES[dst.type].name })
      : t("auraDo.beltOut", { name: MACHINES[src.type].name }),
    aim(f.laying ? dst : src, f.laying ? "in" : "out"),
  );
}
