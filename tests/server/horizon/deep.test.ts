import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { BLOCKS, capacity, freshUmbra, LANE, SITE, sites, stability } from "../../../src/shared/horizon/deep";
import { reading } from "../../../src/shared/horizon/sim";
import { testKey } from "../../support/roomHarness";
import { horizonRig } from "./rig";

/** A rig with Umbra berthed at the base and `names` standing on its platform. */
function outpost(name: string, names: string[], db: RoomStore | null = null) {
  const a = horizonRig(name, db);
  a.begin();
  Object.assign(a.deep.state, { route: true, yard: 3, umbra: { ...freshUmbra(), at: "deep" } });
  const crew = names.map((n) => a.crew(n, "deep"));
  const suit = (n: string) => a.orbit.crew.get(testKey(n))!;
  return { ...a, h: a.deep.state, stock: a.orbit.state.stock, crew, suit };
}

test("the base grows block by block from what it holds, refunds what is removed and never strands a module", () => {
  const a = outpost("base", ["Ada"]);
  const [ada] = a.crew;
  const h = a.h;
  Object.assign(h.store, { orbital_alloy: 20, steel_beam: 8, heavy_frame: 4, antigrav_core: 1, field_stabilizer: 2 });
  const block = (kind: string, x: number, y: number) => a.cmd(ada!, "block", { kind, x, y });
  block("deck", 0, 8);
  expect(ada!.last("built")?.reason).toContain("casilla libre"); // the core is already floor
  block("deck", 0, 24);
  expect(ada!.last("built")?.reason).toBe("Debe tocar la plataforma");
  block("deck", 16, 3);
  expect(ada!.last("built")?.reason).toContain("casilla libre"); // off the 8 m grid
  block("deck", 16, 0);
  block("deck", 24, 0);
  block("depot", 32, 0);
  expect(ada!.last("built")?.reason).toBe("Acércate a menos de 24 m");
  Object.assign(a.suit("Ada"), { x: 20 });
  block("depot", 32, 0);
  block("anchor", 16, 8);
  block("anchor", 16, -8);
  expect([h.base.map((b) => b.kind).join(), ada!.last("built")?.reason]).toEqual([
    "deck,deck,depot,anchor",
    "Faltan materiales en la base",
  ]);
  expect(h.store).toMatchObject({ orbital_alloy: 20 - 2 - 2 - 6 - 4, steel_beam: 0, heavy_frame: 0, antigrav_core: 0 });
  expect(capacity(h.base)).toBe(2100);
  a.cmd(ada!, "unblock", { x: 24, y: 0 });
  expect(ada!.last("built")?.reason).toBe("Otros módulos se apoyan en este");
  h.store.coal = 1000;
  a.cmd(ada!, "unblock", { x: 32, y: 0 });
  expect(ada!.last("built")?.reason).toBe("Vacía antes el depósito");
  h.store.coal = 0;
  a.cmd(ada!, "unblock", { x: 32, y: 0 });
  a.cmd(ada!, "unblock", { x: 24, y: 0 });
  expect(h.base.map((b) => b.kind)).toEqual(["deck", "anchor"]);
  expect(h.store).toMatchObject({ orbital_alloy: 14, steel_beam: 4, heavy_frame: 4 }); // exactly what they cost
  a.room.dispose();
});

