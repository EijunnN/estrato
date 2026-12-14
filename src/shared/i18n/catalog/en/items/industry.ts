import type { ItemTexts } from "./types";

export const EN_INDUSTRY_ITEMS = {
  zipline: {
    name: "Magnetic Zipline",
    short: "Zipline",
    description:
      "Handheld magnetic pulley. When equipped, press F next to a cable to hook on and slide along it at 20 m/s (SHIFT: 28 m/s), hopping from span to span toward where you look.",
  },
  drone_port: {
    name: "Drone Port",
    short: "Drone Port",
    description:
      "Landing pad with a control tower. On SEND it loads by belt what its drone will carry to the ports on RECEIVE on the same channel; on RECEIVE it outputs by belt what is brought to it. Uses 120 kW while its drone flies or recharges.",
  },
  drone: {
    name: "Cargo Drone",
    short: "Drone",
    description:
      "Industrial titanium quadcopter. Installed in a drone port, it carries up to 40 units of one item per trip, over hills and factories.",
  },
  rail: {
    name: "Railway Track",
    short: "Track",
    description:
      "Steel rails on sleepers: each track covers 6 m. Links stations and pillars in gentle curves of 8 to 48 m per span; each pillar costs one more track.",
  },
  train_station: {
    name: "Train Station",
    short: "Station",
    description:
      "Covered platform with 2 track ports and 2 belt ports. On LOAD it fills the trains of its line with what arrives by belt; on UNLOAD it outputs by belt what is brought to it. Uses 150 kW while loading or unloading.",
  },
  train: {
    name: "Electric Train",
    short: "Train",
    description:
      "Electric locomotive with one armored 300-unit wagon. Deployed at a station, it runs its line's tracks on its own between loading and unloading stations. Press E to board the cab.",
  },
  uranium_ore: {
    name: "Uranium Ore",
    short: "Uranium",
    description:
      "Black rock studded with self-glowing green crystals. Found far from base and radioactive: approach with a respirator.",
  },
  polymer: {
    name: "Industrial Polymer",
    short: "Polymer",
    description: "Translucent sheets of coal polymerized with gas in the refinery. Insulating, light and tough.",
  },
  fuel_rod: {
    name: "Nuclear Fuel Rod",
    short: "Fuel Rod",
    description: "Uranium enriched with gas and sealed in a metal sheath: 3,600 MJ. Only the nuclear reactor burns it.",
  },
  nuclear_waste: {
    name: "Radioactive Waste",
    short: "Waste",
    description:
      "What each burned rod leaves in the reactor. Radioactive at short range, also in storage and in your inventory: carry it with a respirator and reprocess it in the refinery.",
  },
  plutonium_rod: {
    name: "Plutonium Rod",
    short: "Plutonium",
    description: "Waste reprocessed with gas and resealed: 5,400 MJ, one and a half times a uranium rod. Reactor only.",
  },
  slag: {
    name: "Mineral Slag",
    short: "Slag",
    description:
      "Glassy byproduct of reprocessing and the refinery's alternate recipes. The smelter gets one ferrite ingot from every two.",
  },
  fluid_tank: {
    name: "Fluid Tank",
    short: "Tank",
    description:
      "300 L reservoir with 4 pipe connections. Holds water or gas, whichever arrives first: absorbs the surplus and returns it when short.",
  },
  gas_collector: {
    name: "Gas Collector",
    short: "Collector",
    description:
      "Atmospheric compressor: only works inside a toxic zone and, with power, sends 120 L/min of Stratic Gas through its pipe.",
  },
  refinery: {
    name: "Refinery",
    short: "Refinery",
    description:
      "Chemical plant: washes ore with water (+50 % ingots) or treats coal and uranium with gas to make polymer and nuclear fuel rods.",
  },
  reactor: {
    name: "Nuclear Reactor",
    short: "Reactor",
    description:
      "3 MW from nuclear rods and 240 L/min of cooling water (two pumps): without water it shuts down for safety. Radioactive while running.",
  },
  heavy_frame: {
    name: "Heavy Frame",
    short: "Frame",
    description: "Lattice of steel and titanium beams clad in polymer. The skeleton of orbital modules.",
  },
  quantum_cpu: {
    name: "Quantum Processor",
    short: "Quantum CPU",
    description: "Computing core encased in polymer and powered by its own cell. Only the Manufacturer makes it.",
  },
  orbital_module: {
    name: "Orbital Module",
    short: "Orb. Module",
    description: "Pressurized station section: two heavy frames, beams and onboard circuitry.",
  },
  propulsion_core: {
    name: "Propulsion Core",
    short: "Propulsion",
    description: "Compact fission engine: quantum processors, frames and a nuclear rod. Requires Nuclear Power.",
  },
} satisfies ItemTexts;
