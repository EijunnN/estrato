import type { PhaseText } from "../../../../campaign/phaseText";
import { REQUIRED_DECKS } from "../../../../gravity/deeds";

/** Phases 5–7, the optional contracts after the campaign. */
export const EN_QUANTUM: PhaseText = {
  name: "The Quantum Threshold",
  objectives: {
    strata: { name: "Deep Strata", hint: "Run a deep extractor over a deposit." },
    cryogenics: { name: "Cryogenic Network", hint: "Cool the running accelerator with a tower." },
    confinement: { name: "Containment", hint: "Stabilize exotic matter and power up the quantum fabricator." },
  },
};
export const EN_ENERGY: PhaseText = {
  name: "Energy Revolution",
  objectives: {
    plasma: { name: "First Light", hint: "Feed a grid from the fusion plant." },
    antipower: { name: "Antimatter", hint: "Bring an antimatter plant online." },
    dual_grid: { name: "Stellar Grid", hint: "Link both active plants to a running accelerator." },
  },
};
export const EN_GRAVITY: PhaseText = {
  name: "Gravity Is a Choice",
  objectives: {
    graviton: { name: "Graviton Synthesis", hint: "Start a graviton synthesizer." },
    field: { name: "A Field of Our Own", hint: "Activate a field generator in reduced or near-zero gravity." },
    levitation: {
      name: "Suspended Industry",
      hint: `Keep ${REQUIRED_DECKS} antigravity foundations held by an active anchor, with a machine running on top.`,
    },
    grav_logistics: { name: "Weightless Cargo", hint: "Move materials through a gravity conduit or coupler." },
    warp: { name: "Warp Drive", hint: "Craft a gravitational warp drive at the field forge." },
  },
};
