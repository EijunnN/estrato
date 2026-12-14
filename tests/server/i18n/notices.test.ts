import { afterEach, expect, test } from "bun:test";
import { BlueprintSystem } from "../../../src/server/blueprints/BlueprintSystem";
import { reportHandler } from "../../../src/server/http/report";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { readSaveFile } from "../../../src/server/persist/saveFile";
import { blueprintCost } from "../../../src/shared/blueprints/transform";
import { LOCALES, setLocale, withLocale } from "../../../src/shared/i18n/locale";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { block } from "../blueprints/module";
import { frontierRig } from "../frontier/rig";

afterEach(() => setLocale("es"));

/** A powered roboport with bots and an empty room around it, whose announcements are written once per language. */
function yard() {
  const rig = frontierRig();
  const tower = rig.add("roboport", 34, -12, { input: { constructor_bot: 4 } });
  rig.feed(tower);
  const ana = rig.join("Ana", 4, -12);
  rig.run(0.3);
  const heard = { es: [] as ServerMsg[], en: [] as ServerMsg[] };
  rig.deps.announce = (write) => {
    for (const locale of LOCALES) heard[locale].push(withLocale(locale, write));
  };
  return { ...rig, tower, ana, heard };
}

test("a job the bots give up is told to the room in each language, and so is the name of a takedown", () => {
  const y = yard();
  const wall = y.add("storage", 20, -12);
  y.frontier.handle(y.ana, { t: "robot_dismantle", targets: [{ kind: "machine", id: wall.id }] } as never);
  const named = (l: "es" | "en") => y.heard[l].flatMap((m) => (m.t === "robot_jobs" ? m.list.map((j) => j.name) : []));
  expect([named("es"), named("en")]).toEqual([["Desmontaje"], ["Teardown"]]);
  // What is kept (and saved) names no language: a takedown is named when it is sent.
  expect(JSON.stringify(y.frontier.robots.save())).not.toContain("Desmontaje");
  withLocale("en", () => expect(y.frontier.robots.views()[0]?.name).toBe("Teardown"));
  y.frontier.handle(y.ana, { t: "robot_cancel", id: 1 } as never);
  const ended = (l: "es" | "en") => y.heard[l].flatMap((m) => (m.t === "robot_end" ? [m.reason] : []));
  expect([ended("es"), ended("en")]).toEqual([["Obra cancelada por Ana"], ["Job cancelled by Ana"]]);
});

test("a blueprint its player cannot pay falls to the bots whatever language it is stamped in", () => {
  for (const locale of LOCALES) {
    const y = yard();
    y.add("storage", 30, -34, { items: blueprintCost(block) });
    const prints = new BlueprintSystem(y.build, y.deps);
    withLocale(locale, () => {
      prints.handle(y.ana, { t: "bp_save", bp: block });
      prints.handle(y.ana, { t: "bp_stamp", id: block.id, x: 4, y: 2, z: -12, rot: 0 }); // empty pockets
    });
    expect([locale, y.last("bp_result")]).toMatchObject([locale, { ok: true, robots: true }]);
  }
});

test("the report endpoint answers in the language the page asks with, Spanish when it says none", async () => {
  const send = reportHandler(new RoomStore(":memory:").reports);
  const post = (query: string) =>
    send(new Request(`http://localhost/api/report${query}`, { method: "POST", body: "{nope" }), "9.9.9.9");
  const said = async (query: string) => ((await (await post(query)).json()) as { error: string }).error;
  expect(await said("")).toBe("Reporte inválido.");
  expect(await said("?lang=en")).toBe("Invalid report.");
  expect(await said("?lang=xx")).toBe("Reporte inválido.");
});

test("a save file that cannot be read says why in the language in use", () => {
  const why = (text: string) => {
    try {
      readSaveFile(text);
    } catch (e) {
      return (e as Error).message;
    }
  };
  expect(why("{nope")).toBe("El archivo no es un JSON válido.");
  expect(withLocale("en", () => why("{nope"))).toBe("The file is not valid JSON.");
});
