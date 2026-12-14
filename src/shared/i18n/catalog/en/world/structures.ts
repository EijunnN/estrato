import type { StructureType } from "../../../../data/structures";

/** Structure names (the item's size, `8×8`, is dropped as in the Spanish table). */
export const EN_STRUCTURES: Record<StructureType, { name: string }> = {
  foundation: { name: "Foundation" },
  ramp: { name: "Ramp" },
  wall: { name: "Wall" },
  door_wall: { name: "Door Wall" },
  window_wall: { name: "Window Wall" },
  walkway: { name: "Walkway" },
  belt_wall: { name: "Belt Pass-Through Wall" },
  pipe_wall: { name: "Pipe Pass-Through Wall" },
  roof: { name: "Industrial Roof" },
  skylight_roof: { name: "Skylight Roof" },
  stairs: { name: "Industrial Stairs" },
  pillar: { name: "Structural Pillar" },
  grav_foundation: { name: "Antigravity Foundation" },
  energy_rail: { name: "Energy Railing" },
};
