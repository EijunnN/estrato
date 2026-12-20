import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { fluidRoutes } from "../../../src/client/holo/codex/fluidView";
import { decks } from "../../../src/client/petro/access/decks";
import { pickPort } from "../../../src/client/pipes/ports/PortAim";
import { standingTop } from "../../../src/client/player/collision";
import { FLUID_KINDS } from "../../../src/shared/fluids/kinds";
import { outlets } from "../../../src/shared/hydraulics/lines";
import { PETRO_TYPES } from "../../../src/shared/petro/types";
import { pipeEnd } from "../../../src/shared/rules/pipes";
import { petroRig } from "../../support/petro/rig";

test("every fluid has a source and an industrial use in the codex", () => {
  for (const f of FLUID_KINDS) expect(new Set(fluidRoutes(f).map((r) => r.source))).toEqual(new Set([true, false]));
});
test("aim selects each flange of rotated plants and the free side of a triple rack", () => {
  const r = petroRig();
  for (const type of PETRO_TYPES) {
    const m = r.put(type);
    const count = outlets(type).length;
    if (count < 2) continue;
    for (const rot of [0, Math.PI / 2, Math.PI]) {
      m.rot = rot;
      for (let slot = 0; slot < count; slot++) {
        const p = pipeEnd(m, { height: () => 0 }, m, slot)!;
        const d = new Vector3(-p.dx, 0, -p.dz).normalize();
        if (!d.lengthSq()) d.set(0, 0, -1);
        const o = new Vector3(p.x, p.y, p.z).addScaledVector(d, -2);
        const used = type === "pipe_rack" && slot % 2 ? [r.pipe(m, r.put("pipe_support"), slot - 1)] : [];
        expect(pickPort({ height: () => 0 }, [m], o, d, 12, null, used)?.slot, `${type} ${slot}`).toBe(slot);
      }
    }
  }
});
test("walk tank spirals continuously and reach tower landings", () => {
  for (const type of ["tank2", "tank3", "tank4", "distiller"] as const) {
    const parts = decks({ type, x: 11, z: 20, rot: 1.2 }, 5);
    const feet = new Vector3(0, 5.3, 0);
    if (type === "distiller") {
      const ladders = parts.filter((p) => p.ladder);
      expect(ladders).toHaveLength(3);
      for (const l of ladders) expect(standingTop(parts, feet.set(l.x, l.top, l.z))).toBe(l.top);
    } else {
      const stairs = parts.filter((p) => p.ramp && p.ramp.high > p.ramp.low);
      for (const tread of stairs) {
        const y = standingTop(parts, feet.set(tread.x, feet.y, tread.z));
        expect(y).toBeGreaterThanOrEqual(feet.y);
        feet.y = y;
      }
      expect(feet.y).toBeCloseTo(5 + { tank2: 7, tank3: 11.4, tank4: 8 }[type], 0);
      for (const tread of stairs.reverse()) {
        const next = standingTop(parts, feet.set(tread.x, feet.y, tread.z));
        expect(Math.abs(next - feet.y)).toBeLessThan(0.45);
        feet.y = next;
      }
      expect(feet.y).toBeLessThan(5.5);
    }
  }
});
