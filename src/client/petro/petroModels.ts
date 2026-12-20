import { Vector3 } from "three";
import { cablePost, petroParts } from "../../shared/petro/layout";
import { byPetro } from "../../shared/petro/types";

/** The meshes of every G11 machine (assets/machines/petro.glb, tools/blender/machines/petro*.py). */
export const PETRO_PARTS = byPetro<readonly string[]>(petroParts);
export const PETRO_CABLE_PORTS = byPetro((type) => {
  const p = cablePost(type);
  return p ? new Vector3(...p) : null;
});
