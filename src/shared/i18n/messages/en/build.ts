import type { Messages } from "../../t";
import type { build as es } from "../es/build";

export const build: Messages<typeof es> = {
  rowNotContiguous: "Row isn't contiguous",
  noMaterial: "Out of material",
  invalidBelt: "Invalid belt",
  invalidPort: "Invalid port",
  leaveTwoMeters: "Leave 2 m to each end",
  noFloorSupport: "No support on that floor",
  researchFirst: "Research {name}",
  missingItems: "Missing {list}",
  needAlt: "The blueprint uses an alternate recipe (ALT) the colony doesn't have yet",
  badCode: "Invalid code, or outside the blueprint limits",
  noCharge: "No charge · park it on a Charging Pad",
  wallTooHigh: "Wall too high",
  machineInWay: "Machine in the way",
  deepWater: "Deep water",
  wallOrPillar: "Wall or pillar",
  noClearance: "No clearance",
  otherRover: "Another Rover",
  treeInWay: "Tree in the way",
  roughGround: "Terrain too uneven",
  noAnchor: "Needs a powered Gravity Anchor with free capacity within 48 m",
  fluidMix: "Water and Gas can't be mixed in the same pipe",
};
