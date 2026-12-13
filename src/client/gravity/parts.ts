import * as THREE from "three";

/** G6 models live in their own file (tools/blender/gravity/build.py), loaded with machines.glb. */
export const GRAVITY_URL = "/assets/machines/gravity.glb";
/** The meshes of each gravity machine (tools/blender/machines/gravity.py) and where a cable lands on it. */
const trio = <T extends string>(t: T) => [`${t}_body`, `${t}_rotor`, `${t}_screen`] as const;
const duo = <T extends string>(t: T) => [`${t}_body`, `${t}_rotor`] as const;
export const GRAVITY_PARTS = {
  graviton_synth: trio("graviton_synth"),
  field_forge: trio("field_forge"),
  gravity_field: trio("gravity_field"),
  grav_coupler: trio("grav_coupler"),
  grav_anchor: duo("grav_anchor"),
  grav_lift: duo("grav_lift"),
  hover_pad: duo("hover_pad"),
} as const;
/** The Hover Explorer: its hull and one thruster pod, drawn four times (client/vehicles/hover). */
export const HOVER_PARTS = ["hover_body", "hover_pod"] as const;
/** Gravity anomalies in the world: the floating boulder and the crystal cluster players harvest. */
export const ANOMALY_PARTS = ["anomaly_rock", "anomaly_crystal"] as const;
export const GRAVITY_CABLES = {
  graviton_synth: new THREE.Vector3(-2.3, 2.4, -1.3),
  field_forge: new THREE.Vector3(-2.8, 2.4, -1.6),
  gravity_field: new THREE.Vector3(-1.5, 1.9, -0.9),
  grav_coupler: new THREE.Vector3(-1.25, 1.9, 0),
  grav_anchor: new THREE.Vector3(-1.05, 1.7, 0),
  grav_lift: new THREE.Vector3(-1.3, 1.5, -0.75),
  hover_pad: new THREE.Vector3(-2.7, 1.1, -1.55),
};
