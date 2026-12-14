import type { CampaignSystem } from "../../../src/server/campaign/CampaignSystem";
import type { RoomStore } from "../../../src/server/persist/RoomStore";
import type { TechSystem } from "../../../src/server/tech/TechSystem";
import type { Kind } from "../../../src/shared/orbit/catalog";
import { pilot } from "../../../src/shared/orbit/model";
import { createRoom, type FakeSocket, testKey } from "../../support/roomHarness";

/**
 * A campaign room (costs and locks on) with G7 sealed and phase 9 accepted: a station with the given modules, and
 * `crew` standing in it. `run` advances orbit and project together.
 */
export function horizonRig(name: string, db: RoomStore | null = null, modules: Kind[] = ["scope", "lab"]) {
  const r = createRoom(name, db, { sandbox: false });
  const inner = r.room as unknown as { tech: TechSystem; campaign: CampaignSystem; tick(dt: number): void };
  const orbit = r.room.orbit;
  const begin = () => {
    for (const t of ["orbit", "horizon"] as const) inner.tech.grantExpansion(t);
    inner.campaign.load({ phase: 9 });
    modules.forEach((kind, i) => {
      orbit.state.pieces.push({ kind, x: 18 + 6 * i, z: 18, rot: 0, target: 0, cycle: 0 });
    });
  };
  const crew = (who: string, zone: "station" | "eva" | "ground" | "deep" = "station") => {
    const s: FakeSocket = r.join(who);
    if (zone !== "ground") orbit.crew.set(testKey(who), { ...pilot(), zone });
    return s;
  };
  const run = (seconds: number, step = 0.5) => {
    for (let t = 0; t < seconds - 1e-9; t += step) orbit.tick(step);
  };
  const cmd = (s: FakeSocket, op: string, more: object = {}) => r.send(s, { t: "horizon", op, ...more });
  /** The whole room for some seconds, as the server runs it: machines and their networks, orbit and project. */
  const live = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.05) inner.tick.call(r.room, 0.05);
  };
  return { ...r, tech: inner.tech, campaign: inner.campaign, orbit, deep: orbit.deep, begin, crew, run, cmd, live };
}
