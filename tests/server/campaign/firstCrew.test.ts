import { expect, test } from "bun:test";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

function setup() {
  const r = campaignRig({ ferrite_ingot: 42 });
  const q = { ...r.p, info: { ...r.p.info, id: 2, name: "Kai" }, inventory: { ferrite_ingot: 40 } };
  const cycle = (p = r.p) => r.campaign.handle(p, { t: "first_job" });
  const jobs = () => r.heard.filter((m) => m.t === "firstCrew").at(-1)?.jobs;
  return { ...r, q, cycle, jobs };
}
test("a late arrival sees active work, can choose the free task and leave without locking cargo", () => {
  const { campaign, p, q, cycle, jobs, heard } = setup();
  cycle();
  heard.length = 0;
  campaign.greet(q);
  expect(jobs()).toEqual([{ id: p.info.id, name: p.info.name, item: "ferrite_ingot" }]);
  cycle(q);
  expect(jobs()?.map((j) => j.item)).toEqual(["ferrite_ingot", "copper_ingot"]);
  campaign.crew.leave(p.info.id);
  expect(jobs()?.map((j) => j.id)).toEqual([q.info.id]);
  cycle(q);
  expect(jobs()).toEqual([]);
});
test("manual and belt deliveries share one limit even across operators and restarts", () => {
  const { campaign, cycle, p, q, jobs } = setup();
  cycle();
  cycle(q);
  expect(campaign.deliver("ferrite_ingot")).toBe(true);
  expect(campaign.contribute(q, "ferrite_ingot")).toBe(40);
  expect(campaign.contribute(p, "ferrite_ingot")).toBe(19);
  expect(p.inventory.ferrite_ingot).toBe(23);
  expect(campaign.deliver("ferrite_ingot")).toBe(false);
  expect(jobs()?.map((j) => j.item)).toEqual(["copper_ingot"]);
  const other = setup();
  other.campaign.load(campaign.save());
  other.campaign.greet(other.p);
  expect(other.jobs()).toBeUndefined();
  expect(other.campaign.state.cargo.ferrite_ingot).toBe(60);
  other.cycle();
  expect(other.jobs()?.[0]?.item).toBe("copper_ingot");
});
test("no first jobs in sandbox or later phases", () => {
  const { campaign, tech, cycle, jobs } = setup();
  tech.state.sandbox = true;
  cycle();
  tech.state.sandbox = false;
  campaign.state.phase = 2;
  cycle();
  expect(jobs()).toBeUndefined();
});

test("room broadcasts claims and releases a disconnected operator's job", () => {
  const { room, join, send, leave } = createRoom("first-link", null, { sandbox: false });
  try {
    const ana = join("Ana"),
      cycle = { t: "first_job" };
    send(ana, cycle);
    const bo = join("Bo", 50, { lang: "en" });
    expect(bo.all("firstCrew").at(-1)?.jobs[0]?.name).toBe("Ana");
    send(bo, cycle);
    expect(ana.all("firstCrew").at(-1)?.jobs).toEqual(bo.all("firstCrew").at(-1)?.jobs);
    leave(ana);
    expect(
      bo
        .all("firstCrew")
        .at(-1)
        ?.jobs.map((j) => j.name),
    ).toEqual(["Bo"]);
  } finally {
    room.dispose();
  }
});
