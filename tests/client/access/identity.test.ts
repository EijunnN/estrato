import { expect, test } from "bun:test";
import {
  getOperatorToken,
  type KeyStore,
  MIN_TOKEN,
  newToken,
  setOperatorToken,
  validToken,
} from "../../../src/client/app/identity";
import { memoryStore } from "../../support/memoryStore";

test("a token is 32 random bytes in hex, made once and kept", () => {
  const t = newToken();
  expect(t).toMatch(/^[0-9a-f]{64}$/);
  expect(newToken()).not.toBe(t);
  const store = memoryStore();
  const first = getOperatorToken(store);
  expect(first).toMatch(/^[0-9a-f]{64}$/);
  expect(getOperatorToken(store)).toBe(first);
  expect([...store.map.values()]).toEqual([first]);
});

test("a pasted token must be long enough and free of spaces or odd characters", () => {
  expect(MIN_TOKEN).toBe(16);
  expect(validToken("  0123456789abcdef  ")).toBe("0123456789abcdef");
  for (const bad of ["", "corto", "0123456789abcde", "0123456789 abcdef", "ñandú-ñandú-ñandú", "x".repeat(257)])
    expect(validToken(bad)).toBeNull();
});

test("replacing the token takes another browser's identity; a bad one changes nothing", () => {
  const store = memoryStore();
  const mine = getOperatorToken(store);
  expect(setOperatorToken("demasiado corto", store)).toBe(false);
  expect(getOperatorToken(store)).toBe(mine);
  const other = newToken();
  expect(setOperatorToken(` ${other}\n`, store)).toBe(true);
  expect(getOperatorToken(store)).toBe(other);
});

test("with storage blocked the page still has one steady token", () => {
  const blocked: KeyStore = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {},
  };
  const t = getOperatorToken(blocked);
  expect(getOperatorToken(blocked)).toBe(t);
  expect(getOperatorToken(null)).toBe(t);
});
