import type { PhaseText } from "../../../../campaign/phaseText";
import type { Kind } from "../../../../orbit/catalog";

/** Phase 8, Beyond the Atmosphere: the orbital phase and the names of what the station is built from. */
export const EN_ORBITAL: PhaseText = {
  name: "Beyond the Atmosphere",
  objectives: {
    spaceport: {
      name: "Estrato Port",
      hint: "O next to a pole · Build the port and assemble Aurora",
    },
    dock: { name: "Docking", hint: "Board Aurora, fuel up and fly to the station" },
    eva: { name: "Spacewalk", hint: "Cross an airlock in the EVA suit" },
    rock: { name: "Orbital Mining", hint: "V to scan · E to extract on an asteroid" },
    spacework: { name: "Microgravity", hint: "Produce a component in orbit" },
    convoy: { name: "Logistics Bridge", hint: "Complete an automatic cargo route" },
    scope: { name: "Observatory", hint: "Build the gravitational observatory" },
  },
};
export const EN_MODULES: Record<Kind, string> = {
  deck: "Orbital Foundation",
  hull: "Hull Panel",
  glass: "Panoramic Window",
  tube: "Pressurized Corridor",
  hab: "Habitat",
  lock: "Airlock",
  dock: "Docking Port",
  ring: "Gravity Ring",
  antenna: "Antenna",
  solar: "Solar Panel",
  radiator: "Radiator",
  extractor: "Extractor + Drone",
  smelt: "Microgravity Smelter",
  refine: "Vacuum Refiner",
  lab: "Orbital Laboratory",
  assemble: "Space Assembler",
  scope: "Observatory",
};
