import type { ItemId } from "../data/items";
import type { BeltTier } from "../data/ports";
import type { RouteStyle } from "../routing/route";

/**
 * An item riding a belt, `d` meters from the belt's start (a belt lists its
 * items head first). `id` is unique in the room for as long as the item rides,
 * so clients follow each item exactly between updates.
 */
export interface BeltItem {
  id: number;
  item: ItemId;
  d: number;
}

/**
 * A conveyor belt from an output port of machine `from` to an input port of
 * machine `to` (`*Port`: index in MACHINES[type].ports), `length` meters along
 * its curve, `cost` belt items spent (returned with what rides it when removed).
 */
export interface BeltState {
  id: number;
  from: number;
  fromPort: number;
  to: number;
  toPort: number;
  length: number;
  cost: number;
  items: BeltItem[];
  /**
   * 2: a titanium Mk2 belt, twice as fast (paid and returned in belt2); 3: a gravitational conduit, four times as
   * fast (grav_conduit); 1 or left out: a plain belt. Read it through beltTier (ports.ts).
   */
  tier?: BeltTier;
  /**
   * A conduit (tier 3) with no powered gravity anchor in range: it carries at plain belt speed (rules/belts.ts
   * flowSpeed) and its guide strip dims. Set by the server; left out while it runs at full speed.
   */
  slow?: boolean;
  /** "straight": square runs with 90° bends; left out: a curve. */
  style?: RouteStyle;
}
