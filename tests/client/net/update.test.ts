import { afterEach, expect, test } from "bun:test";
import { autoReconnect, awaitUpdate, dropKind, REPLACED, RESTART, rejoinUrl } from "../../../src/client/net/reconnect";
import { setLocale } from "../../../src/shared/i18n/locale";
import { spanishIn } from "../../shared/i18n/spanish";

afterEach(() => setLocale("es"));

type Health = { ok: boolean; boot?: string };

/** The page's side of a reconnect, by hand: each `tick` runs the wait that is pending. */
function stage(answers: Health[]) {
  const shown: string[] = [];
  const went: string[] = [];
  const waits: number[] = [];
  let pending: (() => unknown) | null = null;
  let asked = 0;
  const next = () => answers[Math.min(asked++, answers.length - 1)] ?? { ok: false };
  const deps = {
    health: async () => next(),
    alive: async () => next().ok,
    go: (url: string) => void went.push(url),
    show: (text: string) => void shown.push(text),
    wait: (ms: number, then: () => unknown) => {
      waits.push(ms);
      pending = then;
    },
  };
  const tick = async () => {
    const run = pending;
    pending = null;
    await run?.();
  };
  return { deps, shown, went, waits, tick, asked: () => asked };
}

test("a closed connection is read for what it is: a deploy, another session, or a drop", () => {
  expect([REPLACED, RESTART]).toEqual([4005, 1012]);
  expect(dropKind(1012, false)).toBe("update");
  expect(dropKind(1006, true)).toBe("update"); // the notice arrived, the close code did not survive a proxy
  expect(dropKind(1006, false)).toBe("lost");
  expect(dropKind(1001, false)).toBe("lost");
  expect(dropKind(4005, false)).toBe("replaced");
  expect(dropKind(4005, true)).toBe("replaced"); // a duplicate session never comes back, deploy or not
});

test("during an update the old server never counts: the page reloads only when a new boot answers", async () => {
  const old = { ok: true, boot: "run-1" };
  const { deps, shown, went, tick } = stage([
    old,
    { ok: false, boot: "run-1" },
    { ok: false },
    { ok: true, boot: "run-2" },
  ]);
  awaitUpdate("mi sala", "run-1", deps);
  expect(shown).toEqual([
    "Se está desplegando una nueva versión de Estrato. Tu progreso está guardado; volverás a esta sala automáticamente…",
  ]);
  await tick(); // the old process, still answering
  await tick(); // the old process stopping (503)
  await tick(); // nothing listening
  expect(went).toEqual([]);
  expect(shown.length).toBe(4);
  expect(shown.at(-1)).toContain("esperando al servidor nuevo");
  await tick(); // the new server
  expect(went).toEqual([rejoinUrl("mi sala")]);
  expect(went[0]).toBe("/?room=mi%20sala&autoplay"); // same room, no password in the address
  await tick();
  expect(went.length).toBe(1);
});

test("without knowing the boot, the server must be seen down before an answer counts as the new one", async () => {
  const { deps, went, tick } = stage([{ ok: true }, { ok: true }, { ok: false }, { ok: true }]);
  awaitUpdate("sala", undefined, deps);
  await tick();
  await tick();
  expect(went).toEqual([]);
  await tick();
  await tick();
  expect(went).toEqual(["/?room=sala&autoplay"]);
});

test("a server that keeps answering as itself is not waited for forever, and the looks stay gentle", async () => {
  const { deps, went, waits, tick, asked } = stage([{ ok: true, boot: "same" }]);
  awaitUpdate("sala", "same", deps);
  for (let i = 0; i < 20 && !went.length; i++) await tick();
  expect(went).toEqual(["/?room=sala&autoplay"]);
  expect(asked()).toBe(12);
  expect(Math.min(...waits)).toBeGreaterThanOrEqual(1000);
  expect(Math.max(...waits)).toBeLessThanOrEqual(4000);
});

test("the notice is calm and in the player's language; its button and stop() work", async () => {
  setLocale("en");
  const a = stage([{ ok: false }]);
  let now: () => void = () => {};
  awaitUpdate("room", "run-1", {
    ...a.deps,
    show: (text, run) => {
      a.shown.push(text);
      now = run;
    },
  });
  await a.tick();
  expect(a.shown[0]).toBe(
    "A new version of Estrato is being deployed. Your progress is saved; you will return to this room automatically…",
  );
  expect(a.shown.filter((x) => spanishIn(x))).toEqual([]);
  expect(a.shown.join(" ")).not.toMatch(/lost|error|not responding/i);
  now();
  expect(a.went).toEqual(["/?room=room&autoplay"]);

  const b = stage([{ ok: true, boot: "run-2" }]);
  const stop = awaitUpdate("room", "run-1", b.deps);
  stop();
  await b.tick();
  expect(b.went).toEqual([]);
});

test("an ordinary drop keeps its own behaviour: the first answer from the server brings the player back", async () => {
  const { deps, shown, went, tick } = stage([{ ok: false }, { ok: true, boot: "run-1" }]);
  autoReconnect("sala", "Conexión perdida", deps);
  expect(shown[0]).toBe("Conexión perdida. Reconectando…");
  await tick();
  expect(went).toEqual([]);
  expect(shown.at(-1)).toContain("Servidor sin respuesta");
  await tick();
  expect(went).toEqual(["/?room=sala&autoplay"]);
});
