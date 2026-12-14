import { afterEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { Audio } from "../../../src/client/audio/Audio";
import { type Line, lines } from "../../../src/client/aura/lines";
import { clipUrl, Voice } from "../../../src/client/aura/voice";
import { serveAsset } from "../../../src/server/http/assets";
import { LOCALES, setLocale } from "../../../src/shared/i18n/locale";
import { EN } from "../../../src/shared/i18n/messages/en";
import { ES } from "../../../src/shared/i18n/messages/es";
import { spanishIn } from "../../shared/i18n/spanish";

const KEYS = Object.keys(ES.auraSay) as Line[];
const file = (id: string, locale: string) => `assets/aura/${locale === "es" ? "" : `${locale}/`}${id}.mp3`;
const settle = () => new Promise((r) => setTimeout(r, 5));

/** A sound card that plays nothing and remembers what it was asked. */
function stage(fetched: string[], fail: "no" | "network" | "decode" = "no") {
  const stopped: number[] = [];
  const param = { setTargetAtTime() {} };
  const node = () => ({ gain: param, connect: <T>(to: T) => to, disconnect() {} });
  class Source {
    onended: (() => void) | null = null;
    context = ctx;
    connect = <T>(to: T) => to;
    disconnect() {}
    addEventListener() {}
    removeEventListener() {}
    start() {}
    stop(at: number) {
      stopped.push(at);
    }
  }
  const ctx = {
    state: "running",
    currentTime: 0,
    createGain: node,
    decodeAudioData: async (data: ArrayBuffer) => {
      if (fail === "decode") throw new Error("not audio");
      return data;
    },
  };
  class Filter {
    connect = <T>(to: T) => to;
    disconnect() {}
  }
  Object.assign(globalThis, { AudioBufferSourceNode: Source, BiquadFilterNode: Filter });
  globalThis.fetch = (async (url: string) => {
    fetched.push(url);
    if (fail === "network") throw new TypeError("offline");
    return new Response(new Uint8Array(8));
  }) as unknown as typeof fetch;
  const bus = { ctx, duck: node(), narration: node(), cleanup: new Set<() => void>() };
  const voice = new Voice({ bus: () => bus } as unknown as Audio);
  voice.volume(1);
  return { voice, stopped };
}

const realFetch = globalThis.fetch;
afterEach(() => {
  setLocale("es");
  globalThis.fetch = realFetch;
});

test("AURA has the same lines in both languages, and the English ones hold no Spanish", () => {
  expect(KEYS.length).toBe(63);
  expect(Object.keys(EN.auraSay)).toEqual(KEYS);
  expect(Object.keys(EN.auraDo)).toEqual(Object.keys(ES.auraDo));
  for (const key of KEYS) {
    expect(spanishIn(EN.auraSay[key])).toBeNull();
    expect(EN.auraSay[key]).not.toBe(ES.auraSay[key]);
  }
  for (const text of Object.values(EN.auraDo)) expect(spanishIn(text)).toBeNull();
  setLocale("en");
  expect(lines.intro).toBe(EN.auraSay.intro);
  setLocale("es");
  expect(lines.intro).toBe(ES.auraSay.intro);
});

test("every line has a real, compact .mp3 in each language, and no clip is left without a line", () => {
  for (const locale of LOCALES) {
    for (const key of KEYS) {
      const path = file(key, locale);
      expect(existsSync(path), path).toBe(true);
      const data = readFileSync(path);
      expect(data.length, path).toBeGreaterThan(8_000);
      expect(data.length, path).toBeLessThan(260_000);
      // An MPEG audio file starts with an ID3 tag or with a frame sync.
      const head = data.subarray(0, 3).toString("latin1");
      expect(head === "ID3" || (data[0] === 0xff && (data[1]! & 0xe0) === 0xe0), path).toBe(true);
      const res = serveAsset(new Request(`http://localhost${clipUrl(key, locale)}`));
      expect(res?.status, path).toBe(200);
      expect(res?.headers.get("Content-Type")).toBe("audio/mpeg");
    }
    const dir = locale === "es" ? "assets/aura" : `assets/aura/${locale}`;
    const clips = readdirSync(dir).filter((f) => f.endsWith(".mp3"));
    expect(clips.map((f) => f.slice(0, -4)).sort()).toEqual([...KEYS].sort());
  }
  expect(serveAsset(new Request("http://localhost/assets/aura/fr/intro.mp3"))).toBeNull();
});

test("the voice fetches the clip of the active language", async () => {
  expect(clipUrl("intro", "es")).toBe("/assets/aura/intro.mp3?v=3");
  expect(clipUrl("intro", "en")).toStartWith("/assets/aura/en/intro.mp3");
  const fetched: string[] = [];
  const { voice } = stage(fetched);
  await voice.play("intro");
  setLocale("en");
  voice.volume(1);
  await voice.play("intro");
  expect(fetched.map((u) => u.split("?")[0])).toEqual(["/assets/aura/intro.mp3", "/assets/aura/en/intro.mp3"]);
});

test("changing language mid-sentence silences the old clip; repeating speaks the new language", async () => {
  const fetched: string[] = [];
  const { voice, stopped } = stage(fetched);
  await voice.play("dawn_final");
  expect(voice.busy).toBe(true);
  voice.volume(1);
  expect(voice.busy).toBe(true);
  expect(stopped).toEqual([]);
  setLocale("en");
  voice.volume(1);
  expect(voice.busy).toBe(false);
  expect(stopped.length).toBe(1);
  await voice.play("dawn_final");
  expect(voice.busy).toBe(true);
  expect(fetched.at(-1)).toStartWith("/assets/aura/en/dawn_final.mp3");
});

test("a clip that cannot be fetched or decoded leaves the voice idle and throws nothing", async () => {
  for (const fail of ["network", "decode"] as const) {
    const { voice } = stage([], fail);
    await voice.play("intro");
    await settle();
    expect(voice.busy).toBe(false);
  }
});
