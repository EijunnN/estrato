import { isItemId } from "../data/items";
import { MACHINES, STANDBY_TYPES } from "../data/machines";
import { beltTier, isFilterRule, portKindOf } from "../data/ports";
import { isDeck, isStructureType, isUpright, riseOf, STRUCTURE } from "../data/structures";
import { isFluid } from "../fluids/kinds";
import { isValveStep } from "../fluids/state";
import { outlets } from "../hydraulics/lines";
import { t } from "../i18n/t";
import type { LogicCfg } from "../logic/fields";
import { LOGIC_TYPES, sanitizeLogic, sanitizeText } from "../logic/logic";
import { isDroneMode } from "../net/droneMsgs";
import { processOf } from "../petro/process";
import { isBigTank } from "../petro/types";
import { cycleOf } from "../rules/production";
import { isStore, lanes } from "../storage/types";
import { type Blueprint, type BlueprintMachine, countPieces, excluded, LIMIT } from "./blueprint";

export const MAX_CODE_LENGTH = 44000;
const PREFIX = "ESTRATO-BP1:";
type Runs = { type: BlueprintMachine["type"]; recipe: string };
const integer = (x: number, max: number) => Number.isInteger(x) && x >= 0 && x <= max;
const keys = (o: object, names: string) =>
  !!o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).every((k) => names.split(" ").includes(k));
