import { type Mesh, MeshStandardMaterial } from "three";

export const ASSEMBLER_PARTS = [
  "assembler_body",
  "assembler_press",
  "assembler_lamp",
  "assembler_screen",
  "assembler_glass",
  "assembler_left_upper",
  "assembler_left_fore",
  "assembler_right_upper",
  "assembler_right_fore",
] as const;

export const safetyGlass = new MeshStandardMaterial({
  color: 0x96c6df,
  transparent: true,
  opacity: 0.085,
  depthWrite: false,
  roughness: 0.16,
  metalness: 0.28,
});

// Blender exports in cell space. Rotate each link about its own shaft, carrying
// the elbow with the shoulder. The press reaches the workpiece at phase .15.
function pivot(m: Mesh, x: number, y: number, angle: number, dx = 0, dy = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  m.rotation.z = angle;
  m.position.set(dx + x * (1 - c) + y * s, dy + y * (1 - c) - x * s, 0);
}
export function actuateArms(parts: ReadonlyMap<string, Mesh>, phase: number, speed: number) {
  for (const side of [-1, 1]) {
    const left = side < 0;
    const upper = parts.get(left ? "assembler_left_upper" : "assembler_right_upper")!;
    const fore = parts.get(left ? "assembler_left_fore" : "assembler_right_fore")!;
    const retract = 0.5 + 0.5 * Math.cos((phase - 0.15) * Math.PI * 2);
    const lift = -side * speed * (0.27 * retract - 0.04);
    const wrist = -side * speed * (0.105 * retract - 0.035 + 0.025 * Math.sin(phase * Math.PI * 2) * side);
    const x = 1.68 * side,
      y = 1.483,
      ex = side * 1.286,
      ey = 2.314;
    pivot(upper, x, y, lift);
    const c = Math.cos(lift),
      s = Math.sin(lift);
    pivot(fore, ex, ey, lift + wrist, (ex - x) * (c - 1) - (ey - y) * s, (ex - x) * s + (ey - y) * (c - 1));
  }
}
