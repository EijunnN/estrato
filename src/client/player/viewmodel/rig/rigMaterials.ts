import * as THREE from "three";
import { viewModelMaterial } from "./viewModelMaterial";

/** Materials for the held mining pick (its light strips glow in the player's hue). */
export interface RigMaterials {
  accent: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  composite: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
}

export function createRigMaterials(hue: number): RigMaterials {
  const h = hue / 360;
  return {
    accent: viewModelMaterial({
      color: "#111",
      emissive: new THREE.Color().setHSL(h, 0.9, 0.5),
      emissiveIntensity: 2.2,
    }),
    metal: viewModelMaterial({ color: "#9a9ea6", roughness: 0.32, metalness: 1 }),
    darkMetal: viewModelMaterial({ color: "#3a3d42", roughness: 0.45, metalness: 0.9 }),
    composite: viewModelMaterial({ color: "#1e1f22", roughness: 0.5, metalness: 0.1 }),
    rubber: viewModelMaterial({ color: "#121314", roughness: 0.9 }),
  };
}
