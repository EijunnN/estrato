import { expect, test } from "bun:test";
import {
  inviteUrl,
  rememberRoom,
  roomKey,
  roomKeys,
  stashJoin,
  takeInviteKey,
  takeJoin,
} from "../../../src/client/app/roomKeys";
import { memoryStore } from "../../support/memoryStore";

test("an invite link carries the password only after #, which browsers never send to the server", () => {
  expect(inviteUrl("https://x.io", "plaza")).toBe("https://x.io/?room=plaza");
  expect(inviteUrl("https://x.io", "cripta", "a b&c")).toBe("https://x.io/?room=cripta#key=a%20b%26c");
});

test("#key=… is kept for the link's room and wiped from the address bar", () => {
  const store = memoryStore();
  const urls: string[] = [];
  const loc = { pathname: "/", search: "?room=cripta", hash: "#key=a%20b%26c" };
  expect(takeInviteKey(loc, (u) => urls.push(u), store)).toBe("a b&c");
  expect(urls).toEqual(["/?room=cripta"]);
  expect(roomKey("cripta", store)?.pass).toBe("a b&c");
  expect(takeInviteKey({ ...loc, hash: "" }, (u) => urls.push(u), store)).toBeNull();
  expect(takeInviteKey({ ...loc, hash: "#otra" }, (u) => urls.push(u), store)).toBeNull();
  expect(urls.length).toBe(1); // nothing to wipe
});

test("private rooms are remembered newest first, capped, and keep their password", () => {
  const store = memoryStore();
  rememberRoom({ room: "a", pass: "uno", sandbox: false, at: 1 }, store);
  rememberRoom({ room: "b", sandbox: true, at: 2 }, store);
  rememberRoom({ room: "a", sandbox: false, at: 3 }, store); // visited again without typing it
  expect(roomKeys(store).map((k) => [k.room, k.pass ?? null])).toEqual([
    ["a", "uno"],
    ["b", null],
  ]);
  for (let i = 0; i < 20; i++) rememberRoom({ room: `r${i}`, sandbox: false, at: 10 + i }, store);
  expect(roomKeys(store).length).toBe(12);
  store.setItem("estrato.rooms.v1", "{roto");
  expect(roomKeys(store)).toEqual([]);
});

test("what was asked before reloading into a room is handed back once, for that room only", () => {
  const store = memoryStore();
  stashJoin({ room: "cripta", pass: "x", private: true }, store);
  expect(takeJoin("otra", store)).toBeNull();
  stashJoin({ room: "cripta", pass: "x", private: true }, store);
  expect(takeJoin("cripta", store)).toEqual({ room: "cripta", pass: "x", private: true });
  expect(takeJoin("cripta", store)).toBeNull();
});
