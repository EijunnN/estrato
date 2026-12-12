export const colors = ["#59faff", "#ffbc50", "#fa79c9", "#91ef75", "#b8a2ff"];
export const MAX_PINS = 64;
export interface Pin {
  id: string;
  x: number;
  z: number;
  name: string;
  color: number;
}
export type PinMsg = ({ t: "pin_add" } & Omit<Pin, "id">) | { t: "pin_remove"; id: string };
export function validPin(p: Omit<Pin, "id">) {
  return (
    !!p &&
    typeof p.name === "string" &&
    p.name.trim().length > 0 &&
    p.name.length <= 22 &&
    [...p.name].every((ch) => ch.charCodeAt(0) >= 32) &&
    [p.x, p.z].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) &&
    Number.isInteger(p.color) &&
    p.color >= 0 &&
    p.color < colors.length
  );
}
