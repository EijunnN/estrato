import type { PhaseText } from "../../../../campaign/phaseText";

/** Phases 1–4, the base campaign. */
export const EN_PHASES: PhaseText[] = [
  {
    name: "Initial Infrastructure",
    objectives: {
      recon: {
        name: "Reconnaissance",
        hint: "Scan with V, extract ferrite and pick up branches from the ground",
      },
      first_power: {
        name: "First Power",
        hint: "Craft (Q) an Extractor, a Generator and Cable; connect them and feed in branches (E)",
      },
      smelt_nexus: { name: "Smelting and Nexus", hint: "Place a Smelter and a Research Nexus" },
      first_belt: {
        name: "First Automation",
        hint: "Research Basic Logistics (K) and run a belt to a Storage or Nexus",
      },
    },
  },
  {
    name: "Industrial Frontier & Gases",
    objectives: {
      compound: { name: "Compound Production", hint: "One Assembler at work and 4 Foundations placed" },
      steam: { name: "Pressurized Steam", hint: "Water Pump piped to a Turbine that generates power" },
      toxic: {
        name: "Hostile Atmosphere",
        hint: "R-7 Respirator, an Extractor on Titanium and a Gas Collector feeding a Tank or Refinery",
      },
    },
  },
  {
    name: "Long-Range Network",
    objectives: {
      heavy_logistics: {
        name: "Heavy Logistics",
        hint: "A Drone route (SEND and RECEIVE on one channel) or a Train on one line",
      },
      high_power: {
        name: "High Power and Manufacturing",
        hint: "A Manufacturer and a Reactor running, or Solar + Battery on the grid",
      },
    },
  },
  {
    name: "Orbital Assembly: Project Estrato",
    objectives: {
      fission: { name: "Fission Online", hint: "A 3 MW Reactor running with water cooling" },
      integrated: { name: "Integrated Network", hint: "A Drone route and a Train line active at the same time" },
    },
  },
];
