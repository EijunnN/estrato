import type { PetroPart } from "../../../../petro/items";

/** [name, short, description]: the parts of the petrochemical industry in English. */
export const EN_PETRO_PARTS: Record<PetroPart, [name: string, short: string, description: string]> = {
  rubber: ["Synthetic Rubber", "Rubber", "Gas vulcanized with sulfur in the polymer plant."],
  carbon_fiber: ["Carbon Fiber", "Fiber", "Polymer carbonized with gas: light and stiffer than steel."],
  insulated_cable: ["Insulated Cable", "Ins. cable", "Copper wire sheathed in rubber for high voltage."],
  bearing: ["Precision Bearing", "Bearing", "Ground alloy greased with lubricant."],
  rotor: ["Industrial Rotor", "Rotor", "A steel shaft on precision bearings."],
  stator: ["Stator", "Stator", "Insulated cable wound on ferrite sheet."],
  motor: ["Electric Motor", "Motor", "Rotor and stator: the electrical component of pumps and turbines."],
  chem_filter: ["Chemical Filter", "Filter", "A cartridge of polymer and active carbon for treating water."],
  composite: ["Reinforced Composite", "Composite", "Carbon fiber in resin: orbital and offshore structures."],
  gasket: ["High-pressure Gasket", "Gasket", "Rubber on sheet metal: seals valves, pumps and tanks."],
  catalyst: ["Catalyst", "Catalyst", "Nickel activated with acid: speeds up cracking and fuels."],
  fluid_container: ["Fluid Container", "Container", "A reusable 50 L drum for the packager."],
  packed_naphtha: ["Packaged Naphtha", "Naphtha pk.", "50 L of naphtha in a container."],
  packed_heavy_oil: ["Packaged Fuel Oil", "Fuel oil pk.", "50 L of heavy fuel oil in a container."],
  packed_fuel: ["Packaged Fuel", "Fuel pk.", "50 L of refined fuel: it also refuels the Rover by hand."],
  packed_turbofuel: ["Packaged Turbofuel", "Turbo pk.", "50 L of turbofuel for vehicles and launches."],
  packed_lubricant: ["Packaged Lubricant", "Lubricant pk.", "50 L of industrial lubricant in a container."],
  packed_acid: ["Packaged Acid", "Acid pk.", "50 L of sulfuric acid in a sealed container."],
  tank_wagon: [
    "Tank Wagon",
    "Tanker",
    "Couples to a train at its station: 3,000 L of one fluid between liquid stations.",
  ],
};
