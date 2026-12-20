import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { freshSector } from "../../../src/shared/horizon/corona";
import { DAWN, requirements } from "../../../src/shared/horizon/dawn";
import { freshUmbra } from "../../../src/shared/horizon/deep";
import { through } from "../../../src/shared/industry/contracts";
import { horizonRig } from "./rig";

/** Six finished sectors, anchors, a supply lane, and nine gravity fields (21.6 MW) on a ground receiver. */
function colony(name: string, db: RoomStore | null = null) {
  const a = horizonRig(name, db, []);
  a.begin();
  const h = a.deep.state;
  Object.assign(h, { route: true, yard: 3, umbra: { ...freshUmbra(), at: "deep" } });
  for (const s of h.grid.sectors)
    Object.assign(s, freshSector(), { spine: 1, arc: 3, lens: 1, radiator: 3, converter: 1, transmitter: 1 });
  h.base.push({ kind: "anchor", x: 16, z: 0 }, { kind: "anchor", x: -16, z: 0 }, { kind: "anchor", x: 0, z: 16 });
  h.lanes.push({ item: "fusion_cell", out: true, priority: 2 });
  const sim = a.orbit.factory.machines;
  sim.industry.load({ step: through(9) });
  const rx = sim.add("beam_receiver", 200, 0, 0, 0, null);
  let last = rx.id;
  for (let i = 0; i < 9; i++) {
    const m = Object.assign(sim.add("gravity_field", 208 + i * 6, 40, 0, 0, null), { field: 2 as const, reach: 32 });
    sim.addCable(last, m.id, 3);
    last = m.id;
  }
  const names = () =>
    requirements(h)
      .filter((q) => !q.ok)
      .map((q) => q.name);
  return { ...a, h, names };
}

test("the commissioning asks for a crown that is running, not just built, and says what is missing and why", () => {
  const a = colony("requisitos");
  const { h } = a;
  const eva = a.crew("Eva");
  expect(a.names()).toHaveLength(5);
  expect(requirements(h)[0]!.text).toContain("0 de 6");
  a.cmd(eva, "arm", { index: 1 });
  expect(eva.last("built")?.reason).toContain("Requisitos pendientes: Sectores sincronizados");
  expect(h.dawn.armed).toEqual([0, 0, 0]);
  h.grid.buffer = 2000;
  for (let i = 0; i < 6; i++) a.cmd(eva, "start", { index: i });
  a.live(DAWN.SYNC_S + 2);
  expect(a.names()).toEqual(["Logística automática", "Entrega neta sostenida"]);
  expect(requirements(h)[4]!.text).toContain("sostenidos"); // 21.6 MW are flowing: the clock is what is missing
  h.supplied = 3; // three convoys delivered (lanes.ts; tested in deep.test.ts)
  a.live(DAWN.FLOW_S - DAWN.SYNC_S + 4);
  expect(a.names()).toEqual([]);
  // A sector that overheats breaks the cooling and the phase at once, and the console says which is which.
  a.cmd(eva, "cool", { index: 3 });
  for (let t = 0; h.grid.sectors[3]!.on && t < 900; t++) a.live(1);
  expect(a.names()).toEqual(["Sectores sincronizados", "Refrigeración estable"]);
  expect(requirements(h)[0]!.text).toContain("1 en parada");
  a.cmd(eva, "arm", { index: 1 });
  expect(h.dawn.armed).toEqual([0, 0, 0]);
  a.room.dispose();
});

