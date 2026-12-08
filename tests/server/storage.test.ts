import { expect, test } from "bun:test";
import { buildRig, standing } from "../support/buildRig";

test("storage is shared: one player stores, another withdraws; 600 units at most; no dismantle into a full pack", () => {
  const { build, p: ana, sent } = buildRig({ logs: 650, ferrite_ingot: 40 });
  const beto = standing(2, { logs: 900 });
  const st = build.machines.add("storage", 1, 0, 0, 30, null);
  const use = (who: typeof ana, op: string, item: unknown, count?: number) =>
    build.handle(who, { t: "machine", id: st.id, op, item, count } as never);
  use(ana, "store", "ferrite_ingot", 15);
  use(ana, "store", "logs");
  expect(st.items).toEqual({ ferrite_ingot: 15, logs: 585 }); // 600 total
  expect(ana.inventory).toMatchObject({ ferrite_ingot: 25, logs: 65 });
  use(ana, "store", "ferrite_ingot");
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false, reason: "Almacén lleno (600)" });
  use(beto, "withdraw", "ferrite_ingot", 10);
  use(beto, "withdraw", "__proto__");
  expect(beto.inventory).toMatchObject({ ferrite_ingot: 10, logs: 900 });
  use(beto, "withdraw", "logs"); // only 99 fit under the 999 cap
  expect(st.items).toEqual({ ferrite_ingot: 5, logs: 486 });
  use(beto, "dismantle", undefined);
  expect(build.machines.all.has(st.id)).toBe(true);
  beto.inventory = {};
  use(beto, "dismantle", undefined);
  expect(beto.inventory).toEqual({ storage: 1, ferrite_ingot: 5, logs: 486 });
});
