import { expect, test } from "bun:test";
import { type Facts, tutorial } from "../../../src/client/aura/guide";
import { lines } from "../../../src/client/aura/lines";
import { serveAsset } from "../../../src/server/http/assets";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";

const machine = (id: number, type: MachineType) => blankMachine({ id, type, x: 0, z: 0, rot: 0, hue: 0, node: null });
function start(): Facts {
  return {
    inv: {},
    tech: freshTech(),
    machines: [],
    cables: [],
    belts: [],
    queue: [],
    moved: false,
    scanned: false,
    visited: false,
    crew: false,
    wiring: false,
    laying: false,
    placing: null,
  };
}
test("AURA follows actual movement, scanning, ingredients, queue and placement", () => {
  const f = start();
  expect(tutorial(f).line).toBe("move");
  f.moved = true;
  expect(tutorial(f).line).toBe("scan");
  f.scanned = true;
  expect(tutorial(f).target).toBe("ore");
  f.inv.ferrite_ore = 30;
  expect(tutorial(f).target).toBe("branches");
  f.inv.branches = 9;
  expect(tutorial(f).craft).toBe("extractor");
  f.queue.push("extractor");
  expect(tutorial(f).line).toBe("wait");
  f.inv.extractor = 1;
  expect(tutorial(f).use).toBe("extractor");
  f.placing = "extractor";
  expect(tutorial(f).target).toBe("ore");
});
test("AURA uses crew, electrical networks, smelting, research and both belt endpoints", () => {
  const f = start();
  f.crew = f.moved = f.scanned = true;
  const drill = machine(1, "extractor"),
    gen = machine(2, "generator"),
    furnace = machine(3, "smelter");
  f.machines.push(drill, gen);
  expect(tutorial(f).line).toBe("visit");
  f.visited = true;
  f.inv = { cable: 1, branches: 5 };
  expect(tutorial(f).use).toBe("cable");
  f.cables.push({ id: 1, a: 1, b: 2, cost: 1 });
  expect(tutorial(f).button).toBe("op:fuel:branches");
  drill.powered = furnace.powered = true;
  f.machines.push(furnace);
  expect(tutorial(f).line).toBe("load");
  furnace.output = { ferrite_ingot: 2 };
  expect(tutorial(f).line).toBe("take");
  f.inv.ferrite_ingot = 40;
  f.machines.push(machine(4, "nexus"));
  expect(tutorial(f).button).toBe("research");
  f.tech.active = "logistics";
  expect(tutorial(f).button).toBe("op:contribute");
  f.tech.unlocked.push("logistics");
  expect(tutorial(f).craft).toBe("belt");
  f.inv.belt = 10;
  f.placing = "belt";
  f.laying = true;
  expect(tutorial(f).line).toBe("inlet");
  f.belts.push({ from: 1, to: 3 });
  expect(tutorial(f).line).toBe("connect");
  f.belts.push({ from: 3, to: 4 });
  expect(tutorial(f).line).toBe("success");
});
test("All Spanish captions have locally served MPEG audio, including numbered phases", () => {
  for (const key of Object.keys(lines)) {
    const res = serveAsset(new Request(`http://localhost/assets/aura/${key}.mp3?v=3`));
    expect(res?.status).toBe(200);
    expect(res?.headers.get("Content-Type")).toBe("audio/mpeg");
  }
  expect(serveAsset(new Request("http://localhost/assets/aura/private.json"))).toBeNull();
});
