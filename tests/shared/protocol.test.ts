import { describe, expect, test } from "bun:test";
import {
  decodeClientState,
  decodeSnapshot,
  encodeClientState,
  encodeSnapshot,
  PlayerFlags,
} from "../../src/shared/net/protocol";

describe("protocol", () => {
  test("client state round-trips", () => {
    const s = { x: 12.5, y: -3.25, z: 100, yaw: 1.5, pitch: -0.4, flags: PlayerFlags.Grounded | PlayerFlags.Mining };
    const d = decodeClientState(new Uint8Array(encodeClientState(s)))!;
    expect(d.flags).toBe(s.flags);
    for (const k of ["x", "y", "z", "yaw", "pitch"] as const) expect(d[k]).toBeCloseTo(s[k], 4);
  });

  test("rejects malformed / non-finite state", () => {
    expect(decodeClientState(new Uint8Array(5))).toBeNull();
    const bad = encodeClientState({ x: NaN, y: 0, z: 0, yaw: 0, pitch: 0, flags: 0 });
    expect(decodeClientState(new Uint8Array(bad))).toBeNull();
  });

  test("snapshot round-trips", () => {
    const entries = [
      { id: 1, x: 1, y: 2, z: 3, yaw: 0.1, pitch: 0.2, flags: 1 },
      { id: 65535, x: -1, y: -2, z: -3, yaw: -0.1, pitch: -0.2, flags: 31 | PlayerFlags.Zipline | PlayerFlags.Driving },
    ];
    const d = decodeSnapshot(encodeSnapshot(1234.5, entries))!;
    expect(d.time).toBe(1234.5);
    expect(d.entries.map((e) => e.id)).toEqual([1, 65535]);
    expect(d.entries[1]!.flags).toBe(31 | PlayerFlags.Zipline | PlayerFlags.Driving);
  });

  test("the activity flags past the first byte (menu, zipline, driving) travel both ways", () => {
    const flags = PlayerFlags.Grounded | PlayerFlags.Thrusting | PlayerFlags.Menu | PlayerFlags.Zipline;
    const state = { x: 1, y: 2, z: 3, yaw: 0, pitch: 0, flags };
    expect(decodeClientState(new Uint8Array(encodeClientState(state)))?.flags).toBe(flags);
    expect(encodeClientState(state).byteLength).toBe(23); // one opcode, five floats, sixteen flag bits
  });
});
