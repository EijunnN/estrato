import { isRoof, isWall, type StructureType } from "../data/structures";
export const compatible = (a: StructureType, b: StructureType) =>
  a !== b && ((isWall(a) && isWall(b)) || (isRoof(a) && isRoof(b)));
