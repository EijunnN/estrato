import * as THREE from "three";
import { impellers } from "../../client/machines/shape/impellers";
import type { MachineType } from "../../shared/data/machines";
import { gridType } from "../../shared/grid/catalog";
import { isBigTank } from "../../shared/petro/types";
import type { FluidKind } from "../../shared/refining/fluids";
import { isStore } from "../../shared/storage/types";
import { damp } from "../../shared/util/math";
import { partGeometry } from "../elevation/liftGeometry";
import { FrontierFx } from "../frontier/frontierFx";
import { isLabFx, lateFx } from "../gravity/GravityFx";
import { ManufacturingFx } from "../manufacturing/manufacturingFx";
import { mountPanel } from "../petro/displays/tank";
import { RefiningFx } from "../refining/refiningFx";
import { UtilityFx } from "../utility/utilityFx";
import { Beacon, insulators } from "./fx/beacon";
import { HydroFx } from "./fx/HydroFx";
import { GAUGE_COLOR, GAUGES, GLOWS, LAMPS, STATUS } from "./fx/lamps";
import { MachineScreen } from "./MachineScreen";
import { isScreen, MACHINE_ANCHORS, MACHINE_PARTS, type MachinePart } from "./machineLibrary";
import { actuateArms, safetyGlass } from "./shape/assembler";
import { driveParts } from "./shape/mills";
import { NexusScan } from "./shape/nexus";
import { Sorter } from "./shape/sorter";
export interface MachineLook {
  working: boolean;
  powered: boolean;
  fill: number;
  load: number;
  reversed?: boolean;
  fluid?: FluidKind | null;
}
export class MachineView {
  readonly sorter?: Sorter;
  readonly group = new THREE.Group();
  readonly screen: MachineScreen | null;
  struck = false;
  readonly meshes = new Map<MachinePart, THREE.Mesh>();
  private readonly lamp = new THREE.MeshStandardMaterial({ color: "#111", emissive: "#ffffff", roughness: 0.3 });
  private readonly glow = new THREE.MeshStandardMaterial({ color: "#111", emissive: "#ff7a26", roughness: 0.5 });
  private readonly own: THREE.Material[] = [this.lamp, this.glow];
  ringBoost = 0;
  readonly pumps?: ReturnType<typeof impellers>;
  readonly scan?: NexusScan;
  private spin = 0;
  private press = 0;
  private speed = 0;
  private heat = 0;
  private time = Math.random() * 10;
  private tilt = 0.2;
  private readonly beacon: Beacon | null;
  private readonly fx: HydroFx | RefiningFx | ManufacturingFx | UtilityFx | FrontierFx | ReturnType<typeof lateFx>;
  constructor(
    readonly type: MachineType,
    body: THREE.Material,
    override?: THREE.Material,
    shape: { floors?: number } = {},
  ) {
    const parts: readonly MachinePart[] = MACHINE_PARTS[type];
    this.screen = !override && (isBigTank(type) || parts.some(isScreen)) ? new MachineScreen(type) : null;
    if (isBigTank(type) && this.screen) this.group.add(mountPanel(type, this.screen.material));
    this.beacon = override ? null : Beacon.on(type, this.group);
    for (const name of parts) {
      const lit = LAMPS.has(name) || GLOWS.has(name) || name in GAUGES;
      const screen = isScreen(name) ? this.screen : null;
      const material =
        override ?? screen?.material ?? (LAMPS.has(name) ? this.lamp : GLOWS.has(name) ? this.glow : body);
      const glass = name.endsWith("_glass");
      const mesh = new THREE.Mesh(partGeometry(type, name, shape.floors), glass && !override ? safetyGlass : material);
      if (!override) mesh.castShadow = mesh.receiveShadow = !lit && !glass && !isScreen(name);
      const gauge = GAUGES[name];
      if (gauge !== undefined) {
        mesh.position.y = gauge;
        const color = GAUGE_COLOR[type] ?? "#ff9a3a";
        mesh.material = override ?? this.mine(new THREE.MeshStandardMaterial({ color: "#111", emissive: color }));
      }
      this.meshes.set(name, mesh);
      this.group.add(mesh);
    }
    if (type === "generator") {
      this.part("generator_flywheel").position.copy(MACHINE_ANCHORS.generatorFlywheel);
      if (!override)
        this.part("generator_coils").material = this.mine(
          new THREE.MeshStandardMaterial({ color: "#111", emissive: "#4fd8ff" }),
        );
    } else if (type === "smelter") this.part("smelter_fan").position.copy(MACHINE_ANCHORS.smelterFan);
    else if (type === "pump") this.part("pump_rotor").position.copy(MACHINE_ANCHORS.pumpRotor);
    else if (type === "turbine") this.part("turbine_rotor").position.copy(MACHINE_ANCHORS.turbineRotor);
    else if (type === "solar") this.part("solar_panel").position.copy(MACHINE_ANCHORS.solarPanel);
    if (type === "nexus") this.scan = new NexusScan(this.meshes, this.glow);
    if (type === "splitter") this.sorter = new Sorter(this.part("splitter_rotor"));
    if (!override) this.pumps = impellers(type, this.group);
    const part = (n: MachinePart) => this.part(n);
    this.fx =
      (type === "hydro" ? new HydroFx(part("hydro_rotor"), this.group, !override) : null) ??
      RefiningFx.for(type, part, this.group, override) ??
      ManufacturingFx.for(type, part, override) ??
      UtilityFx.for(type, part, override) ??
      FrontierFx.for(type, part, this.group, override) ??
      lateFx(type, part, this.group, override);
    this.apply({ working: false, powered: false, fill: 0, load: 0 }, 1);
  }
  apply(look: MachineLook, dt: number) {
    this.time += dt;
    this.speed = damp(this.speed, look.working ? 1 : 0, 1.6, dt);
    this.heat = damp(this.heat, look.working ? 0.75 + 0.25 * look.load : look.powered ? 0.15 : 0, 2, dt);
    this.spin += this.speed * dt;
    const fill = Math.max(0.001, Math.min(1, look.fill));
    const flicker = 0.85 + 0.15 * Math.sin(this.time * 17) * Math.sin(this.time * 7.3);
    if (driveParts(this.type, this.meshes, this.spin, look)) this.status(look, false);
    else if (this.type === "extractor") {
      this.part("extractor_drill").rotation.y = this.spin * 7;
      this.part("extractor_head").position.y =
        (Math.sin(this.spin * 9) * 0.1 + 0.009 * Math.sin(this.time * 83)) * this.speed;
      this.part("extractor_fill").scale.y = fill;
      this.status(look, true);
    } else if (this.type === "pole") {
      this.lamp.emissive.copy(look.working ? STATUS.working : look.powered ? STATUS.idle : STATUS.off);
      this.lamp.emissiveIntensity = look.working ? 3.2 : look.powered ? 1.6 : 0.25;
    } else if (this.type === "generator") {
      this.part("generator_flywheel").rotation.z = -this.spin * 9;
      this.glow.emissiveIntensity = this.heat * 4 * flicker;
      const coils = this.part("generator_coils").material;
      if (coils instanceof THREE.MeshStandardMaterial && coils !== this.lamp)
        coils.emissiveIntensity = 0.3 + 2.5 * look.load * this.speed;
    } else if (this.type === "smelter") {
      this.part("smelter_fan").rotation.y = this.spin * 14;
      const pulse = this.speed * (0.5 + 0.5 * Math.sin(this.time * 3.7 + 0.32 * Math.sin(this.time * 9)));
      this.glow.emissive.setRGB(1, 0.22 + 0.29 * this.speed + 0.19 * pulse, 0.035 + 0.16 * pulse);
      this.glow.emissiveIntensity = (look.working ? 0.6 + 2.8 * this.speed + 1.3 * pulse : 4 * this.speed) * flicker;
      this.status(look, false);
    } else if (this.type === "assembler") {
      const last = this.press;
      const phase = (this.spin * 1.1) % 1;
      this.press = phase;
      actuateArms(this.meshes, phase, this.speed);
      this.struck = this.speed > 0.4 && last < 0.15 && phase >= 0.15;
      const down = phase < 0.15 ? phase / 0.15 : Math.max(0, 1 - (phase - 0.15) / 0.6);
      this.part("assembler_press").position.y = -MACHINE_ANCHORS.assemblerStroke * down * down * this.speed;
      this.status(look, false);
    } else if (this.type === "pump") {
      this.part("pump_rotor").rotation.y = this.spin * 11;
      this.status(look, false);
    } else if (this.type === "turbine") {
      this.part("turbine_rotor").rotation.x = this.spin * (8 + 10 * look.load);
      this.status(look, false);
    } else if (this.type === "nexus") {
      this.scan?.update(dt, this.speed, this.ringBoost);
      this.status(look, false);
    } else if (this.type === "lift") {
      // The bucket chain always runs (no power needed), up or down the way the items go.
      const step = (this.time * 0.9) % MACHINE_ANCHORS.liftPitch;
      this.part("lift_belt").position.y = look.reversed ? MACHINE_ANCHORS.liftPitch - step : step;
      this.status(look, false);
    } else if (this.type === "solar") {
      // The array follows the sun (fill: how much it gets): steep at dawn and dusk, flatter at noon, flat at night.
      this.tilt = damp(this.tilt, look.fill > 0 ? 0.85 - 0.45 * look.fill : 0.12, 0.6, dt);
      this.part("solar_panel").rotation.x = this.tilt;
      this.status(look, false);
    } else if (this.type === "battery") {
      this.part("battery_fill").scale.y = fill;
      this.status(look, false);
    } else if (isStore(this.type)) {
      this.part(`${this.type}_fill`).scale.y = fill;
      if (this.type === "storage4") this.part("storage4_rotor").rotation.y += dt * (0.18 + 0.14 * fill);
    } else if (this.type === "drone_port" || this.type === "train_station")
      this.status(look, true); // the beacon blinks unless its drone is busy
    else if (gridType(this.type)) this.status(look, false);
    else if (this.type === "power_tower") insulators(this.lamp, look, this.time);
    else if ((this.fx && this.type !== "hydro" && !isLabFx(this.fx)) || this.type === "refinery")
      this.status(look, false);
    this.fx?.apply(look, dt, this.time, this.spin);
    this.sorter?.update(dt);
    this.pumps?.update(this.spin, this.speed);
    this.beacon?.set(look, this.time);
  }
  dispose() {
    for (const m of this.own) m.dispose();
    this.screen?.dispose();
    this.beacon?.dispose();
    this.pumps?.dispose();
    this.fx?.dispose();
  }
  private status(look: MachineLook, blinkIdle: boolean) {
    const c = look.working ? STATUS.working : look.powered ? STATUS.idle : STATUS.off;
    const on = look.working || !blinkIdle || Math.sin(this.time * 5) > 0;
    this.lamp.emissive.copy(c);
    this.lamp.emissiveIntensity = on ? 3 : 0.4;
  }
  private mine<T extends THREE.Material>(m: T): T {
    this.own.push(m);
    return m;
  }
  private part(name: MachinePart): THREE.Mesh {
    const m = this.meshes.get(name);
    if (!m) throw new Error(`${this.type} has no part ${name}`);
    return m;
  }
}
