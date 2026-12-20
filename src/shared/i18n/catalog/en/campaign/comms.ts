import type { ObjectiveId } from "../../../../campaign/phases";

/** Orbital Control's transmissions in English: the sender, the standing lines, the briefings and the launch reports. */
export const EN_COMMS = {
  from: "ORBITAL CONTROL // PROJECT ESTRATO",
  objectivesMet: "Operational objectives met. Complete the phase cargo at a Nexus.",
  ready: "Cargo sealed at one hundred percent. Launch authorized from any Nexus.",
};

export const EN_PHASE_BRIEF: Record<number, string> = {
  1: "…Estrato here. Signal received. We need ferrite and copper to build the first orbital docks.",
  2: "Phase 2 authorized. Expand the plant: assembly, pressurized steam and extraction in a toxic atmosphere.",
  3: "Phase 3 authorized. Establish long-range logistics and heavy-duty power.",
  6: "Phase 6 · Energy Revolution. Assemble fusion cells and antimatter capsules. The station needs reserves.",
  5: "Phase 5 · The Quantum Threshold. The singularity is disturbing orbital sensors. Survey the subsoil and send quantum cores.",
  4: "Phase 4 authorized. Orbital assembly of Project Estrato. Top priority.",
  8: "Aurora authorized. Press O next to a power pole to begin construction of the port.",
  7: "Phase 7 · Gravity Is a Choice. The singularity is bending our orbits. Crystallize stabilized matter and learn to cancel weight.",
  9: "Phase 9 · Project Event Horizon. Board the station, open the project console with J and measure the singularity.",
};

export const EN_OBJECTIVE_DONE: Record<ObjectiveId, string> = {
  recon: "Reconnaissance logged. Terrain composition confirmed.",
  first_power: "Primary power grid online. Consumption within margins.",
  smelt_nexus: "Smelter and Nexus detected. Research channel open.",
  first_belt: "First automated line confirmed. Material flow stable.",
  compound: "Compound production verified. Plant foundations accepted.",
  steam: "Pressurized steam circuit operational. Turbine synchronized.",
  toxic: "Extraction in a hostile atmosphere confirmed. Operator filters nominal.",
  heavy_logistics: "Heavy logistics in service. Routes logged in telemetry.",
  high_power: "Heavy-duty power available. Manufacturing authorized.",
  fission: "Controlled fission. Cooling within parameters.",
  plasma: "First light. The fusion plant is now delivering power.",
  antipower: "The antimatter plant is charging.",
  dual_grid: "Stellar grid synchronized. The accelerator is drawing power from both plants.",
  strata: "Deep survey confirmed. Iridium and helium-3 are now available.",
  cryogenics: "Cold magnetic field stable. Accelerator online.",
  confinement: "Containment verified. Prepare the science cargo at the Nexus.",
  graviton: "First graviton crystal confirmed. Matter now obeys the field.",
  field: "Local gravity field stable. Sensors register altered weight across the colony.",
  levitation: "Suspended industry in service. The structure floats within margins.",
  grav_logistics: "Cargo in weightless transit. Gravity logistics validated.",
  spaceport: "Aurora ready to board.",
  dock: "Docking confirmed. Welcome to the station.",
  eva: "EVA suit online.",
  rock: "First orbital sample received.",
  spacework: "Orbital production confirmed.",
  convoy: "Logistics bridge operational.",
  scope: "AURA · Available energy exceeds the colony's output. Project Event Horizon authorized.",
  warp: "Warp drive assembled. The station is preparing the transit ship's dock.",
  echo: "AURA · Working orbit set beyond the horizon. We now know how to approach.",
  umbra: "AURA · Deep base stable and supplied. Umbra has a way out and a way back.",
  corona: "AURA · First link active. The singularity's energy now powers a colony grid.",
  dawn: "AURA · Horizon Crown in service.",
  integrated: "Integrated network: drones and railway running in parallel.",
};

export const EN_LAUNCHED: Record<number, string> = {
  1: "Phase 1 capsule in orbit. Reception confirmed. Well done, colony.",
  2: "Phase 2 capsule docked. The industrial frontier is on record.",
  3: "Phase 3 capsule in transfer orbit. Long-range network validated.",
  6: "Orbital reserves received. We now have the power to study the singularity's gravity.",
  5: "Quantum cores received. Station ready to research new energy sources.",
  8: "AURA · Data verified. Project Event Horizon authorized.",
  7: "Transit components received. The station is building the ship: soon you will be able to leave the surface.",
  9: "AURA · The first time we looked at the sky, we were looking for a way out of this world. Today, from up here, we can keep it burning.",
  4: "Orbital assembly complete. Project Estrato operational. Colony Estrato: welcome to orbit.",
};
