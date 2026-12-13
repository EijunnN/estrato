import { beltTier } from "../../shared/data/ports";
import type { RouteStyle } from "../../shared/routing/route";
import { type SupportAt, snapRise } from "../../shared/stacking/stacks";
export const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
export const styleOf = (s: unknown): RouteStyle => (s === "straight" ? "straight" : "curve");
/** How a new support is laid, from the network: belt tier and route, a rise in steps, or the support to stack it on. */
export const supportOf = (m: SupportAt): SupportAt => ({
  ...{ tier: beltTier(m.tier), style: styleOf(m.style) },
  ...{ rise: snapRise(m.rise), on: finite(m.on) ? m.on : undefined },
});
/** How a machine is placed: the height aimed at (on a floor), a lift's way and floors, a support's rise and floor level. */
export type PlaceOpts = {
  precise?: boolean;
  aimY?: number;
  reversed?: boolean;
  floors?: number;
  rise?: number;
  level?: number;
};
