import * as THREE from "three";
import { type ItemPort, MACHINES, type MachineType } from "../../shared/data/machines";
import { machinePorts, portName, portSummary } from "../../shared/data/ports";
import { FLUIDS } from "../../shared/fluids/kinds";
import { outlets } from "../../shared/hydraulics/lines";
import { t as op, t } from "../../shared/i18n/t";
import { fluidOf, fluidRole } from "../../shared/refining/fluids";
import { disposeSprite, textSprite } from "../render/textSprite";

const LOOK = {
  in: { color: "#ff9f2e" },
  out: { color: "#4fe0ff" },
} as const;
/** The water flange's arrow and label. */
const WATER = "#38b6ff";
/** How far an arrow drifts along the flow each pulse (m) and pulses per second. */
const DRIFT = 0.8;
const RATE = 0.9;

// One arrow shape for every marker: a shaft and a head, pointing +Z, 1.5 m long.
const SHAFT = new THREE.CylinderGeometry(0.09, 0.09, 0.9, 10).rotateX(Math.PI / 2).translate(0, 0, -0.2);
const HEAD = new THREE.ConeGeometry(0.32, 0.6, 14).rotateX(Math.PI / 2).translate(0, 0, 0.55);
const Z = new THREE.Vector3(0, 0, 1);

interface Marker {
  arrow: THREE.Group;
  material: THREE.MeshBasicMaterial;
  /** Where the arrow starts each pulse, and the way it drifts (machine space). */
  from: THREE.Vector3;
  flow: THREE.Vector3;
}

/**
 * Arrows and labels on a build hologram's item mouths (MACHINES[type].ports):
 * amber arrows point into inputs ("ENTRADA"), cyan arrows out of outputs
 * ("SALIDA"), drifting along the flow, numbered when there are several of a
 * kind, with a summary over machines with more than two ("1 ENTRADA · 3 SALIDAS").
 * A blue "AGUA" arrow shows which way a pump's or turbine's water flange faces
 * (out of the pump, into the turbine: the way the water goes).
 * Children of the hologram, so they turn with it; their own colors, drawn on
 * top, so they read on green or red.
 */
export class PortMarkers {
  readonly group = new THREE.Group();
  private readonly markers: Marker[] = [];
  private readonly labels: THREE.Sprite[] = [];
  private time = 0;

  /** `reversed`: a lift set to carry items down (its mouths swapped); `floors`: how many floors it climbs. */
  constructor(type: MachineType, reversed = false, floors = 1) {
    const def = MACHINES[type];
    const owner = { type, reversed, floors };
    machinePorts(owner).forEach((port, i) => {
      this.add(port, portName(owner, i), LOOK[port.kind].color);
    });
    for (const [i, pipe] of outlets(type).entries()) {
      if (pipe?.yaw === undefined) continue;
      const flange = def.fluidPorts?.[i];
      const flow = flange?.flow ?? (fluidRole(type) === "source" ? "out" : fluidRole(type) === "sink" ? "in" : "any");
      const kind = flange?.accepts?.length === 1 ? flange.accepts[0] : fluidOf({ type });
      const name = kind ? FLUIDS[kind].upper : op("operator.fluid");
      const label = flow === "any" ? "↔" : t(flow === "in" ? "hud.inputPort" : "hud.outputPort");
      if (flow === "any") {
        const tag = textSprite(`${label} ${name}`, WATER, 0.5);
        tag.position.set(pipe.x, pipe.y + 1, pipe.z);
        this.labels.push(tag);
        this.group.add(tag);
      } else
        this.add({ ...pipe, yaw: pipe.yaw, kind: flow }, `${label} · ${name}`, flow === "in" ? "#499bff" : "#58ffd1");
    }
    if (def.ports.length > 2) {
      const summary = textSprite(portSummary(owner).toUpperCase(), "#e8f6ff", 0.55);
      summary.position.y = def.height + 1.1;
      this.labels.push(summary);
      this.group.add(summary);
    }
  }

  update(dt: number) {
    this.time += dt;
    const t = (this.time * RATE) % 1;
    for (const m of this.markers) {
      m.arrow.position.copy(m.from).addScaledVector(m.flow, t * DRIFT);
      m.material.opacity = 0.35 + 0.65 * Math.sin(t * Math.PI);
    }
  }

  dispose() {
    for (const m of this.markers) m.material.dispose();
    for (const s of this.labels) disposeSprite(s);
  }

  private add(port: ItemPort, name: string, color: string) {
    const mouth = new THREE.Vector3(port.x, port.y, port.z);
    const out = new THREE.Vector3(Math.sin(port.yaw), 0, Math.cos(port.yaw));
    const flow = port.kind === "in" ? out.clone().negate() : out;
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      depthTest: false,
      toneMapped: false,
    });
    const arrow = new THREE.Group();
    for (const geo of [SHAFT, HEAD]) {
      const mesh = new THREE.Mesh(geo, material);
      mesh.renderOrder = 19;
      arrow.add(mesh);
    }
    arrow.quaternion.setFromUnitVectors(Z, flow);
    // Inputs: the arrow comes from outside toward the lip; outputs: it leaves from the lip.
    const from = mouth.clone().addScaledVector(out, port.kind === "in" ? 1.0 + DRIFT : 0.9);
    this.markers.push({ arrow, material, from, flow });
    const label = textSprite(name, color, 0.5);
    label.position.copy(mouth).addScaledVector(out, 1.4);
    label.position.y += 1.3;
    this.labels.push(label);
    this.group.add(arrow, label);
  }
}
