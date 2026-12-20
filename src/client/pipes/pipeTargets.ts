import { MACHINES, type MachineType } from "../../shared/data/machines";
import { floorTop } from "../../shared/data/structures";
import type { Grade } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState, PipeState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { checkPipe, type PipeCheck, pipeLinksOf, pipeSupportSpot } from "../../shared/rules/pipes";
import { checkPlacement } from "../../shared/rules/placement";
import { pickSupportSpot, supportY } from "../../shared/stacking/stacks";
import type { WorldGen } from "../../shared/world/worldgen";
import { routeHint } from "../belts/beltPrompts";
import { heightHint, supportWord } from "../elevation/SupportHeight";
import type { InteractPrompt } from "../systems/Interaction";

/** What the crosshair would join: a machine, or a new pipe support (raised `rise`, or stacked on `on`'s column). */
export type PipeTarget =
  | { kind: "machine"; id: number; check: PipeCheck }
  | { kind: "support"; x: number; y: number; z: number; rise: number; on?: number; check: PipeCheck };

/** Where things stand for a new pipe support (as the server sees them). */
export interface PipeSupportAt {
  world: WorldGen;
  player: { x: number; y: number; z: number };
  machines: Iterable<MachineState>;
  floors: Parameters<typeof checkPlacement>[1]["structures"];
  felled: (tree: number) => boolean;
  fluid: Parameters<typeof checkPipe>[6];
}

/**
 * A new support aimed at (x, z) (squared up with `from` for a 90° pipe), raised `rise` or stacked on `on`'s column,
 * checked like a build and like a pipe, as the server will (server/pipes/PipeSystem.ts).
 */
export function pipeSupportTarget(
  from: MachineState,
  aim: { x: number; z: number },
  list: PipeState[],
  inv: Inventory,
  style: RouteStyle,
  at: PipeSupportAt,
  lift: { rise: number; on: MachineState | null },
  grade: Grade = 1,
  aSlot?: number,
): PipeTarget {
  const machines = [...at.machines];
  const free = { ...pipeSupportSpot(from, at.world, aim.x, aim.z, style, aSlot), rot: 0 };
  const floorY = (x: number, z: number, l: number) => floorTop(at.floors ?? [], x, z, l);
  const spot = pickSupportSpot(
    "pipe_support",
    free,
    { rise: lift.rise, on: lift.on?.id },
    lift.on ?? undefined,
    machines,
    at.world,
    floorY,
  );
  if (typeof spot === "string") {
    const fail: PipeCheck = { ok: false, reason: spot, path: null, cost: 0 };
    return { kind: "support", ...free, y: at.world.height(free.x, free.z), rise: 0, check: fail };
  }
  const { x, z, rise, level } = spot;
  const y = supportY(at.world, x, z, rise, floorY(x, z, level ?? at.player.y));
  const place = checkPlacement(at.world, {
    ...{ type: "pipe_support", x, z, from: level === undefined ? at.player : { ...at.player, y: level } },
    ...{ machines, felled: at.felled, structures: at.floors, rise },
  });
  const probe = { id: -1, type: "pipe_support" as const, x, z, rot: 0, y };
  const check = checkPipe(at.world, from, probe, list, inv, 1, at.fluid, style, grade, { aSlot });
  const blocked: PipeCheck = place.ok || !check.ok ? check : { ...check, ok: false, reason: place.reason };
  return { kind: "support", x, y: y ?? at.world.height(x, z), z, rise, on: lift.on?.id, check: blocked };
}

/** A click on `aimed` stacks a support on its column instead of joining it: with a height set, or on a through-run. */
export const stacksPipe = (aimed: MachineState | null, from: MachineState, list: PipeState[], rise: number) =>
  aimed?.type === "pipe_support" && aimed.id !== from.id && (rise > 0 || pipeLinksOf(aimed.id, list) >= 2);

/** No pipe started: what the crosshair is on, and whether a click starts there. */
export function startPipePrompt(aimed: MachineState | null, have: number): { prompt: InteractPrompt; ok: boolean } {
  const ok = !!aimed && MACHINES[aimed.type].pipeLinks > 0;
  if (!aimed)
    return {
      ok,
      prompt: { key: "💧", label: t("fieldMore.ppAim") },
    };
  const name = MACHINES[aimed.type].name;
  return {
    ok,
    prompt: ok
      ? { key: t("fieldUi.keyClick"), label: t("fieldMore.ppStart", { name, n: have }) }
      : { key: "✕", label: t("fieldMore.ppNone", { name }) },
  };
}

/** What a click would do while piping from a `fromType`, or why it would not; with the T hint. */
export function pipePrompt(
  fromType: MachineType,
  target: PipeTarget | null,
  have: number,
  style: RouteStyle,
): InteractPrompt {
  const hint = routeHint(style);
  if (!target) return { key: "💧", label: t("fieldMore.ppFrom", { name: MACHINES[fromType].name, hint }) };
  const up = target.kind === "support" ? ` · ${supportWord(target)} · ${heightHint()}` : "";
  if (!target.check.ok) return { key: "✕", label: `${target.check.reason}${up} · ${hint}` };
  const span = t("fieldMore.ppSpan", { len: target.check.path.length.toFixed(0), cost: target.check.cost, have });
  const click = t("fieldUi.keyClick");
  if (target.kind === "support")
    return {
      key: click,
      label: t("fieldMore.ppSupport", { word: supportWord(target), span, hint, height: heightHint() }),
    };
  return { key: click, label: t("fieldMore.ppConnect", { span, hint }) };
}
