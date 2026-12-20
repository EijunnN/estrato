import type { FluidKind } from "./kinds";

/** What the machines of G11 keep besides the fields every machine has (all optional: older machines have none). */
export interface PetroFields {
  /** Plants and generators fed by pipe: litres of each fluid they hold, a small tank behind every flange. */
  fluids?: Partial<Record<FluidKind, number>>;
  /** A flow valve: the most it lets through (L/min); left out: wide open. */
  limit?: number;
  /** A tank: the only fluid it takes, even when empty (left out: whichever fills it first). */
  lock?: FluidKind | null;
  /** A tank: the shares of its capacity (0..1) under and over which it raises its alarm. */
  alarm?: [low: number, high: number];
  /** A well: how rich its oil field is (0.75, 1 or 1.5 times its nominal flow). */
  rich?: number;
  /** A flange of the machine stands higher than its circuit's pressure reaches: it needs a pressure pump. */
  dry?: boolean;
}

/** Flow limits a valve may be set to (L/min), in the order its page cycles through them. */
export const VALVE_STEPS = [30, 60, 120, 240, 300, 480, 600, 1200, 2400] as const;
export const isValveStep = (v: unknown): v is number => (VALVE_STEPS as readonly unknown[]).includes(v);
