import type { ItemTexts } from "./types";

export const EN_GRAVITY_ITEMS = {
  graviton: {
    name: "Graviton Crystal",
    short: "Graviton",
    description: "Stabilized matter crystallized in an intense field. The basis of all gravity engineering.",
  },
  grav_coil: {
    name: "Gravity Coil",
    short: "G Coil",
    description: "Superconducting winding around a graviton crystal. Bends the field around it.",
  },
  field_stabilizer: {
    name: "Field Stabilizer",
    short: "Stabilizer",
    description: "Keeps a gravitational field still and cold. Required by platforms, conduits and vehicles.",
  },
  antigrav_core: {
    name: "Antigravity Core",
    short: "AG Core",
    description: "Cancels the weight of whatever it holds. The heart of anchors, harnesses and the Hover Explorer.",
  },
  warp_engine: {
    name: "Gravitational Warp Drive",
    short: "Warp Drive",
    description: "Folds gravity ahead of a ship. The station needs it for the transit ship.",
  },
  graviton_synth: {
    name: "Graviton Synthesizer",
    short: "G Synth",
    description: "Crystallizes stabilized matter and superconductors into graviton crystals. Requires 6 MW.",
  },
  field_forge: {
    name: "Field Forge",
    short: "Forge",
    description: "Assembles coils, stabilizers, cores and warp drives in suspension. Requires 3.2 MW.",
  },
  gravity_field: {
    name: "Gravity Field Generator",
    short: "G Generator",
    description: "Alters gravity around it: reduced, near zero or lift. Draws power by radius and mode.",
  },
  grav_anchor: {
    name: "Gravity Anchor",
    short: "G Anchor",
    description: "Holds up to 24 antigravity foundations at 48 m. Without power it locks them in place: nothing falls.",
  },
  grav_coupler: {
    name: "Gravity Coupler",
    short: "G Coupler",
    description:
      "Sends materials to another coupler on the same channel within 120 m. Draws more the farther it reaches.",
  },
  grav_lift: {
    name: "Gravity Lift",
    short: "G Lift",
    description: "Energy column that raises and lowers players up to 48 m. Jump to go up, crouch to go down.",
  },
  hover_pad: {
    name: "Charging Pad",
    short: "Charger",
    description: "Recharges the cells of the Hover Explorer parked on top from the power grid.",
  },
  hover: {
    name: "Hover Explorer",
    short: "Hover",
    description:
      "Antigravity vehicle: floats over land and water. E to pilot, F for the trunk. Recharges at a charging pad.",
  },
  hoverpack: {
    name: "Gravity Harness",
    short: "G Harness",
    description:
      "When equipped, SPACE twice to float: rise with SPACE, descend with C. Draws power from a nearby power grid; away from it only the landing reserve remains.",
  },
  grav_conduit: {
    name: "Gravity Conduit",
    short: "G Conduit",
    description:
      "2 m conduit segment: items travel suspended at 6 m/s, four times a belt. With it in hand, click a belt to upgrade it.",
  },
  beam_receiver: {
    name: "Beam Receiver",
    short: "Receiver",
    description: "Receives up to 50 MW from the Horizon Crown and delivers it to the grid you connect it to.",
  },
  roboport: {
    name: "Roboport",
    short: "Roboport",
    description:
      "Hive of construction bots: with power and bots, it builds the blueprints you stamp within 72 m using materials from the storages in its zone, dismantles batches and restocks your inventory. 150 kW.",
  },
  constructor_bot: {
    name: "Construction Bot",
    short: "Bot",
    description:
      "Work drone with a plasma welder. Charges at a roboport (up to 8): each one places pieces, dismantles them or carries you up to 40 units per trip.",
  },
} satisfies ItemTexts;
