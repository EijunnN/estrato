/**
 * Writes the sockets of every G11 machine into its Blender module (tools/blender/machines/<type>.py) from the game's
 * own tables, so a model's flanges, belt mouths and insulator are exactly where the game joins pipes, belts and cables.
 *
 *     bun tools/petro/ports.ts
 */
import { cablePost, GAUGE, petroParts, pivot } from "../../src/shared/petro/layout";
import { PETRO_MACHINES } from "../../src/shared/petro/machines";
import { PETRO_TYPES } from "../../src/shared/petro/types";

const n = (v: number) => String(Math.round(v * 1000) / 1000 + 0);
const tuple = (vs: Array<number | string>) => `(${vs.map((v) => (typeof v === "number" ? n(v) : v)).join(", ")})`;

for (const type of PETRO_TYPES) {
  const def = PETRO_MACHINES[type];
  const belts = (kind: "in" | "out") => def.ports.filter((p) => p.kind === kind).map((p) => tuple([p.x, p.y, p.z]));
  const flanges = (def.fluidPorts ?? []).map((p, i) =>
    tuple([p.x, p.y, p.z, p.yaw === undefined ? "None" : p.yaw, `"${p.flow}"`, p.lane ?? i]),
  );
  const first = def.pipePort;
  const cable = cablePost(type);
  const gauge = GAUGE[type];
  const lines = [
    `"""Sockets of ${type}: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""`,
    `NAME = "${type}"`,
    `R = ${n(def.radius)}`,
    `H = ${n(def.height)}`,
    `IN_PORTS = [${belts("in").join(", ")}]`,
    `OUT_PORTS = [${belts("out").join(", ")}]`,
    first ? `PIPE_PORT = ${tuple([first.x, first.y, first.z])}` : "",
    `# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)`,
    `PIPE_PORTS = [${flanges.join(", ")}]`,
    `CABLE = ${cable ? tuple(cable) : "None"}`,
    `PIVOT = ${tuple(pivot(type))}`,
    `GAUGE = ${gauge ? tuple(gauge) : "None"}`,
    `PARTS = [${petroParts(type)
      .map((p) => `"${p}"`)
      .join(", ")}]`,
    `ON_WATER = ${def.onWater ? "True" : "False"}`,
  ];
  await Bun.write(`tools/blender/machines/${type}.py`, `${lines.filter(Boolean).join("\n")}\n`);
}
console.log(`wrote ${PETRO_TYPES.length} socket modules`);
