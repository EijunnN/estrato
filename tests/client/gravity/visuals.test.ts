import { expect, test } from "bun:test";
import { Color, Group, Mesh, MeshBasicMaterial } from "three";
import { timbreOf } from "../../../src/client/audio/machines/timbres";
import { GravityFx, lateFx } from "../../../src/client/gravity/GravityFx";
import { GravityWorld, soft } from "../../../src/client/gravity/GravityWorld";
import { TransitYard } from "../../../src/client/gravity/transitYard";
import { gravityClick } from "../../../src/client/gravity/ui/gravityControls";
import { gravityFace, gravityHeader, gravityLook } from "../../../src/client/gravity/ui/gravityFaces";
import { machineCollider } from "../../../src/client/machines/footprint";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import type { StructureState } from "../../../src/shared/data/structures";
import { GRAVITY_MACHINES } from "../../../src/shared/gravity/catalog";
import { FIELD } from "../../../src/shared/gravity/fields";
import type { MachineState } from "../../../src/shared/net/protocol";

const TYPES = Object.keys(GRAVITY_MACHINES) as MachineType[];
const machine = (type: MachineType, id: number, more: Partial<MachineState> = {}) =>
  Object.assign(blankMachine({ type, id, x: id * 10, z: 0, rot: 0, hue: 0, node: null }), more);
const ON = { working: true, powered: true, load: 1, fill: 0 };

test("every G6 rotor turns only while its machine works, and the hologram carries no lights", () => {
  for (const type of TYPES) {
    const group = new Group();
    const rotor = new Mesh();
    const asked: string[] = [];
    const fx = GravityFx.for(type, (part) => (asked.push(part) ? rotor : rotor), group)!;
    expect(asked).toEqual([`${type}_rotor`]);
    fx.apply({ ...ON, working: false }, 0.1, 0.1, 0);
    expect(rotor.rotation.y).toBe(0);
    fx.apply(ON, 0.1, 0.2, 1);
    expect(rotor.rotation.y).toBeGreaterThan(0);
    const lights = group.children.length;
    expect(lights).toBe(type === "grav_lift" || type === "hover_pad" ? 0 : 2);
    if (lights) {
      const [heart, wave] = group.children as [Mesh, Mesh];
      expect([heart.visible, wave.visible]).toEqual([true, true]);
      fx.apply({ working: false, powered: false, load: 0, fill: 0 }, 0.1, 0.3, 1);
      expect([heart.visible, wave.visible]).toEqual([false, false]); // dark without power
    }
    fx.dispose();
    expect(group.children).toHaveLength(0);
    const ghost = new Group();
    lateFx(type, () => new Mesh(), ghost, new MeshBasicMaterial());
    expect([ghost.children.length, ghost.userData.field]).toEqual([
      0,
      type === "gravity_field" ? FIELD.DEFAULT : undefined,
    ]);
  }
  expect(GravityFx.for("assembler", () => new Mesh(), new Group())).toBeNull();
});

test("displays, headers and sounds tell each machine's state: working, starved, unlinked, adrift", () => {
  const synth = machine("graviton_synth", 1, { working: true, powered: true, progress: 0.4, output: { graviton: 3 } });
  expect(gravityFace(synth, 1)).toMatchObject({ tone: "ok", status: "SINTETIZANDO", side: "3", bar: 0.4 });
  expect(gravityFace(synth, 0.5)).toMatchObject({ tone: "warn", note: "Energía al 50 %" });
  expect(gravityFace(machine("field_forge", 2, { powered: true }), 1)).toMatchObject({
    status: "EN ESPERA",
    big: "SIN PIEZA",
  });
  const field = machine("gravity_field", 3, { powered: true, working: true, field: 2, reach: 24 });
  expect(gravityFace(field, 1)).toMatchObject({
    status: "CAMPO ACTIVO",
    big: "CASI CERO",
    side: "24 m",
    note: "8 % de gravedad",
  });
  expect(gravityHeader({ ...field, field: 0 })[0]).toBe("CAMPO APAGADO");
  const coupler = machine("grav_coupler", 4, { powered: true, channel: 3, items: { coal: 20 } });
  expect(gravityFace(coupler, 1)).toMatchObject({ status: "SIN ENLACE", big: "CANAL 3", side: "TX" });
  expect(gravityFace({ ...coupler, droneMode: "receive", stored: 9 }, 1)).toMatchObject({
    status: "RECIBIENDO",
    side: "RX",
    note: "9 entregados",
  });
  expect(gravityLook(coupler).fill).toBeGreaterThan(0);
  expect(gravityHeader(machine("grav_anchor", 5))[0]).toBe("SIN RED");
  expect(gravityHeader(machine("grav_anchor", 5, { powered: true, working: true }))[0]).toBe("SOSTENIENDO");
  expect(gravityHeader({ ...synth, adrift: true })[0]).toBe("BLOQUEO DE EMERGENCIA");
  expect(gravityLook({ ...synth, adrift: true }).working).toBeFalse(); // paused where it stands
  expect(gravityFace(machine("grav_lift", 6), 1)).toBeNull(); // no display on these
  const tones = TYPES.map((t) => timbreOf(t, 1)!);
  expect(new Set(tones.map((t) => t.base)).size).toBe(TYPES.length); // each sings its own note
  for (const t of tones) {
    expect(t.wave).toBe("sine");
    expect(t.drone + t.humGain + t.noiseGain).toBeLessThan(0.16); // quiet: a base full of them must not tire
  }
});