test("three operators in three regions light the crown once: repeats change nothing, a restart mid-sequence resumes it", () => {
  const db = new RoomStore(":memory:");
  const a = colony("amanecer", db);
  const { h } = a;
  const [ana, bo, cy] = [a.crew("Ana", "deep"), a.crew("Bo"), a.crew("Cy", "ground")];
  a.campaign.load({ phase: 9, done: ["echo", "umbra"] }); // G8.1 and G8.2 behind them (echo.test.ts, deep.test.ts)
  h.grid.buffer = 2000;
  h.supplied = 3;
  for (let i = 0; i < 6; i++) a.cmd(bo, "start", { index: i });
  a.live(DAWN.FLOW_S + 6);
  expect(a.names()).toEqual([]);
  a.cmd(ana, "arm", { index: 0 });
  a.cmd(bo, "arm", { index: 1 });
  a.cmd(bo, "arm", { index: 1 });
  a.live(2);
  expect([h.dawn.at, h.dawn.by]).toEqual([0, ["Ana", "Bo", ""]]);
  a.cmd(ana, "arm", { index: 7 });
  expect(ana.last("built")?.reason).toBe("Estación de mando desconocida");
  // The last key, turned twice in the same instant by two people: one event.
  a.cmd(cy, "arm", { index: 2 });
  a.cmd(ana, "arm", { index: 2 });
  a.live(0.6);
  const at = h.dawn.at;
  expect(at).toBeGreaterThan(0);
  expect(h.dawn.by).toEqual(["Ana", "Bo", "Cy"]);
  for (const s of [ana, bo, cy]) for (let i = 0; i < 3; i++) a.cmd(s, "arm", { index: i });
  a.live(20);
  expect([h.dawn.at, h.dawn.done]).toEqual([at, false]);
  expect(a.campaign.state.done).not.toContain("dawn");
  a.room.save();
  a.room.dispose();
  // The server restarts twenty seconds in: the sequence goes on from the same second, for whoever comes back.
  const b = horizonRig("amanecer", db, []);
  const g = b.deep.state;
  expect([g.dawn.at, g.dawn.done, Math.round(g.clock - g.dawn.at)]).toEqual([at, false, 20]);
  const dee = b.join("Dee");
  expect(dee.last("welcome")?.horizon?.dawn.at).toBe(at);
  b.live(DAWN.S - 20);
  expect(g.dawn.done).toBeTrue();
  b.campaign.check();
  expect([b.campaign.state.done.includes("dawn"), b.campaign.state.completed]).toEqual([true, true]);
  const sum = g.dawn.summary!;
  expect(sum).toMatchObject({ arcs: 18, blocks: 3, receivers: 1, crew: ["Dee"], trips: 0 });
  expect(sum.deliveredMJ).toBeGreaterThan(21 * DAWN.FLOW_S);
  expect(sum.peakKW).toBeGreaterThan(21000);
  // Afterwards the crown keeps working and nothing can be lit twice.
  b.cmd(dee, "arm", { index: 1 });
  expect(dee.last("built")?.reason).toBe("La Corona de Horizonte ya está en servicio");
  const frozen = structuredClone(sum);
  b.live(5);
  expect(g.dawn.summary).toEqual(frozen);
  expect(g.grid.flow.ground).toBeGreaterThan(21);
  b.room.dispose();
  db.close();
});

test("one operator can commission alone: AURA covers the stations in other regions after a moment", () => {
  const a = colony("solo");
  const { h } = a;
  const eva = a.crew("Eva");
  h.grid.buffer = 2000;
  h.supplied = 3;
  for (let i = 0; i < 6; i++) a.cmd(eva, "start", { index: i });
  a.live(DAWN.FLOW_S + 6);
  for (let i = 0; i < 3; i++) a.cmd(eva, "arm", { index: i });
  a.live(1);
  expect([h.dawn.at, h.dawn.by]).toEqual([0, ["AURA · Eva", "Eva", "AURA · Eva"]]);
  a.live(DAWN.ASSIST_S);
  expect(h.dawn.at).toBeGreaterThan(0);
  // A key nobody follows up lapses instead of waiting armed for ever.
  const b = colony("caduca");
  const max = b.crew("Max");
  Object.assign(b.h.grid, { buffer: 2000 });
  b.h.supplied = 3;
  for (let i = 0; i < 6; i++) b.cmd(max, "start", { index: i });
  b.live(DAWN.FLOW_S + 6);
  b.cmd(max, "arm", { index: 1 });
  b.live(DAWN.ARM_S + 2);
  expect([b.h.dawn.armed, b.h.dawn.at]).toEqual([[0, 0, 0], 0]);
  a.room.dispose();
  b.room.dispose();
});

test("delivery must hold until AURA turns the last key", () => {
  const a = colony("corte");
  const { h } = a;
  const eva = a.crew("Eva");
  h.grid.buffer = 2000;
  h.supplied = 3;
  for (let i = 0; i < 6; i++) a.cmd(eva, "start", { index: i });
  a.live(DAWN.FLOW_S + 6);
  for (let i = 0; i < 3; i++) a.cmd(eva, "arm", { index: i });
  expect(h.dawn.armed.every(Boolean)).toBeTrue();
  a.cmd(eva, "stop", { index: 0 });
  a.live(DAWN.ASSIST_S + 1);
  expect(h.dawn.at).toBe(0);
  expect(h.dawn.armed).toEqual([0, 0, 0]);
  expect(h.dawn.by).toEqual(["", "", ""]);
  a.room.dispose();
});
