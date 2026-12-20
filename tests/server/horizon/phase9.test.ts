import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LAUNCHED, PHASE_BRIEF } from "../../../src/shared/campaign/comms";
import { contractHint, contractPhase, LAST_EXPANSION } from "../../../src/shared/campaign/expansions";
import { sanitizeCampaign } from "../../../src/shared/campaign/phases";
import { techDone } from "../../../src/shared/data/tech";
import { HORIZON_PHASE } from "../../../src/shared/horizon/catalog";
import { sanitize } from "../../../src/shared/horizon/model";
import { through } from "../../../src/shared/industry/contracts";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

test("phase 9 opens at a nexus only once G7 is sealed, grants its technology and ends with its last objective", () => {
  const { campaign, tech, build, p, heard } = campaignRig();
  const nexus = build.machines.add("nexus", 3, 0, 0, 0, null);
  const begin = () => campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  expect([LAST_EXPANSION, contractPhase("horizon"), contractHint("horizon")]).toEqual([
    9,
    9,
    "Inicia la fase 9 en el Nexo",
  ]);
  campaign.load({ phase: 8, done: ["scope"] });
  begin();
  expect([campaign.state.phase, techDone(tech.state, "horizon")]).toEqual([8, false]); // G7 still in play
  campaign.load({ phase: 8, completed: true });
  begin();
  expect([campaign.state.phase, campaign.state.completed, techDone(tech.state, "horizon")]).toEqual([9, false, true]);
  expect(heard).toContainEqual({ t: "comms", text: PHASE_BRIEF[9]! });
  expect(sanitizeCampaign({ phase: 9, done: ["echo", "scope"] }).done).toEqual(["echo"]);
  expect(Object.keys(HORIZON_PHASE.cargo)).toHaveLength(0);
  for (const d of ["echo", "umbra", "corona"] as const) campaign.record(d);
  campaign.check();
  expect([campaign.state.done.length, campaign.state.completed]).toEqual([3, false]);
  expect(campaign.launch(p, nexus)).toBe("Faltan objetivos operativos de la fase"); // nothing to launch by hand
  campaign.record("dawn");
  campaign.check();
  expect(campaign.state.completed).toBeFalse();
  build.machines.industry.load({ step: through(9) });
  campaign.check();
  expect(campaign.state.completed).toBeTrue();
  expect(heard.filter((m) => m.t === "comms" && m.text === LAUNCHED[9]!)).toHaveLength(1);
  campaign.check();
  expect(heard.filter((m) => m.t === "comms" && m.text === LAUNCHED[9]!)).toHaveLength(1);
  begin();
  expect(campaign.state.phase).toBe(9); // nothing after it
});

test("a v24 room that finished G7 keeps its station, observatory and recipes, and starts the project fresh", () => {
  const db = new RoomStore(":memory:");
  const a = createRoom("g7", db);
  a.room.orbit.state.pieces.push(
    { kind: "scope", x: 18, z: 18, rot: 0, target: 0, cycle: 0 },
    { kind: "lab", x: 24, z: 18, rot: 0, target: 5, cycle: 0.4 }, // 5 % 2: the dark core, as it was before G8
    { kind: "assemble", x: 30, z: 18, rot: 0, target: 3, cycle: 0 },
    { kind: "extractor", x: 36, z: 18, rot: 0, target: 7, cycle: 0 },
  );
  a.room.orbit.state.stock.dark_core = 2;
  a.room.save();
  a.room.dispose();
  const old = db.load("g7")!;
  expect(old.v).toBe(26);
  old.v = 24;
  delete old.horizon; // as a server before G8 wrote it
  db.save("g7", old);
  const b = createRoom("g7", db);
  expect(b.room.orbit.state.pieces.map((x) => [x.kind, x.target])).toEqual([
    ["scope", 0],
    ["lab", 1],
    ["assemble", 0],
    ["extractor", 7],
  ]);
  expect(b.room.orbit.state.stock.dark_core).toBe(2);
  expect(b.room.orbit.deep.state).toEqual(sanitize(undefined));
  b.room.orbit.state.pieces[1]!.target = 2; // the deep navigator, chosen after G8
  b.room.save();
  b.room.dispose();
  const c = createRoom("g7", db);
  expect(c.room.orbit.state.pieces[1]!.target).toBe(2); // not folded again
  c.room.dispose();
  db.close();
});

test("a broken or hostile save of the project becomes a safe one", () => {
  const s = sanitize({
    clock: -5,
    az: 9,
    lens: "x",
    auto: true,
    probes: [{ slot: 2 }, { slot: 2 }, { slot: 99 }, null],
    ledger: { data: 3, x: 1 },
  });
  expect(s).toMatchObject({ clock: 0, az: 1, lens: 0, auto: false, servo: false, route: false });
  expect(s.probes).toEqual([{ slot: 2, health: 1, data: 0 }]);
  expect(s.ledger).toMatchObject({ data: 3, probesLost: 0 });
  expect(Object.hasOwn(s.ledger, "x")).toBeFalse();
});
