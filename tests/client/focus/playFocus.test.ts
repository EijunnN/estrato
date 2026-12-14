import { expect, test } from "bun:test";
import { pauseState } from "../../../src/client/core/playFocus";

test("joining or losing capture never opens options, even before blur", () => {
  for (const active of [true, false]) {
    expect(pauseState(false, "release", active)).toBeFalse();
    expect(pauseState(false, "capture", active)).toBeFalse();
  }
});

test("only a foreground escape outside chat opens options", () => {
  expect(pauseState(false, "escape", false)).toBeFalse();
  expect(pauseState(false, "escape", true)).toBeTrue();
});

test("an intentional pause survives blur until the player resumes", () => {
  expect(pauseState(true, "release", false)).toBeTrue();
  expect(pauseState(true, "capture", true)).toBeFalse();
});
