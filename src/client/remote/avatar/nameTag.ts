import * as THREE from "three";

/** Floating name plate (canvas texture sprite) with the player's color dot. */
export function makeNameTag(name: string, hue: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  if (!g) throw new Error("2D canvas unavailable");
  g.font = "600 30px system-ui, sans-serif";
  const w = Math.min(240, g.measureText(name).width + 36);
  g.fillStyle = "rgba(10,12,16,0.6)";
  g.beginPath();
  g.roundRect((256 - w) / 2, 10, w, 44, 12);
  g.fill();
  g.fillStyle = `hsl(${hue} 90% 60%)`;
  g.fillRect((256 - w) / 2 + 10, 28, 8, 8);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128 + 6, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.2, 0.3, 1);
  return sprite;
}
