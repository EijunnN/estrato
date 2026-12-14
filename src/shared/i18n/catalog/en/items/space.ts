import type { ItemTexts } from "./types";

export const EN_SPACE_ITEMS = {
  platinum: { name: "Space Platinum", short: "Space Platinum", description: "Orbital metal for alloys and sensors." },
  osmium: { name: "Osmium", short: "Osmium", description: "Dense metal for the orbital smelter." },
  void_crystal: {
    name: "Void Crystal",
    short: "Void Crystal",
    description: "Optical crystal for matrices and lenses.",
  },
  space_ice: { name: "Orbital Ice", short: "Orbital Ice", description: "Supply for the vacuum refiner." },
  dark_shard: { name: "Dark Shard", short: "Dark Shard", description: "Sample for the orbital lab." },
  orbital_alloy: {
    name: "Orbital Alloy",
    short: "Orbital Alloy",
    description: "Microgravity smelter · platinum and osmium.",
  },
  void_matrix: {
    name: "Void Matrix",
    short: "Void Matrix",
    description: "Refiner · orbital ice and void crystal.",
  },
  gravity_lens: {
    name: "Gravitational Lens",
    short: "Gravitational Lens",
    description: "Lab · matrix and void crystal.",
  },
  singular_sensor: {
    name: "Singularity Sensor",
    short: "Singularity Sensor",
    description: "Assembler · lens and orbital alloy.",
  },
  dark_core: {
    name: "Dark Core",
    short: "Dark Core",
    description: "Lab · dark shards and void matrix.",
  },
  deep_probe: {
    name: "Field Probe",
    short: "Probe",
    description:
      "Space assembler · sensor, alloy and processors. Deployed from the observatory, it measures the singularity.",
  },
  field_data: {
    name: "Field Data",
    short: "Data",
    description: "Telemetry sent by deployed probes. Required by correlation, the navigator and collector calibration.",
  },
  deep_nav: {
    name: "Deep-Space Navigator",
    short: "Navigator",
    description: "Orbital lab · field data, dark core and quantum cores. Guides Umbra through its working orbit.",
  },
  collector_core: {
    name: "Collector Core",
    short: "Collector",
    description:
      "Calibrated at the deep base with lenses, dark core and field data. The heart of each Horizon Crown arc.",
  },
  iridium: { name: "Iridium Crystal", short: "Iridium", description: "Deep crystal for superconducting coils." },
  helium3: {
    name: "Helium-3",
    short: "Helium-3",
    description: "Encapsulated isotope for cryogenics and acceleration.",
  },
  coolant: {
    name: "Cryogenic Coolant",
    short: "Coolant",
    description: "Liquefied gas cartridge for the cooling tower.",
  },
  superconductor: {
    name: "Superconductor",
    short: "Superconductor",
    description: "Iridium and copper coil for intense magnetic fields.",
  },
  exotic: {
    name: "Exotic Matter",
    short: "Exotic M.",
    description: "Sample from the accelerator. Stabilize it in a containment chamber.",
  },
  stable_matter: {
    name: "Stabilized Matter",
    short: "Stabilized",
    description: "Confined exotic matter for the quantum fabricator.",
  },
  quantum_core: {
    name: "Quantum Core",
    short: "Q Core",
    description: "Gravitational research unit to send to the orbital station.",
  },
  deep_drill: {
    name: "Deep Drill",
    short: "Deep Drill",
    description: "On a free deposit it extracts iridium and helium-3 from the subsoil. Take out both outputs.",
  },
  cryostat: {
    name: "Cryogenic Distiller",
    short: "Distiller",
    description: "Liquefies Stratic Gas with helium-3. Carry the cartridges by belt to a tower.",
  },
  accelerator: {
    name: "Particle Accelerator",
    short: "Accelerator",
    description: "Turns helium-3 and superconductors into exotic matter. Requires 2.4 MW and cooling.",
  },
  containment: {
    name: "Containment Chamber",
    short: "Containment",
    description: "Stabilizes exotic matter in a magnetic field. Connect water and a tower.",
  },
  quantum_fab: {
    name: "Quantum Fabricator",
    short: "Q. Fabricator",
    description: "Assembles quantum cores for orbital shipment. Requires cooling.",
  },
  cooling_tower: {
    name: "Cooling Tower",
    short: "Cooling Tower",
    description: "Connects a pump and science machines to the same water network. Load coolant by belt or by hand.",
  },
  fusion: {
    name: "Fusion Plant",
    short: "Fusion",
    description: "12 MW with no waste. Connect water and feed it fusion cells by belt.",
  },
  annihilator: {
    name: "Antimatter Plant",
    short: "Antimatter",
    description: "36 MW with no waste. Consumes antimatter capsules and water according to demand.",
  },
  fusion_cell: {
    name: "Fusion Cell",
    short: "F Cell",
    description: "The assembler combines helium-3 and coolant to fuel the fusion plant.",
  },
  antimatter: {
    name: "Antimatter Capsule",
    short: "AM Capsule",
    description: "Combines stabilized matter and a quantum core in the assembler. Fuels the antimatter plant.",
  },
} satisfies ItemTexts;
