import { beforeAll, expect, test } from "bun:test";
import type * as THREE from "three";
import type { PlayerController } from "../../../src/client/player/PlayerController";

/** A page with a canvas that draws nothing: enough for the wrist computer's screen. */
beforeAll(async () => {
  const { loadCharacter } = await import("../../../src/client/character/characterLibrary");
  await loadCharacter(await Bun.file("assets/character/character.glb").arrayBuffer());
  const ink: unknown = new Proxy(() => ink, { get: () => ink, set: () => true });
  const canvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ink, addEventListener() {} });
  Object.assign(globalThis, { document: { createElement: canvas } });
});

const STILL = {
  sprinting: false,
  horizontalSpeed: 0,
  crouchT: 0,
  onGround: true,
  bobPhase: 0,
  vel: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  bobTime: 0,
  grounded: true,
} as unknown as PlayerController;

async function rig() {
  const { ViewModel } = await import("../../../src/client/player/viewmodel/ViewModel");
  const { ViewModelAnimator } = await import("../../../src/client/player/viewmodel/ViewModelAnimator");
  const vm = new ViewModel(200);
  const anim = new ViewModelAnimator(vm, STILL);
  const run = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      each?.();
      anim.update(1 / 60);
    }
  };
  /** Drawn only if it and everything above it are visible. */
  const drawn = (o: THREE.Object3D): boolean => o.visible && (o.parent ? drawn(o.parent) : true);
  const pick = () => vm.tool.children.filter((o) => o.type === "Mesh" || o.type === "Group");
  const arms = (vm as unknown as { arms: { side: 1 | -1; upper: THREE.Object3D; hand: THREE.Object3D }[] }).arms;
  const right = arms.find((a) => a.side === 1)!;
  const left = arms.find((a) => a.side === -1)!;
  return { vm, anim, run, drawn, pick, right, left };
}

test("H puts the pick and the right arm away, and they stay away frame after frame", async () => {
  const { vm, anim, run, drawn, pick, right, left } = await rig();
  run(1); // the opening draw
  expect(anim.holstered).toBe(false);
  expect(pick().every(drawn)).toBe(true);
  expect(drawn(right.hand)).toBe(true);

  anim.toggleHolster();
  run(1);
  expect(anim.holstered).toBe(true);
  expect(vm.stowed).toBe(true);
  // Every frame the game says again whether the rig shows (on foot: yes): the pick must not come back with it.
  run(2, () => vm.setVisible(true));
  expect(pick().some(drawn)).toBe(false);
  expect(drawn(right.hand) || drawn(right.upper)).toBe(false);
  expect(vm.root.visible).toBe(true);
  expect(drawn(left.hand)).toBe(true);
});

test("opening and closing Q, driving and the zipline never bring a stowed pick back", async () => {
  const { vm, anim, run, drawn, pick, right, left } = await rig();
  run(1);
  anim.toggleHolster();
  run(1);

  // Q: the left arm comes up with the wrist computer, the right hand stays empty and away.
  anim.menuT = 1;
  run(1, () => vm.setVisible(true));
  expect(drawn(left.upper) && drawn(left.hand)).toBe(true);
  expect(pick().some(drawn)).toBe(false);
  expect(drawn(right.hand)).toBe(false);
  anim.menuT = 0;
  run(1, () => vm.setVisible(true));
  expect(pick().some(drawn)).toBe(false);

  // At the wheel the rig is hidden, with the menu open it shows; back on foot the pick is still away.
  run(0.5, () => vm.setVisible(false));
  run(0.5, () => vm.setVisible(true));
  expect(pick().some(drawn)).toBe(false);
  expect(anim.holstered).toBe(true);

  // The zipline takes both hands; letting go leaves things as they were.
  vm.hold(true);
  run(0.3, () => vm.setVisible(true));
  expect(pick().some(drawn)).toBe(false);
  expect(drawn(right.hand)).toBe(true);
  vm.hold(false);
  run(0.3, () => vm.setVisible(true));
  expect(pick().some(drawn)).toBe(false);
  expect(drawn(right.hand)).toBe(false);

  // A swing asked for with the pick away does nothing.
  anim.swing();
  expect(anim.swinging).toBe(false);

  // Only H brings it back.
  anim.toggleHolster();
  run(1, () => vm.setVisible(true));
  expect(anim.holstered).toBe(false);
  expect(pick().every(drawn)).toBe(true);
  expect(drawn(right.hand) && drawn(right.upper)).toBe(true);
  anim.swing();
  expect(anim.swinging).toBe(true);
});
