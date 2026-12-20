import type { PetroType } from "../../../../petro/types";

/** [name, short, what it does]: the machines of G11 in English (the description is its kit's and its Codex role). */
export const EN_PETRO: Record<PetroType, [name: string, short: string, description: string]> = {
  oil_pump: [
    "Oil Pump Mk.1",
    "Pumpjack",
    "A pumpjack on a land oil deposit (V): 120 L/min of crude at normal purity with 90 kW.",
  ],
  oil_derrick: [
    "Drilling Derrick Mk.2",
    "Derrick",
    "A lattice derrick on a land oil deposit: 480 L/min of crude with 320 kW and two outlets.",
  ],
  oil_platform: [
    "Offshore Oil Platform",
    "Platform",
    "A megaplatform over an offshore oil deposit: 1,200 L/min of crude with 750 kW and four outlets.",
  ],
  distiller: [
    "Fractional Distillation Tower",
    "Distillation",
    "Splits crude into naphtha, fuel oil and gas at once, each through its own flange. Stops when any outlet fills. On ladders, hold Space to climb or C to descend.",
  ],
  cracker: ["Cracking Plant", "Cracker", "Breaks fuel oil with water into naphtha and gas. Leaves wastewater."],
  fuel_refinery: ["Fuel Refinery", "Fuel ref.", "Refines naphtha into fuel, or fuel and hydrogen into turbofuel."],
  polymer_plant: ["Polymer Plant", "Polymers", "Plastic, rubber, carbon fiber and resin from naphtha and gas."],
  chem_plant: ["Chemical Plant", "Chemistry", "Sulfuric acid, lubricant, catalysts and bearings."],
  electrolyzer: [
    "Electrolyzer",
    "Electrolyzer",
    "Splits water into hydrogen and oxygen with 900 kW: it never gives back more energy than it uses.",
  ],
  treatment: [
    "Treatment Plant",
    "Treatment",
    "Cleans wastewater: returns water and recovers sulfur with chemical filters.",
  ],
  packager: [
    "Industrial Packager",
    "Packager",
    "Fills 50 L containers with the fluid of its pipe for belts, drones and trains.",
  ],
  unpackager: [
    "Unpackager",
    "Unpackager",
    "Empties containers and drums into its pipe and returns the empty container.",
  ],
  fuel_gen: [
    "Fuel Generator",
    "Fuel gen.",
    "3.6 MW burning fuel oil, naphtha, fuel or turbofuel from its pipe, following demand.",
  ],
  gas_turbine: ["Industrial Gas Turbine", "Gas turbine", "6 MW burning gas or hydrogen from its pipe."],
  combined: [
    "Combined Cycle Plant",
    "Comb. cycle",
    "12 MW: burns fuel or gas and recovers the heat as steam. Needs 300 L/min of water.",
  ],
  tank2: ["Industrial Tank", "Tank", "12,000 L of one fluid, four flanges. You can lock its fluid and set its alarms."],
  tank3: ["Large Cylindrical Tank", "Large tank", "60,000 L of one fluid, four flanges and a spiral staircase."],
  tank4: ["Petrochemical Terminal", "Terminal", "240,000 L of one fluid and six flanges: a refinery's tank farm."],
  booster: ["Pressure Pump Mk.1", "Pressure I", "Lifts fluid 24 m above itself and lets 1,200 L/min through. 60 kW."],
  booster2: [
    "Pressure Pump Mk.2",
    "Pressure II",
    "Lifts fluid 60 m above itself and lets 2,400 L/min through. 180 kW.",
  ],
  check_valve: ["Check Valve", "Check valve", "Fluid passes from its inlet to its outlet and never comes back."],
  flow_valve: ["Flow Control Valve", "Flow valve", "Limits the flow passing through to the figure you set."],
  fluid_splitter: [
    "Fluid Distributor",
    "Distributor",
    "Splits one line into three by priority: front, left and right.",
  ],
  pipe_cross: ["Independent Pipe Crossing", "Crossing", "Two lines cross without mixing."],
  flow_meter: ["Digital Flow Meter", "Meter", "Shows the real flow and the fluid passing through its line."],
  pipe_rack: ["Multi-pipe Support", "Rack ×3", "Three independent lines, one above another, on a single post."],
  fluid_dock: [
    "Liquid Rail Station",
    "Liquid dock",
    "Next to a train station: loads or unloads the tank wagons of its trains.",
  ],
  fuel_station: [
    "Refuelling Station",
    "Refuelling",
    "Fills the tank of the Rover that stops beside it with fuel from its pipe.",
  ],
};