test("the page's buttons become gravity_set messages, stepping the radius and the channel", () => {
  const field = machine("gravity_field", 7, { reach: 16 });
  expect(gravityClick("op:take", field)).toBeUndefined(); // not one of its own
  expect(gravityClick("grav:field:2", field)).toEqual({ t: "gravity_set", id: 7, field: 2 });
  expect(gravityClick("grav:reach:1", field)).toEqual({ t: "gravity_set", id: 7, reach: 16 + FIELD.STEP });
  expect(gravityClick("grav:reach:-1", field)).toEqual({ t: "gravity_set", id: 7, reach: 16 - FIELD.STEP });
  const coupler = machine("grav_coupler", 8, { channel: 2 });
  expect(gravityClick("grav:channel:1", coupler)).toEqual({ t: "gravity_set", id: 8, channel: 3 });
  expect(gravityClick("grav:mode:receive", coupler)).toEqual({ t: "gravity_set", id: 8, mode: "receive" });
  expect(gravityClick("grav:mode:sideways", coupler)).toBeNull();
  expect(gravityClick("grav:field:1", undefined)).toBeNull();
});

test("the world shows a field's reach while it works or is configured, lift columns, links and held decks", () => {
  const field = machine("gravity_field", 1, { field: 1, reach: 24, working: true, y: 5 });
  const lift = machine("grav_lift", 2, { working: true });
  const [from, to] = [machine("grav_coupler", 3, { partner: 4 }), machine("grav_coupler", 4, { droneMode: "receive" })];
  const anchor = machine("grav_anchor", 5, { working: true });
  const machines = [field, lift, from, to, anchor];
  const floors: StructureState[] = [0, 1, 2].map((i) => ({
    id: i + 1,
    type: "grav_foundation",
    x: 40 + i * 8,
    y: 30,
    z: 0,
    rot: 0,
  }));
  floors.push({ id: 9, type: "grav_foundation", x: 400, y: 30, z: 0, rot: 0 }); // out of every anchor's reach
  const world = new GravityWorld({ footprints: () => machines, floors, placed: new Map() }, () => 0);
  const frame = (machineOpen: number | null = null) => ({
    player: { pos: { x: 200, y: 0, z: 0 } },
    menu: { isOpen: machineOpen !== null, sel: { machine: machineOpen } },
    build: { active: false, group: new Group() },
  });
  world.update(0.1, frame());
  const curtains = world.group.children.filter(
    (o): o is Mesh => o instanceof Mesh && o.geometry.type === "CylinderGeometry",
  );
  const [dome, column] = curtains as [Mesh, Mesh];
  expect(curtains).toHaveLength(2);
  expect([dome.visible, dome.scale.x, dome.position.x, dome.position.y]).toEqual([true, 24, 10, 4]);
  expect([column.visible, column.position.x, column.scale.y]).toEqual([true, 20, 48]);
  const [held, adrift] = world.group.children.filter((o) => "count" in o) as unknown as [
    { count: number },
    { count: number },
  ];
  expect([held.count, adrift.count]).toEqual([3, 1]); // violet under the held ones, amber under the one adrift
  const beams = world.group.children.find((o) => o.type === "LineSegments") as Mesh;
  expect(beams.geometry.getAttribute("position").count).toBe(2);
  // Switched off it disappears, unless its page is open: then the player sees what they are setting.
  field.working = lift.working = false;
  world.update(0.1, frame());
  expect([dome.visible, column.visible]).toEqual([false, false]);
  world.update(0.1, frame(field.id));
  expect(dome.visible).toBeTrue();
  // Placing one shows the default radius around the hologram.
  const build = { active: true, group: new Group() };
  const holo = new Group();
  holo.userData.field = FIELD.DEFAULT;
  holo.position.set(70, 2, 0);
  build.group.add(holo);
  world.update(0.1, { ...frame(), build });
  expect([dome.visible, dome.scale.x, dome.position.x]).toEqual([true, FIELD.DEFAULT, 70]);
});

test("the transit yard grows with phase 7: nothing, then scaffolds, then the ship with its drive lit", () => {
  const yard = new TransitYard();
  const [frame, ship, drive] = yard.root.children as [Mesh, Mesh, Mesh];
  yard.update(1, 0);
  expect(yard.root.visible).toBeFalse();
  yard.update(1, 1);
  expect([yard.root.visible, frame.visible, ship.visible, drive.visible]).toEqual([true, true, false, false]);
  yard.update(1, 2);
  expect([ship.visible, drive.visible]).toEqual([true, true]);
  for (const m of [frame, ship]) {
    m.geometry.computeBoundingBox();
    expect(m.geometry.boundingBox!.min.y).toBeGreaterThan(48); // clear of the station's hull and wheel
  }
});

test("the lift and the recharge pad are decks to step onto, and the glow under the decks follows its instances", () => {
  for (const type of ["grav_lift", "hover_pad"] as const) {
    const c = machineCollider({ type, x: 4, z: -2, rot: 1, floors: undefined }, 10);
    expect([c.x, c.z, c.full, c.box]).toEqual([4, -2, true, undefined]);
    expect(c.top - 10).toBeLessThan(0.6); // within the player's step
    expect(c.radius).toBeLessThanOrEqual(GRAVITY_MACHINES[type].radius);
  }
  // An InstancedMesh draws every copy at the origin unless its own shader applies instanceMatrix.
  expect(soft(new Color(1, 1, 1)).vertexShader).toContain("instanceMatrix * p");
});
