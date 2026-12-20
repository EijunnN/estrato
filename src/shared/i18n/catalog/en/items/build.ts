import { GRID_EN } from "../../../../grid/catalog";
import type { ItemTexts } from "./types";

export const EN_BUILD_ITEMS = {
  ...GRID_EN,
  manufacturer: {
    name: "Manufacturer",
    short: "Manufact.",
    description: "3-input, 240 kW factory: builds frames, quantum processors, orbital modules and propulsion cores.",
  },
  overclock_core: {
    name: "Stratic Core",
    short: "Core",
    description:
      "Violet crystal with gold rings that floats in extreme places of the world. Inserted into a machine it speeds it up: one at 150 %, two at 200 % (uses more power).",
  },
  foundation: {
    name: "Foundation 8×8",
    short: "Foundation",
    description:
      "8 × 8 m industrial slab, 1 m thick, with 3 m footings that bridge slopes. Machines, belts and pipes are built on top.",
  },
  ramp: {
    name: "Ramp 8×8",
    short: "Ramp",
    description: "8 × 8 m ramp that rises 2 m (14°) with non-slip strips: two in a row climb a full floor.",
  },
  wall: {
    name: "Wall 8×4",
    short: "Wall",
    description:
      "Corrugated wall 8 m wide and 4 m tall with a steel frame. Encloses halls and supports the floor above.",
  },
  door_wall: {
    name: "Door Wall",
    short: "Door",
    description: "8 × 4 m wall with a central 2.8 × 3 m opening you can walk through: the hall's entrance.",
  },
  window_wall: {
    name: "Window Wall",
    short: "Window",
    description: "8 × 4 m wall with a large window framed in cyan-tinted glass: you can see the lit hall from outside.",
  },
  walkway: {
    name: "Walkway",
    short: "Walkway",
    description:
      "8 × 2.5 m pedestrian walkway with railings: goes beside foundations and ramps, on top of walls or after another walkway, to cross over belts and machines.",
  },
  belt_wall: {
    name: "Belt Pass-Through Wall",
    short: "Belt Wall",
    description: "Two armored openings at 0.9 m for belts. The centers sit 2 m either side of the axis.",
  },
  pipe_wall: {
    name: "Pipe Pass-Through Wall",
    short: "Pipe Wall",
    description: "Two flanges at 1.2 m to carry water or gas into the hall.",
  },
  roof: {
    name: "Industrial Roof",
    short: "Roof",
    description: "Walkable 8 × 8 m cover with trusses and two wireless light strips.",
  },
  skylight_roof: {
    name: "Skylight Roof",
    short: "Skylight",
    description: "8 × 8 m roof with a walkable central glass panel to see the sky.",
  },
  stairs: {
    name: "Industrial Stairs",
    short: "Stairs",
    description: "3 × 8 m flight with railings. From a free edge, use PgDn to descend 4 m or PgUp to climb.",
  },
  pillar: {
    name: "Structural Pillar",
    short: "Pillar",
    description: "4 m steel column. Fits at corners and edge centers and takes another column on top.",
  },
  grav_foundation: {
    name: "Antigravity Foundation",
    short: "AG Foundation",
    description:
      "Floating 8 × 8 m slab: alone it sits 12 m above the ground, next to another slab it follows its level. Takes machines, belts, pipes and walls. Held by a powered gravity anchor at 48 m.",
  },
  energy_rail: {
    name: "Energy Railing",
    short: "Railing",
    description: "8 m long, 1.1 m high energy barrier for a slab's edge: lets no one fall into the void.",
  },
  floodlight: {
    name: "Floodlight Tower",
    short: "Floodlight",
    description:
      "11 m mast with a bar of warm floodlights: lights up a large part of the base at night. 30 kW, switches off with E.",
  },
  radar_tower: {
    name: "Radar Tower",
    short: "Radar",
    description:
      "14 m tower with a rotating antenna: while running, the whole team's tactical map shows every deposit and Stratic core within 240 m. 120 kW.",
  },
  logic_sensor: {
    name: "Status Sensor",
    short: "Sensor",
    description:
      "Reads the nearest storage, tank or battery (or the batteries on its grid if you wire it) and emits a signal on a logic channel when its condition is met: Battery < 30 %, Polymer > 400…",
  },
  power_switch: {
    name: "Logic Power Switch",
    short: "Switch",
    description:
      "Goes between two sectors of the grid with a cable on each side. Opens or closes by hand (E) or by itself, on a logic channel's signal: cuts the secondary factory when the battery runs low and protects the essentials.",
  },
  sign_panel: {
    name: "Programmable LED Panel",
    short: "LED Panel",
    description:
      "2.4 m industrial sign: shows the team's text or what the machine beside it stores, and turns red when its logic channel's alarm trips.",
  },
} satisfies ItemTexts;
