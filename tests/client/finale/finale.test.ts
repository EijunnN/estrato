import { expect, test } from "bun:test";
import * as T from "three";
import { Audio } from "../../../src/client/audio/Audio";
import { type ColonySummary, colonyMetrics } from "../../../src/client/campaign/finale/ColonySummary";
import { FinaleSequence, finaleFrame } from "../../../src/client/campaign/finale/FinaleSequence";
import { disposeTree } from "../../../src/client/campaign/finale/model";
import { OrbitalStation, stationStage } from "../../../src/client/campaign/finale/OrbitalStation";
import { Ark } from "../../../src/client/campaign/finale/rocketMesh";
import { CameraRig } from "../../../src/client/player/CameraRig";
import { PlayerController } from "../../../src/client/player/PlayerController";
import type { Session } from "../../../src/client/session/Session";
import { Colliders } from "../../../src/client/world/physics/Colliders";
import { Ground } from "../../../src/client/world/streaming/Ground";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { WorldGen } from "../../../src/shared/world/worldgen";

const machine = (type: MachineType) =>
  blankMachine({ id: 1, type, x: 0, z: 0, rot: 0, hue: 0, node: null, recipe: null });
test("station follows the eye at a constant distance and persists after completion", () => {
  const stage = new T.Group();
  const station = new OrbitalStation(stage, new T.Vector3(0, 0.4, -0.92));
  for (let i = 0; i <= 4; i++) {
    const n = stationStage({ phase: Math.min(4, i + 1), completed: i === 4 });
    expect(n).toBe(i);
    const eye = new T.Vector3(30 * i, i, 76 * i);
    station.update(0.2, eye, n);
    expect(station.root.position.distanceTo(eye)).toBeCloseTo(860);
    expect(station.root.children[i]?.visible).toBe(true);
  }
  expect(station.root.children[3]?.visible).toBe(false);
  station.pulseDock(true);
  station.update(0.4, new T.Vector3(), 4);
  expect(station.root.children.at(-1)?.visible).toBe(true);
  station.update(4, new T.Vector3(), 4);
  expect(station.root.children.at(-1)?.visible).toBe(false);
  disposeTree(station.root);
});

test("countdown and the four acts have stable boundaries", () => {
  expect([1, 2, 3, 4, 5, 6].map((t) => finaleFrame(t).cue)).toEqual([
    "T-05",
    "T-04",
    "T-03",
    "T-02",
    "T-01",
    "DESPEGUE",
  ]);
  for (const [key, t] of [
    ["lift", 6],
    ["separated", 14],
    ["docked", 21],
    ["summary", 22],
    ["done", 26],
  ] as const) {
    expect(finaleFrame(t - 0.001)[key]).toBe(false);
    expect(finaleFrame(t)[key]).toBe(true);
  }
});
test("five spent stages separate at 300 m and the capsule reaches orbit", () => {
  const ship = new Ark(),
    top = new T.Vector3(0, 5, 0),
    target = new T.Vector3(460, 540, 380);
  ship.pose(14, top, target);
  expect(ship.lower).toHaveLength(5);
  expect(ship.carrier.position.y - top.y).toBeCloseTo(301);
  ship.pose(16, top, target);
  expect(ship.upper.plume.visible).toBe(true);
  for (const part of ship.lower) expect(part.mesh.position.distanceTo(ship.carrier.position)).toBeGreaterThan(20);
  ship.pose(21, top, target);
  expect(ship.carrier.position.distanceTo(target)).toBeLessThan(0.01);
  disposeTree(ship.root);
});
test("coarse frames trigger each cue once and release every launch buffer and material", () => {
  const stage = new T.Group();
  const station = new OrbitalStation(stage, new T.Vector3(0.8, 0.6, 0));
  station.update(0.1, new T.Vector3(), 3);
  const view = { group: new T.Group(), ringBoost: 0 };
  let shakes = 0,
    shown = 0;
  const s = {
    machines: { placed: new Map([[1, { state: machine("nexus"), view }]]) },
    menu: { isOpen: false },
    rig: { eyePosition: new T.Vector3(), addShake: () => shakes++ },
  } as unknown as Session;
  const panel = { dialog: { open: false }, cue: () => {}, show: () => shown++ } as unknown as ColonySummary;
  const seq = new FinaleSequence(stage, station, s, new Audio(), panel, () => 2);
  seq.start(1, "Ana", false, 0);
  seq.start(1, "Luis", true, 5);
  expect(stage.children).toHaveLength(2);
  let resources = 0,
    disposed = 0;
  stage.children[1]!.traverse((o) => {
    if (o instanceof T.Mesh) {
      const material: T.Material = o.material;
      for (const obj of [o.geometry as T.BufferGeometry, material]) {
        resources++;
        obj.addEventListener("dispose", () => disposed++);
      }
    }
  });
  expect(resources).toBeGreaterThan(20);
  for (const time of [5, 6.1, 7, 14.1, 21.1, 22.1, 23, 26.2, 28]) seq.update(time * 1000);
  expect(shown).toBe(1);
  expect(shakes).toBe(1);
  expect(disposed).toBe(resources);
  expect(view.ringBoost).toBe(0);
  expect(stage.children).toEqual([station.root]);
  disposeTree(station.root);
});
test("summary excludes battery discharge and distinguishes deployed drones from ports", () => {
  const stats = Object.fromEntries(
    colonyMetrics(
      [
        { ...machine("reactor"), working: true, load: 0.5 },
        { ...machine("battery"), flow: -220 },
        { ...machine("drone_port"), hasDrone: true },
        machine("drone_port"),
      ],
      { structures: 9, belts: 7, pipes: 6, rails: 4, trains: 2, tech: 12, operators: 3 },
    ),
  );
  expect(stats).toMatchObject({
    "Generación actual": "1.5 MW",
    "Máquinas operativas": 1,
    "Drones desplegados": 1,
    Estructuras: 9,
    Cintas: 7,
    Tuberías: 6,
    "Tramos de vía": 4,
    Trenes: 2,
    Tecnologías: 12,
    Operadores: 3,
  });
});
test("seismic shake decays without changing the player's view angles", () => {
  const player = new PlayerController(new Ground(new WorldGen(1)), new Colliders(), {
    onStep() {},
    onLand() {},
    onJump() {},
  });
  const cam = new T.PerspectiveCamera();
  const rig = new CameraRig(cam, player);
  rig.addShake(1);
  rig.update(0.016, 1);
  const initial = cam.quaternion.angleTo(new T.Quaternion());
  expect(initial).toBeGreaterThan(0.001);
  for (let i = 0; i < 360; i++) rig.update(1 / 60, 1);
  expect(cam.quaternion.angleTo(new T.Quaternion())).toBeLessThan(initial * 0.001);
  expect([player.yaw, player.pitch]).toEqual([0, 0]);
});
