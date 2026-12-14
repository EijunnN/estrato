import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { type CampaignState, freshCampaign } from "../../../src/shared/campaign/phases";
import { createRoom } from "../../support/roomHarness";

/** A saved room (format `v`) with a smelter (#1) and a nexus (#2), and `more` fields. */
function saved(v: number, more: object = {}) {
  const smelter = { id: 1, type: "smelter" as const, x: 0, z: 0, rot: 0, hue: 30, node: null };
  const nexus = { id: 2, type: "nexus" as const, x: 14, z: 0, rot: 0, hue: 30, node: null };
  const base = { v, deposits: [], branches: [], felled: [], machines: [smelter, nexus], cables: [], players: {} };
  return { ...base, next: { machine: 3, cable: 1 }, ...more };
}

test("the campaign is saved in SQLite (v15) and comes back in the welcome", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(15);
  const store = new RoomStore(":memory:");
  const campaign: CampaignState = {
    ...freshCampaign(),
    phase: 3,
    done: ["heavy_logistics"],
    cargo: { heavy_frame: 12 },
    flags: ["scan"],
  };
  store.save("orbita", saved(15, { campaign }));
  const r = createRoom("orbita", store, { sandbox: false });
  const ana = r.join("Ana");
  expect(ana.last("welcome")?.campaign).toEqual({ ...campaign, industryPending: true });
  expect(ana.last("comms")?.text).toContain("Fase 3"); // the briefing of the phase in play
  r.room.save();
  expect(store.load("orbita")).toMatchObject({ v: SAVE_VERSION, campaign });
  r.room.dispose();
  store.close();
});

test("saves from before v15 start at phase 1 and have their objectives checked at once", async () => {
  const store = new RoomStore(":memory:");
  store.save("vieja", saved(14));
  const r = createRoom("vieja", store, { sandbox: false });
  const ana = r.join("Ana");
  expect(ana.last("welcome")?.campaign).toEqual(freshCampaign());
  await Bun.sleep(120); // the first room tick
  expect(ana.last("campaign")?.campaign.done).toEqual(["smelt_nexus"]);
  r.room.save();
  expect(store.load("vieja")?.campaign?.done).toEqual(["smelt_nexus"]);
  r.room.dispose();
  store.close();
});

test("a broken campaign in a save is cleaned up rather than trusted", () => {
  const store = new RoomStore(":memory:");
  const bad = { phase: 99, done: ["nope", "recon"], cargo: { ferrite_ingot: -3, unobtainium: 5 }, flags: [7] };
  store.save("rota", saved(15, { campaign: bad }));
  const r = createRoom("rota", store, { sandbox: false });
  const w = r.join("Ana").last("welcome")?.campaign;
  expect(w?.phase).toBeLessThanOrEqual(4);
  expect(w?.cargo).not.toHaveProperty("unobtainium");
  expect(w?.flags).toEqual([]);
  r.room.dispose();
  store.close();
});
