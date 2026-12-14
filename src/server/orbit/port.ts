import { WORLD } from "../../shared/data/constants";
import { t } from "../../shared/i18n/t";
import { fits, pay, portCost, shipCost } from "../../shared/orbit/catalog";
import { FLIGHT, type Pilot, pilot } from "../../shared/orbit/model";
import { isPole } from "../../shared/rules/network";
import { treeInTheWay } from "../../shared/world/vegetation";
import type { ServerPlayer } from "../state/players";
import { home } from "./motion";
import type { Orbit } from "./Orbit";
export function assemble(o: Orbit, p: ServerPlayer, a: Pilot, op: "port" | "ship", free: boolean) {
  const s = o.state;
  if (op === "port") {
    if (s.port || a.zone !== "ground") return t("orbitOps.portExists");
    const pole = [...o.factory.machines.all.values()].find(
      (b) => isPole(b) && Math.hypot(b.x - p.state.x, b.z - p.state.z) < 9,
    );
    if (!pole && !free) return t("orbitOps.nearPole");
    const x = (pole?.x ?? p.state.x) + 14,
      z = pole?.z ?? p.state.z,
      y = o.deps.world.height(x, z);
    if (!free) {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          h = o.deps.world.height(x + Math.cos(a) * 10, z + Math.sin(a) * 10);
        if (Math.abs(y - h) > 2 || Math.min(y, h) < WORLD.SEA_LEVEL) return t("orbitOps.dryFlat");
      }
      if (treeInTheWay(o.deps.world, x, z, 10, (id) => o.factory.trees.felled.has(id))) return t("orbitOps.fellTrees");
      if ([...o.factory.structures.all.values()].some((b) => Math.hypot(x - b.x, z - b.z) < 13))
        return t("orbitOps.structuresInZone");
    }
    if (!free && [...o.factory.machines.all.values()].some((b) => Math.hypot(x - b.x, z - b.z) < 11))
      return t("orbitOps.clearPlatform");
    if (!free && !fits(p.inventory, portCost)) return t("orbitOps.lackPortMats");
    if (!free) pay(p.inventory, portCost);
    s.port = { x, y, z, pole: pole?.id ?? 0 };
    if (free) s.fuel = s.coolant = 100;
    return;
  }
  if (op === "ship") {
    if (s.ship || (!free && !fits(p.inventory, shipCost))) return t("orbitOps.checkAurora");
    if (!free) pay(p.inventory, shipCost);
    s.ship = true;
    o.note("spaceport");
    return;
  }
}

export function board(o: Orbit, p: ServerPlayer, a: Pilot, op: string) {
  const s = o.state;
  if (s.time && a.zone === "seat") return t("orbitOps.inTransit");
  if (op === "board") {
    if (!s.ship || s.time || a.zone !== (s.up ? "station" : "ground")) return t("orbitOps.auroraNotHere");
    const seat = [0, 1, 2, 3].find((i) => ![...o.crew.values()].some((q) => q.zone === "seat" && q.seat === i));
    if (seat === undefined) return t("orbitOps.noSeats");
    o.crew.set(p.ownerKey, { ...pilot(), zone: "seat", seat });
    return;
  }
  if (op === "leave" && a.zone === "seat") {
    if (s.up) home(a);
    else o.crew.delete(p.ownerKey);
    return;
  }
  if (op === "launch" || op === "recall") {
    if (s.time || !s.ship) return t("orbitOps.shipUnavailable");
    if (
      op === "launch"
        ? a.zone !== "seat"
        : a.zone !== (s.up ? "ground" : "station") || [...o.crew.values()].some((q) => q.zone === "seat")
    )
      return t("orbitOps.checkBoarding");
    if (!s.up && (!s.power || s.fuel < 2 || !s.coolant)) return t("orbitOps.needLaunch");
    if (!s.up) {
      s.fuel -= 2;
      s.coolant--;
    }
    s.time = FLIGHT;
    return;
  }

  if (op === "escape" && a.zone === "station" && !s.up && !s.time) {
    o.crew.delete(p.ownerKey);
    return;
  }
  return t("orbitOps.actionUnavailable");
}