test("the singularity pulls a suit that leaves the anchored zone, a spent suit is brought back, and sites give data", () => {
  const a = outpost("deriva", ["Ada", "Leo"]);
  const [ada, leo] = a.crew;
  const h = a.h;
  const fly = (s: typeof ada, x: number, y: number, z: number, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) {
      a.cmd(s!, "move", { point: { x, y, z } });
      a.orbit.tick(0.1);
    }
  };
  fly(ada, 0, 0, 1, 2);
  expect(a.suit("Ada")).toMatchObject({ y: 0, oxygen: 100 });
  expect(a.suit("Ada").z).toBeCloseTo(12); // walking the deck at 6 m/s, suit topped up
  Object.assign(a.suit("Ada"), { x: 200, y: 40, z: 0 });
  Object.assign(a.suit("Leo"), { x: 30, y: 20, z: 0 });
  h.base.push({ kind: "anchor", x: 16, z: 0 });
  const z0 = [a.suit("Ada").z, a.suit("Leo").z];
  a.run(10, 0.1);
  expect(a.suit("Ada").z).toBeLessThan(z0[0]! - 10); // drifting toward the disc
  expect(a.suit("Leo").z).toBe(z0[1]!); // held by the anchor
  expect(a.suit("Ada").oxygen).toBeCloseTo(100 - 4.5, 1);
  a.cmd(leo!, "rescue", { index: ada!.last("welcome")!.id });
  expect([a.suit("Ada").x, a.suit("Ada").z, h.ledger.rescues]).toEqual([0, 0, 1]);
  Object.assign(a.suit("Ada"), { x: 0, y: 30, z: 60, oxygen: 1 });
  a.run(4, 0.1);
  expect([a.suit("Ada").y, a.suit("Ada").oxygen, h.ledger.rescues]).toEqual([0, 100, 2]); // never lost
  const site = sites(a.room.seed)[1]!;
  a.cmd(ada!, "scan");
  expect(ada!.last("built")?.reason).toBe("Acércate a un punto de investigación");
  Object.assign(a.suit("Ada"), site);
  a.cmd(ada!, "scan");
  a.cmd(ada!, "scan");
  expect([h.store.field_data, h.ledger.data, ada!.last("built")?.reason]).toEqual([
    SITE.DATA,
    SITE.DATA,
    expect.stringContaining("reposo"),
  ]);
  expect(stability(h.base, reading(1, 0))).toBeLessThan(0.75);
  a.room.dispose();
});

test("a supply lane moves 80 units per flight for one fusion cell, turns round when it cannot unload, and loses nothing", () => {
  const db = new RoomStore(":memory:");
  const a = outpost("ruta", ["Ada"], db);
  const [ada] = a.crew;
  const h = a.h;
  const total = () =>
    (a.stock.steel_beam ?? 0) + (h.store.steel_beam ?? 0) + (h.convoy?.item === "steel_beam" ? h.convoy.qty : 0);
  Object.assign(a.stock, { steel_beam: 200, fusion_cell: 3 });
  a.cmd(ada!, "lane", { item: "steel_beam" });
  expect(ada!.last("built")?.reason).toBe("La base necesita un depósito");
  h.base.push(
    { kind: "depot", x: 16, z: 0 },
    { kind: "anchor", x: 16, z: 8 },
    { kind: "anchor", x: 16, z: -8 },
    { kind: "anchor", x: -16, z: 0 },
  );
  a.cmd(ada!, "lane", { item: "steel_beam" });
  a.run(0.5);
  expect([h.convoy?.qty, a.stock.steel_beam, a.stock.fusion_cell, total()]).toEqual([LANE.QTY, 120, 2, 200]);
  a.run(20);
  a.room.save();
  a.room.dispose();
  const b = outpost("ruta", [], db); // restart with the convoy in flight
  const g = b.deep.state;
  expect([g.convoy?.qty, g.convoy?.left]).toEqual([LANE.QTY, LANE.S - 20]);
  b.run(LANE.S - 20);
  expect([g.store.steel_beam, g.supplied, g.ledger.freight, g.convoy]).toEqual([LANE.QTY, 1, LANE.QTY, undefined]);
  b.campaign.check();
  expect(b.campaign.state.done).toContain("umbra"); // anchored, stable and supplied
  // The next flight leaves, the depot is dismantled under it: it comes home with every unit.
  b.run(0.5);
  expect(g.convoy?.qty).toBe(LANE.QTY);
  g.base = g.base.filter((x) => x.kind !== "depot");
  b.run(LANE.S);
  expect([g.convoy?.back, g.store.steel_beam, b.orbit.state.stock.steel_beam]).toEqual([true, LANE.QTY, 40]);
  b.run(LANE.S + 1);
  expect([g.convoy, b.orbit.state.stock.steel_beam, g.ledger.freight, b.orbit.state.stock.fusion_cell]).toEqual([
    undefined,
    120,
    LANE.QTY,
    1,
  ]);
  // Without a cell nothing flies; a return lane brings goods back to the station.
  g.base.push({ kind: "depot", x: 16, z: 0 });
  b.orbit.state.stock.fusion_cell = 0;
  b.run(5);
  expect(g.convoy).toBeUndefined();
  Object.assign(b.orbit.state.stock, { fusion_cell: 1, steel_beam: 0 });
  g.lanes = [{ item: "steel_beam", out: false, priority: 1 }];
  b.run(LANE.S + 1);
  expect([g.store.steel_beam, b.orbit.state.stock.steel_beam]).toEqual([0, LANE.QTY]);
  expect(BLOCKS.depot.cost).toBeDefined();
  b.room.dispose();
  db.close();
});
