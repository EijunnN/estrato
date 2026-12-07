import * as THREE from "three";
import { viewModelMaterial } from "./viewModelMaterial";

/** Materials for the first-person rig (suit tinted by the player's hue). */
export interface RigMaterials {
  suit: THREE.MeshStandardMaterial;
  suitDark: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  glovePad: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  screen: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  composite: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
}

export function createRigMaterials(hue: number): RigMaterials {
  const h = hue / 360;
  return {
    suit: viewModelMaterial({ color: new THREE.Color().setHSL(h, 0.85, 0.3), roughness: 0.8 }),
    suitDark: viewModelMaterial({ color: "#2f3236", roughness: 0.65, metalness: 0.2 }),
    glove: viewModelMaterial({ color: "#26282c", roughness: 0.55, metalness: 0.05 }),
    glovePad: viewModelMaterial({ color: "#3b3e44", roughness: 0.4, metalness: 0.4 }),
    accent: viewModelMaterial({
      color: "#111",
      emissive: new THREE.Color().setHSL(h, 0.9, 0.5),
      emissiveIntensity: 2.2,
    }),
    screen: viewModelMaterial({
      color: "#0b0f12",
      emissive: new THREE.Color("#35d0ff"),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
    metal: viewModelMaterial({ color: "#9a9ea6", roughness: 0.32, metalness: 1 }),
    darkMetal: viewModelMaterial({ color: "#3a3d42", roughness: 0.45, metalness: 0.9 }),
    composite: viewModelMaterial({ color: "#1e1f22", roughness: 0.5, metalness: 0.1 }),
    rubber: viewModelMaterial({ color: "#121314", roughness: 0.9 }),
  };
}