const label = (x: string) => typeof x === "string" && x.trim().length > 0 && x.length <= 32 && !/\p{Cc}/u.test(x);
const offset = "type dx dy dz rot";
function machine(m: BlueprintMachine) {
  if (
    !keys(
      m,
      `${offset} recipe floors outlets filters reversed droneMode channel standby logic text alarm lock limit`,
    ) ||
    typeof m.type !== "string" ||
    !Object.hasOwn(MACHINES, m.type) ||
    excluded.has(m.type)
  )
    return false;
  if (m.limit !== undefined && (m.type !== "flow_valve" || !isValveStep(m.limit))) return false;
  if (m.lock !== undefined && (!isBigTank(m.type) || !isFluid(m.lock))) return false;
  if (
    m.alarm !== undefined &&
    (!isBigTank(m.type) ||
      !Array.isArray(m.alarm) ||
      m.alarm.length !== 2 ||
      !m.alarm.every(Number.isFinite) ||
      m.alarm[0] < 0 ||
      m.alarm[1] > 1 ||
      m.alarm[0] > m.alarm[1])
  )
    return false;
  if (m.recipe !== undefined && (typeof m.recipe !== "string" || !(cycleOf(m as Runs) ?? processOf(m as Runs))))
    return false;
  if (
    m.filters !== undefined &&
    (m.type !== "smart_splitter" ||
      !Array.isArray(m.filters) ||
      m.filters.length !== 3 ||
      !m.filters.every(isFilterRule))
  )
    return false;
  if (
    m.outlets !== undefined &&
    (!isStore(m.type) ||
      !Array.isArray(m.outlets) ||
      m.outlets.length !== lanes[m.type] ||
      !m.outlets.every(
        (o) =>
          keys(o, "item priority") &&
          typeof o.priority === "boolean" &&
          (o.item === "none" || o.item === "any" || isItemId(o.item)),
      ))
  )
    return false;
  if (m.logic !== undefined) {
    const clean =
      LOGIC_TYPES.has(m.type) && keys(m.logic, "ch cmp value pct item invert metric") && sanitizeLogic(m.type, m.logic);
    if (!clean || (Object.keys(clean) as (keyof LogicCfg)[]).some((k) => clean[k] !== m.logic?.[k])) return false;
  }
  if (m.text !== undefined && (m.type !== "sign_panel" || sanitizeText(m.text) !== m.text)) return false;
  if (m.reversed !== undefined && (m.type !== "lift" || typeof m.reversed !== "boolean")) return false;
  if (m.floors !== undefined && (m.type !== "lift" || !integer(m.floors, 4) || !m.floors)) return false;
  if (m.channel !== undefined && (m.type !== "drone_port" || !integer(m.channel, 8) || !m.channel)) return false;
  if (m.droneMode !== undefined && (m.type !== "drone_port" || !isDroneMode(m.droneMode))) return false;
  return m.standby === undefined || (STANDBY_TYPES.has(m.type) && typeof m.standby === "boolean");
}
function valid(p: Blueprint) {
  if (
    !keys(p, "id name author structures machines belts pipes cables") ||
    typeof p.id !== "string" ||
    !/^[-_a-zA-Z0-9]{1,64}$/.test(p.id) ||
    !label(p.name) ||
    !label(p.author)
  )
    return false;
  if (![p.structures, p.machines, p.belts, p.pipes, p.cables].every(Array.isArray) || countPieces(p) > LIMIT.entities)
    return false;
  if (
    !p.structures.every((s) => keys(s, offset) && isStructureType(s.type) && integer(s.rot, 3)) ||
    !p.machines.every(machine)
  )
    return false;
  const all = [...p.structures, ...p.machines];
  if (!all.length || !all.every((o) => Number.isFinite(o.rot) && o.rot >= 0 && o.rot < 4)) return false;
  for (const k of ["dx", "dy", "dz"] as const) {
    const a = all.map((o) => o[k]);
    const max = k === "dy" ? LIMIT.height : LIMIT.size;
    if (a.some((v) => !Number.isFinite(v) || Math.abs(v) > max) || Math.max(...a) - Math.min(...a) > max) return false;
  }
  // A 24 m run fits three complete slabs. Walls and columns may sit on its perimeter.
  for (const axis of ["dx", "dz"] as const) {
    const half = STRUCTURE.GRID / 2;
    const decks = p.structures.filter((s) => isDeck(s.type) || s.type === "ramp");
    const coords = all.map((m) => m[axis]);
    if (
      Math.max(...coords, ...decks.map((d) => d[axis] + half)) -
        Math.min(...coords, ...decks.map((d) => d[axis] - half)) >
      LIMIT.size
    )
      return false;
  }
  const bottom = Math.min(...all.map((m) => m.dy));
  if (p.structures.some((s) => s.dy - bottom + (isUpright(s.type) ? STRUCTURE.FLOOR : riseOf(s.type)) > LIMIT.height))
    return false;
  if (p.machines.some((m) => m.type === "lift" && m.dy - bottom + (m.floors ?? 1) * STRUCTURE.FLOOR > LIMIT.height))
    return false;
  const pair = (a: number, b: number) =>
    a !== b && integer(a, p.machines.length - 1) && integer(b, p.machines.length - 1);
  const link = (l: Blueprint["pipes"][number]) =>
    pair(l.from, l.to) &&
    (l.style === "straight" || l.style === "curve") &&
    integer(l.fromPort, 32) &&
    integer(l.toPort, 32);
  const flange = (index: number, slot?: number) => {
    const count = outlets(p.machines[index]!.type).length;
    return slot === undefined || (count > 1 && integer(slot, count - 1));
  };
  const ports = "from to fromPort toPort style";
  if (
    !p.belts.every(
      (l) =>
        keys(l, `${ports} tier`) &&
        link(l) &&
        beltTier(l.tier) === l.tier &&
        portKindOf(p.machines[l.from]!, l.fromPort) === "out" &&
        portKindOf(p.machines[l.to]!, l.toPort) === "in",
    )
  )
    return false;
  if (
    !p.pipes.every(
      (l) =>
        keys(l, `${ports} grade aSlot bSlot`) &&
        (l.grade === undefined || l.grade === 1 || l.grade === 2 || l.grade === 3 || l.grade === 4) &&
        link(l) &&
        flange(l.from, l.aSlot) &&
        flange(l.to, l.bSlot) &&
        l.fromPort === 0 &&
        l.toPort === 0 &&
        MACHINES[p.machines[l.from]!.type].pipePort &&
        MACHINES[p.machines[l.to]!.type].pipePort,
    )
  )
    return false;
  return p.cables.every((l) => keys(l, "a b") && pair(l.a, l.b));
}
export function isBlueprint(input: unknown): input is Blueprint {
  return valid(input as Blueprint);
}
export function encodeBlueprint(bp: Blueprint) {
  const bytes = new TextEncoder().encode(JSON.stringify(bp));
  return (
    PREFIX +
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}
export function decodeBlueprint(raw: string): { ok: true; bp: Blueprint } | { ok: false; reason: string } {
  const fail = { ok: false, reason: t("build.badCode") } as const;
  if (typeof raw !== "string" || raw.length > MAX_CODE_LENGTH || !raw.startsWith(PREFIX)) return fail;
  const code = raw.slice(PREFIX.length);
  if (!/^[\w-]+$/.test(code)) return fail;
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (v) => v.charCodeAt(0));
    const bp: unknown = JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(bytes));
    return isBlueprint(bp) ? { ok: true, bp } : fail;
  } catch {
    return fail;
  }
}
