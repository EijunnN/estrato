import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { Inventory, MachineState, PipeState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { checkPipe, type PipeCheck, pipeSupportSpot } from "../../shared/rules/pipes";
import { checkPlacement } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import { routeHint } from "../belts/beltPrompts";
import type { InteractPrompt } from "../systems/Interaction";

/** What the crosshair would join: a machine, or a new pipe support on the ground. */
export type PipeTarget =
  | { kind: "machine"; id: number; check: PipeCheck }
  | { kind: "support"; x: number; z: number; check: PipeCheck };

/** Where things stand for a new pipe support (as the server sees them). */
export interface PipeSupportAt {
  world: WorldGen;
  player: { x: number; y: number; z: number };
  machines: Iterable<MachineState>;
  floors: Parameters<typeof checkPlacement>[1]["structures"];
  felled: (tree: number) => boolean;
  fluid: Parameters<typeof checkPipe>[6];
}

/** A new support aimed at (x, z) (squared up with `from` for a 90° pipe), checked like a build and like a pipe. */
export function pipeSupportTarget(
  from: MachineState,
  aim: { x: number; z: number },
  list: PipeState[],
  inv: Inventory,
  style: RouteStyle,
  at: PipeSupportAt,
): PipeTarget {
  const spot = pipeSupportSpot(from, at.world, aim.x, aim.z, style);
  const place = checkPlacement(at.world, {
    ...{ type: "pipe_support", x: spot.x, z: spot.z, from: at.player },
    ...{ machines: at.machines, felled: at.felled, structures: at.floors },
  });
  const y = place.ok ? place.y : undefined;
  const probe = { id: -1, type: "pipe_support" as const, x: place.x, z: place.z, rot: 0, y };
  const check = checkPipe(at.world, from, probe, list, inv, 1, at.fluid, style);
  const blocked: PipeCheck = place.ok ? check : { ...check, ok: false, reason: place.reason };
  return { kind: "support", x: place.x, z: place.z, check: blocked };
}

/** What a click would do while piping from a `fromType`, or why it would not; with the T hint. */
export function pipePrompt(
  fromType: MachineType,
  target: PipeTarget | null,
  have: number,
  style: RouteStyle,
): InteractPrompt {
  const t = routeHint(style);
  if (!target)
    return { key: "💧", label: `Tubería desde ${MACHINES[fromType].name} · apunta a otra máquina o al suelo · ${t}` };
  if (!target.check.ok) return { key: "✕", label: `${target.check.reason} · ${t}` };
  const span = `${target.check.path.length.toFixed(0)} m · ${target.check.cost} de ${have} tuberías`;
  if (target.kind === "support")
    return { key: "CLIC", label: `Soporte y tubería · ${span} (+1 soporte) · ${t} · Clic der. terminar` };
  return { key: "CLIC", label: `Conectar · ${span} · ${t} · Clic der. terminar` };
}
