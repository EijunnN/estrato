import * as THREE from "three";

/**
 * A camera-facing text label (player names over build ghosts and pings). Drawn
 * once into a canvas; `height` is its world height in meters.
 */
export function textSprite(text: string, color: string, height = 0.45): THREE.Sprite {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const font = '700 44px "Chakra Petch", "Segoe UI", sans-serif';
  if (g) g.font = font;
  const w = Math.ceil((g?.measureText(text).width ?? 200) + 40);
  c.width = w;
  c.height = 64;
  if (g) {
    g.font = font;
    g.fillStyle = "rgba(4,16,24,0.6)";
    g.fillRect(0, 0, w, 64);
    g.fillStyle = color;
    g.fillRect(0, 60, w, 4);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, 32);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false }),
  );
  sprite.scale.set((height * w) / 64, height, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function disposeSprite(s: THREE.Sprite) {
  s.material.map?.dispose();
  s.material.dispose();
}
