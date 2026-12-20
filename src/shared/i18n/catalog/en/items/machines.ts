import type { ItemTexts } from "./types";

export const EN_MACHINE_ITEMS = {
  extractor: {
    name: "Extractor",
    short: "Extractor",
    description:
      "Automatic drill. Anchors onto a deposit (ferrite, coal, copper, titanium or uranium) and extracts its ore as long as it has power.",
  },
  generator: {
    name: "Combustion Generator",
    short: "Generator",
    description: "Burns branches, logs or coal and powers the machines you connect with cable.",
  },
  pole: {
    name: "Power Pole",
    short: "Pole",
    description: "Ferrite mast with insulators. Carries power far, span by span: up to 4 cables per pole.",
  },
  smelter: {
    name: "Smelter",
    short: "Smelter",
    description: "Electric furnace. Smelts ferrite or copper ore into ingots while its grid has power.",
  },
  storage2: {
    name: "Industrial Storage Mk2",
    short: "Depot Mk2",
    description: "Holds 2400 units. 2 inputs and 2 outputs with individual filters and priorities.",
  },
  storage3: {
    name: "Logistics Storage Mk3",
    short: "Logistics Mk3",
    description: "Holds 9600 units. 4 inputs and 4 outputs with individual filters and priorities.",
  },
  storage4: {
    name: "Gravity Vault Mk4",
    short: "Vault Mk4",
    description: "Holds 38400 units. 6 inputs and 6 outputs with individual filters and priorities.",
  },
  storage: {
    name: "Storage",
    short: "Storage",
    description: "Shared armored container: whatever anyone stores, the rest of the team can take out.",
  },
  splitter: {
    name: "Splitter",
    short: "Splitter",
    description: "Divides an input belt among up to 3 outputs, in turn; skips those that are full or have no belt.",
  },
  merger: {
    name: "Merger",
    short: "Merger",
    description: "Joins up to 3 input belts into a single output, in turn, giving priority to none.",
  },
  assembler: {
    name: "Assembler",
    short: "Assembler",
    description:
      "Electric workshop with 2 inputs: choose a recipe and join two ingredients into a part (beams, circuits).",
  },
  pump2: {
    name: "Industrial Pump Mk.2",
    short: "Industrial 2",
    description: "Twin intakes deliver 480 L/min at 160 kW.",
  },
  pump3: { name: "Pumping Station Mk.3", short: "Pumping 3", description: "Four towers deliver 960 L/min at 280 kW." },
  pump4: {
    name: "Hydraulic Complex Mk.4",
    short: "Hydraulic 4",
    description: "Ocean intake delivers 2,400 L/min at 600 kW.",
  },
  thermal: {
    name: "Coal Power Station",
    short: "Coal plant",
    description: "Burns coal and 150 L/min of water for 1.8 MW.",
  },
  pipe2: {
    name: "Reinforced Pipe Mk.2",
    short: "Reinforced 2",
    description: "600 L/min. Click an existing pipe to upgrade. Each new support costs one basic pipe.",
  },
  pipe4: {
    name: "Superconducting Pipe Mk.4",
    short: "Superconducting 4",
    description:
      "2,400 L/min. Handles a standard Mk.4 pump on one line. Click a pipe to upgrade. Each new support costs one basic pipe.",
  },
  pipe3: {
    name: "Armoured Pipe Mk.3",
    short: "Armoured 3",
    description: "1,200 L/min. Click an existing pipe to upgrade. Each new support costs one basic pipe.",
  },
  pump: {
    name: "Water Pump",
    short: "Pump",
    description:
      "Floating platform: place it on a lake or the sea and, with power, it pumps 120 L/min through its pipe.",
  },
  turbine: {
    name: "Steam Turbine",
    short: "Turbine",
    description:
      "720 kW boiler and turbine: burns branches, logs or coal at twice the efficiency of a generator (half the fuel per kWh) and needs water (60 L/min at full load) from a pump.",
  },
  nexus: {
    name: "Research Nexus",
    short: "Nexus",
    description:
      "The team's science terminal: deliver here, by hand or by belt, the materials for the room's active research.",
  },
  rover: {
    name: "Rover 4×4",
    short: "Rover",
    description: "Place on the ground to drive and haul up to 600 units. E to drive, F to load and refuel.",
  },
  belt3: { name: "Conveyor Mk3", short: "Conveyor Mk3", description: "Reinforced copper · 360/min" },
  belt4: { name: "Conveyor Mk4", short: "Conveyor Mk4", description: "Hybrid traction · 600/min" },
  belt5: { name: "Conveyor Mk5", short: "Conveyor Mk5", description: "Linear induction · 900/min" },
  boxcar: { name: "Atlas wagon", short: "Atlas wagon", description: "Couple at a station for 300 additional units." },
  hauler: {
    name: "Titan truck",
    short: "Titan truck",
    description: "Connect two stations by road from the loading panel.",
  },
  belt2: {
    name: "Belt Mk2",
    short: "Belt Mk2",
    description:
      "A 2 m titanium belt segment: moves items at double speed (3 m/s). With it in hand, click a normal belt to upgrade it without emptying it.",
  },
  smart_splitter: {
    name: "Smart Splitter",
    short: "Smart Split.",
    description:
      "Splitter with one rule per output: any item, only a specific one, the overflow the others don't accept, or closed.",
  },
  lift: {
    name: "Belt Lift",
    short: "Lift",
    description:
      "A 5.5 m tower that raises items one floor (4 m) from its lower port to the upper one; can be reversed to lower them.",
  },
  power_cell: {
    name: "Power Cell",
    short: "Cell",
    description:
      "Titanium accumulator with two control circuits. Comes out of the assembler and is the heart of panels, batteries and jetpacks.",
  },
  hydro: {
    name: "Hydroelectric Plant",
    short: "Hydro",
    description:
      "Tides turn the wheel day and night (180–360 kW). Place in water at least 1 m deep and connect a cable. No pump, pipes or fuel needed.",
  },
  solar: {
    name: "Solar Panel",
    short: "Solar Panel",
    description:
      "Tilted photovoltaic array: up to 120 kW for free in full sun, less at dawn and dusk, none at night. Use it before any fuel.",
  },
  battery: {
    name: "Industrial Battery",
    short: "Battery",
    description:
      "60 MJ cell bank. Charges from the grid's surplus (up to 180 kW) and sustains it when power runs short (up to 300 kW): at night, for example.",
  },
  jetpack: {
    name: "J-4 Jetpack",
    short: "Jetpack",
    description:
      "Twin back thrusters. When equipped, hold SPACE in the air to climb or slow your fall; recharges when you touch the ground.",
  },
  power_tower: {
    name: "High-Voltage Tower",
    short: "HV Tower",
    description:
      "16 m steel lattice with glass insulators. Between two towers the cable spans up to 120 m (30 m with poles and machines); up to 6 cables per tower.",
  },
} satisfies ItemTexts;
