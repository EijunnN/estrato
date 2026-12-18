import type { TechId } from "../../../../data/tech";

interface TechText {
  name: string;
  description: string;
  milestone?: string;
}

/** Technology names, descriptions and the milestone note of the phase-gate technology. */
export const EN_TECHS: Record<TechId, TechText> = {
  logistics: {
    name: "Basic Logistics",
    description: "Storage and conveyor belts: ore travels from machine to machine on its own.",
  },
  distribution: {
    name: "Industrial Distribution",
    description: "Splitters and mergers to share one belt between several machines or join several into one.",
  },
  assembly: {
    name: "Assembly & Electronics",
    description: "The electric assembler: it joins ingots into steel beams and circuits.",
  },
  architecture: {
    name: "Industrial Architecture",
    description: "Multi-story halls with service walls, pillars, stairs and skylight roofs.",
  },
  steam: {
    name: "Steam Power",
    description: "Water pumps, pipes and 720 kW steam turbines that get twice the energy out of every fuel.",
  },
  hazmat: {
    name: "Toxic Survival",
    description: "Filter respirators to work inside zones of toxic air.",
  },
  orbital_link: {
    name: "Estrato Uplink",
    description: "Opens the link with orbit and closes the colony's first phase.",
    milestone:
      "Phase milestone: it opens long-range logistics. With solar power it unlocks Aerial Logistics (cargo drones between distant outposts) and, with Advanced Logistics, the Rail Network (300-unit electric trains).",
  },
  advanced_logistics: {
    name: "Advanced Logistics",
    description: "Titanium Belt Mk2 at twice the speed, a smart splitter with filters, and the belt lift.",
  },
  solar_power: {
    name: "Solar Power & Propulsion",
    description:
      "Power cells in the assembler, solar panels, tidal power, industrial batteries and the J-4 jetpack. Clean energy without steam.",
  },
  drones: {
    name: "Aerial Logistics",
    description:
      "Drone ports and cargo drones: they carry what you feed them by belt from a distant outpost to the base, over channels, with no kilometers of belt.",
  },
  trains: {
    name: "Rail Network",
    description:
      "Curved tracks with pillars and bridges over water, loading and unloading stations by line, and the 300-unit articulated electric train, with a cab to ride aboard.",
  },
  high_voltage: {
    name: "High Voltage & Zipline",
    description:
      "16 m lattice towers that span up to 120 m between them, and the magnetic zipline to glide along the cables at full speed.",
  },
  refining: {
    name: "Refining & Gases",
    description:
      "Typed fluids: the collector draws gas from toxic zones, the tank stores water or gas, and the refinery washes ore (+50% ingots) and makes polymer.",
  },
  nuclear: {
    name: "Nuclear Power",
    description:
      "Uranium fuel rods in the refinery and the 3 MW water-cooled reactor. Careful: uranium and a running reactor are radioactive.",
  },
  manufacturing: {
    name: "Advanced Manufacturing",
    description:
      "The 3-input Manufacturer: heavy frames, quantum processors, orbital modules and propulsion cores, parts that only one machine can assemble.",
  },
  logic: {
    name: "Logic Network",
    description:
      "Status sensors, self-opening power switches and LED panels: the factory watches over and protects itself without you, over wireless logic channels.",
  },
  robotics: {
    name: "Construction Robotics",
    description:
      "Robotic towers with construction bots: they build whole blueprints from what is in storage, dismantle batches and restock your inventory.",
  },
  orbit: {
    name: "Orbital Exploration",
    description: "Phase 8 · Opens flight control with O.",
  },
  horizon: {
    name: "Event Horizon",
    description: "Phase 9 · Measure the singularity from the observatory and prepare the expedition.",
  },
  energy: {
    name: "Energy Revolution",
    description: "Start phase 6 at the Nexus to unlock fusion and antimatter.",
  },
  gravity: {
    name: "Gravity Engineering",
    description: "Start phase 7 at the Nexus to synthesize graviton crystals and control gravity.",
  },
  physics: {
    name: "Advanced Physics",
    description: "When phase 4 is complete, start The Quantum Threshold from the Nexus to activate this technology.",
  },
};
