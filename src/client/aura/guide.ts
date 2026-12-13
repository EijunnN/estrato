import { shortage } from "../../shared/control/status";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { CATEGORIES, RECIPE_BY_ID } from "../../shared/data/recipes";
import { TECH_BY_ID, type TechState, techDone } from "../../shared/data/tech";
import type { BeltState, CableState, Inventory, MachineState } from "../../shared/net/protocol";
import { networks } from "../../shared/rules/network";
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
export type Target = "ore" | "branches" | { machine: Node; port?: "in" | "out" };
export interface Hint {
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
  if (!f.moved) return tip("move", "W A S D   ·   Camina 3 m y mueve el ratón");
  step = 2;
  if (!f.scanned) return tip("scan", "V   ·   Pulsa y suelta para escanear");
  if (f.crew && ms.length && !f.visited) return tip("visit", "E   ·   Inspecciona la instalación marcada", aim(ms[0]!));
  const kit = (item: ItemId, line: Line, action: string, target?: Target): Hint => {
    const r = RECIPE_BY_ID.get(item)!;
    if (f.placing === item && inv[item]) return tip(line, action, target);
    if (inv[item]) return { ...tip(line, `Q → Inventario → ${ITEMS[item].short}`, target), use: item };
    if (f.queue.includes(item)) return tip("wait", `En cola · ${ITEMS[item].name}`);
    for (const raw of ["ferrite_ore", "branches"] as const) {
      const need = r.inputs[raw] ?? 0,
        have = inv[raw] ?? 0;
      if (have < need) {
        const ore = raw === "ferrite_ore";
        const text = ore ? "Mantén clic izquierdo · Ferrita" : "E sobre ramas · Ramas";
        return {
          ...tip(
            ore ? "ore" : "branches",
            `${text} ${have}/${need} para ${ITEMS[item].short}`,
            ore ? "ore" : "branches",
          ),
          step: item === "extractor" ? (ore ? 3 : 4) : step,
        };
      }
    }
    const cat = CATEGORIES.find((c) => c.id === r.category)!.name;
    return { ...tip(line, `Q → Fabricar → ${cat} → ${ITEMS[item].short}`), craft: item };
  };
  const drill = ms.find((m) => m.type === "extractor" && m.ore === "ferrite_ore");
  step = 5;
  if (!drill) return kit("extractor", "extractor", "Clic sobre el depósito · R para girar", "ore");
  step = 6;
  const gen = find("generator");
  if (!gen && !drill.powered)
    return kit("generator", "generator", "Clic en suelo libre cerca del extractor", aim(drill));
  const grid = networks(
    ms.map((m) => m.id),
    f.cables,
  );
  function power(m: Node): Hint | undefined {
    if (m.standby) return tip("idle", `E · Quita la pausa de ${MACHINES[m.type].name}`, aim(m));
    if (m.powered) return;
    const ids = grid.find((g) => g.includes(m.id));
    const source = ms.find((g) => g.type === "generator" && ids?.includes(g.id));
    if (!source && gen)
      return kit(
        "cable",
        "wire",
        f.wiring ? `Clic en ${MACHINES[m.type].name}` : "Clic en el Generador",
        aim(f.wiring ? m : gen),
      );
    if (source?.standby) return tip("idle", "E · Reactiva el generador", aim(source));
    if (source && shortage(source)) {
      const fuel = (["branches", "logs", "coal"] as const).find((k) => inv[k]);
      return fuel
        ? tip("fuel", `E · Carga ${ITEMS[fuel].short} en el generador`, aim(source), `op:fuel:${fuel}`)
        : tip("branches", "E · Recoge ramas para el generador", "branches");
    }
    if (source) return tip("power", "E · Comprueba la red y su demanda", aim(source));
  }
  step = 7;
  const off = power(drill);
  if (off) return off;
  step = 8;
  const furnace =
    ms.find((m) => m.type === "smelter" && (!m.recipe || m.recipe === "ferrite_ingot")) ?? find("smelter");
  if (!furnace) return kit("smelter", "smelter", "R · Orienta la entrada hacia el extractor", aim(drill, "out"));
  const cold = power(furnace);
  if (cold) return cold;
  step = 9;
  const known = techDone(tech, "logistics");
  const due = known
    ? 0
    : (TECH_BY_ID.logistics.cost.ferrite_ingot ?? 0) - (tech.progress.logistics?.ferrite_ingot ?? 0);
  const hasBelt = !!inv.belt || f.queue.includes("belt");
  const into = f.belts.some((b) => b.to === furnace.id);
  const delivered = f.belts.some((b) => ms.some((m) => m.id === b.to && (m.type === "storage" || m.type === "nexus")));
  const need = due + (hasBelt || delivered ? 0 : RECIPE_BY_ID.get("belt")!.inputs.ferrite_ingot!);
  if ((inv.ferrite_ingot ?? 0) < need) {
    if (furnace.output?.ferrite_ingot)
      return tip("take", `E · Recoge lingotes · ${inv.ferrite_ingot ?? 0}/${need}`, aim(furnace), "op:take");
    if (furnace.recipe && furnace.recipe !== "ferrite_ingot")
      return tip("load", "E · Selecciona Ferrita en la fundidora", aim(furnace));
    if (furnace.working || furnace.input?.ferrite_ore)
      return tip("take", "Fundiendo · E para recoger lingotes", aim(furnace), "op:take");
    if (!inv.ferrite_ore) return tip("load", "E · Recoge mena del extractor", aim(drill), "op:take");
    return tip("load", "E · Carga mena de ferrita en la fundidora", aim(furnace), "op:load:ferrite_ore");
  }
  step = 10;
  const nexus = find("nexus");
  if (!nexus) return kit("nexus", "nexus", "Clic cerca de la salida de la fundidora", aim(furnace, "out"));
  step = 11;
  if (!known)
    return tech.active === "logistics"
      ? tip("research", `E · Entrega ${due} lingotes en el Nexo`, aim(nexus), "op:contribute")
      : tip("research", "K → Logística básica → Investigar", undefined, "research");
  step = 12;
  if (delivered) return tip("success", "Ruta conectada · Sigue el cargamento de fase");
  const ore = !into && !f.belts.some((b) => b.from === drill.id);
  const src = ore ? drill : furnace,
    dst = ore ? furnace : nexus;
  return kit(
    "belt",
    ore ? (f.laying ? "inlet" : "belt") : f.laying ? "connect" : "delivery",
    f.laying ? `Clic · Entrada de ${MACHINES[dst.type].name}` : `Clic · Salida de ${MACHINES[src.type].name}`,
    aim(f.laying ? dst : src, f.laying ? "in" : "out"),
  );
}
