import { afterEach, expect, test } from "bun:test";
import { LocalWorlds } from "../../../src/client/local/LocalWorlds";
import { memoryDb } from "../../../src/client/local/saveDb";
import { NetClient } from "../../../src/client/net/NetClient";
import { PHASE_BRIEF } from "../../../src/shared/campaign/comms";
import { getLocale, setLocale, withLocale } from "../../../src/shared/i18n/locale";

afterEach(() => setLocale("es"));

/** The real client over a room that runs in the same page (offline play): both share the page's language. */
async function play(room: string) {
  const game = await new LocalWorlds(memoryDb()).open(room);
  const net = new NetClient(game.host.dial);
  const said: string[] = [];
  net.on("built", (b) => void (b.reason && said.push(b.reason)));
  net.on("comms", (c) => void said.push(c.text));
  await net.connect(room, "Ana", 200, false);
  /** Ask for a launch with no Nexus anywhere near, and wait for the room's refusal. */
  const refused = async () => {
    const n = said.length;
    net.send({ t: "phase_launch", nexusId: 999 });
    for (const t0 = Date.now(); said.length === n; await Bun.sleep(10))
      if (Date.now() - t0 > 5000) throw new Error("the room never answered");
    return said.at(-1);
  };
  const leave = async () => {
    net.close();
    await game.close();
  };
  return { said, refused, leave };
}

test("offline: the room answers in the language of the page, and follows it when it changes mid-game", async () => {
  const a = await play("idiomas");
  expect(a.said).toContain(PHASE_BRIEF[1]!);
  expect(await a.refused()).toBe("Acércate a un Nexo de investigación");
  setLocale("en"); // the switch in Settings
  expect(await a.refused()).toBe("Get closer to a Research Nexus");
  setLocale("es");
  expect(await a.refused()).toBe("Acércate a un Nexo de investigación");
  await a.leave();
}, 20_000);

test("a game started in English is briefed in English from the hello, and a closed link stops following the page", async () => {
  setLocale("en");
  const a = await play("english");
  expect(a.said).toContain(withLocale("en", () => PHASE_BRIEF[1]!));
  expect(await a.refused()).toBe("Get closer to a Research Nexus");
  await a.leave();
  setLocale("es"); // nothing left listening: no send on a closed link
  expect(getLocale()).toBe("es");
}, 20_000);
