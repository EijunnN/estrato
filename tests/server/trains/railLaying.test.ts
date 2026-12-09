import { expect, test } from "bun:test";
import { WORLD } from "../../../src/shared/data/constants";
import type { MachineState } from "../../../src/shared/net/protocol";
import { checkPlacement, PILLAR_DECK } from "../../../src/shared/rules/placement";
import { RAIL, railEnd } from "../../../src/shared/trains/railCurve";
import { checkRail, pillarProbe, railCost } from "../../../src/shared/trains/rails";
import { buildRig } from "../../support/buildRig";
import { world } from "../../support/trainRig";

type Site = { x: number; z: number; rot: number; px: number; pz: number };

/** A spot for a station and a point `d` m ahead of its +Z rail port where a pillar can carry the line on. */
function site(d: number, wet: boolean, near: [number, number] = [0, 0]): Site {
  for (let r = 10; r < 260; r += 6)
    for (let a = 0; a < 6.28; a += 0.2)
      for (const rot of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        const x = near[0] + Math.cos(a) * r;
        const z = near[1] + Math.sin(a) * r;
        if (!checkPlacement(world, { type: "train_station", x, z, from: { x, z }, machines: [] }).ok) continue;
        const s = { id: 1, type: "train_station" as const, x, z, rot, node: null };
        const e = railEnd(s, 0, world);
        const [px, pz] = [e.x + e.dx * d, e.z + e.dz * d];
        if (world.height(px, pz) < WORLD.SEA_LEVEL !== wet) continue;
        const pillar = { type: "rail_pillar" as const, x: px, z: pz, from: { x: px, z: pz }, machines: [s] };
        if (!checkPlacement(world, pillar).ok) continue;
        if (checkRail(world, s, pillarProbe(world, s, px, pz), [], { rail: 99 }, 1).ok) return { x, z, rot, px, pz };
      }
  throw new Error("no site for a station near the origin");
}

/** The station built by a player standing on it, who then walks to `at`. */
function start(w: Site, rail = 40) {
  const r = buildRig({ train_station: 1, rail });
  r.p.state = { ...r.p.state, x: w.x, z: w.z };
  r.build.handle(r.p, { t: "build", item: "train_station", x: w.x, z: w.z, rot: w.rot });
  const st = [...r.build.machines.all.values()][0] as MachineState;
  st.rot = w.rot; // the kit is built facing the way asked
  const walk = (x: number, z: number) => Object.assign(r.p.state, { x, z });
  return { ...r, st, walk };
}

test("a rail from a station to open ground places a pillar facing along it, for ceil(m / 6) rails plus one", () => {
  const w = site(24, false);
  const r = start(w);
  r.walk(w.px, w.pz);
  r.build.handle(r.p, { t: "railPillar", from: r.st.id, x: w.px, z: w.pz });
  const rails = [...r.build.railway.rails.all.values()];
  const pillar = [...r.build.machines.all.values()].find((m) => m.type === "rail_pillar");
  expect([rails.length, pillar?.x, pillar?.z, r.sent.at(-1)]).toEqual([
    1,
    w.px,
    w.pz,
    { t: "railed", ok: true, end: pillar?.id },
  ]);
  const rail = rails[0];
  expect(rail?.cost).toBe(railCost(rail?.length ?? 0));
  expect(rail?.length ?? 0).toBeGreaterThanOrEqual(RAIL.MIN_SPAN);
  expect(r.p.inventory.rail).toBe(40 - (rail?.cost ?? 0) - 1);
  expect([rail?.a, rail?.aPort, rail?.b, rail?.bPort]).toEqual([r.st.id, 0, pillar?.id ?? -1, 1]);
  // The line goes on from the pillar's far port; joining the same two again is refused.
  const ahead = railEnd(pillar as MachineState, 0, world);
  const [nx, nz] = [ahead.x + ahead.dx * 20, ahead.z + ahead.dz * 20];
  r.walk(nx, nz);
  r.build.handle(r.p, { t: "railPillar", from: pillar?.id ?? -1, x: nx, z: nz });
  const next = [...r.build.railway.rails.all.values()].at(-1);
  if ((r.sent.at(-1) as { ok?: boolean }).ok) expect([next?.a, next?.aPort]).toEqual([pillar?.id, 0]);
  r.build.handle(r.p, { t: "rail", a: r.st.id, b: pillar?.id ?? -1 });
  expect(r.sent.at(-1)).toEqual({ t: "railed", ok: false, reason: "Ya están unidos" });
});

test("rails are 8 to 48 m long", () => {
  const w = site(24, false);
  const r = start(w);
  const e = railEnd(r.st, 0, world);
  for (const [d, reason] of [
    [3, /^Demasiado corta: \d+ m \(mín\. 8 m\)$/],
    [70, /^Demasiado larga: \d+ m \(máx\. 48 m\)$/],
  ] as const) {
    r.walk(e.x + (e.dx * d) / 2, e.z + (e.dz * d) / 2);
    r.build.handle(r.p, { t: "railPillar", from: r.st.id, x: e.x + e.dx * d, z: e.z + e.dz * d });
    expect((r.sent.at(-1) as { reason?: string }).reason ?? "").toMatch(reason);
  }
  expect([r.build.railway.rails.all.size, r.p.inventory.rail]).toEqual([0, 40]);
});

test("taking a rail up gives back its rails and the pillar it leaves bare, or nothing if they do not fit", () => {
  const w = site(24, false);
  const r = start(w);
  r.walk(w.px, w.pz);
  r.build.handle(r.p, { t: "railPillar", from: r.st.id, x: w.px, z: w.pz });
  const rail = [...r.build.railway.rails.all.values()][0];
  const left = r.p.inventory.rail ?? 0;
  r.p.inventory.rail = 998;
  r.build.handle(r.p, { t: "unrail", rail: rail?.id ?? -1 });
  expect([(r.sent.at(-1) as { reason?: string }).reason, r.build.railway.rails.all.size]).toEqual([
    "Inventario lleno: no caben las vías",
    1,
  ]);
  r.p.inventory.rail = left;
  r.build.handle(r.p, { t: "unrail", rail: rail?.id ?? -1 });
  expect([r.build.railway.rails.all.size, r.p.inventory.rail, [...r.build.machines.all.values()].length]).toEqual([
    0, 40, 1,
  ]);
});

test("over water a pillar stands 2.5 m above the sea and the rail crosses on it: a bridge", () => {
  const w = site(26, true, [90, 0]);
  const r = start(w);
  r.walk(w.px, w.pz);
  r.build.handle(r.p, { t: "railPillar", from: r.st.id, x: w.px, z: w.pz });
  const pillar = [...r.build.machines.all.values()].find((m) => m.type === "rail_pillar");
  expect([r.sent.at(-1), pillar?.y]).toEqual([
    { t: "railed", ok: true, end: pillar?.id },
    WORLD.SEA_LEVEL + PILLAR_DECK,
  ]);
  expect(world.height(w.px, w.pz)).toBeLessThan(WORLD.SEA_LEVEL);
  expect(railEnd(pillar as MachineState, 1, world).y).toBeCloseTo(WORLD.SEA_LEVEL + PILLAR_DECK + RAIL.Y, 5);
});
