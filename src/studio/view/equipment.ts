import * as T from "three";

export const equipment: Record<string, [string, string]> = {
  tp_head: ["Casco y visor", "body"],
  tp_torso: ["Torso y módulo dorsal integrado", "body"],
  tp_pelvis: ["Cinturón y arnés de cadera", "body"],
  tp_jetpack: ["Mochila propulsora", "body"],
  tp_upperarm: ["Brazo y hombrera · cooperativo", "limbs"],
  tp_forearm: ["Antebrazo · cooperativo", "limbs"],
  tp_hand: ["Guante cerrado · cooperativo", "limbs"],
  tp_thigh: ["Muslera y articulación superior", "limbs"],
  tp_shin: ["Espinillera y bota", "limbs"],
  tp_device: ["Terminal R·I·G izquierdo · cooperativo", "limbs"],
  fp_upper: ["Brazo y hombrera · primera persona", "arms"],
  fp_fore: ["Antebrazo · primera persona", "arms"],
  fp_hand: ["Guante de trabajo · primera persona", "arms"],
  fp_device: ["Terminal R·I·G izquierdo · primera persona", "arms"],
  fp_screen: ["Cristal y pantalla del R·I·G · primera persona", "arms"],
  fp_tool: ["Pico-taladro cinético R·I·G · herramienta principal", "tool"],
  tp_pick: ["Pico alternativo del catálogo", "tool"],
};

let glass: T.MeshStandardMaterial | undefined;
// In the game this surface receives live data from WristScreen.
export function wristGlass() {
  if (glass) return glass;
  const canvas = document.createElement("canvas");
  canvas.width = 260;
  canvas.height = 450;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 260, 90);
  gradient.addColorStop(0, "#175466");
  gradient.addColorStop(0.18, "#357588");
  gradient.addColorStop(0.22, "#0b3241");
  gradient.addColorStop(0.7, "#04131e");
  gradient.addColorStop(1, "#093747");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 260, 450);
  ctx.strokeStyle = ctx.fillStyle = "#79f5ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(61, 350);
  ctx.quadraticCurveTo(130, 311, 199, 350);
  ctx.stroke();
  ctx.fillRect(87, 366, 86, 5);
  ctx.fillRect(102, 381, 56, 4);
  ctx.fillStyle = "#ffae32";
  ctx.fillRect(126, 398, 8, 8);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  glass = new T.MeshStandardMaterial({ map, roughness: 0.19, metalness: 0.35, emissiveMap: map, emissive: 0xaaaaaa });
  return glass;
}
