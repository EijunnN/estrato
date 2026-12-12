import type { ItemId } from "../data/items";

/** How a sensor compares what it reads with its threshold. */
export type Cmp = "<" | ">" | "=";

/**
 * The settings of a logic piece. A sensor publishes on channel `ch` whether what it reads (units, litres, MJ, or a
 * percentage with `pct`; one `item` of a storage, or all of it) is `cmp` `value`. A power switch opens while the
 * signal of its channel is on (closes instead with `invert`; channel 0: by hand only). A sign turns to its alarm colors
 * while its channel is on and, with `metric`, shows what the machine next to it holds.
 */
export interface LogicCfg {
  ch: number;
  cmp: Cmp;
  value: number;
  pct: boolean;
  item: ItemId | null;
  invert: boolean;
  metric: boolean;
}

/** What the v24 machines add to MachineState (all left out on every other machine and in older saves). */
export interface FrontierFields {
  logic?: LogicCfg;
  /** Sensor: its condition holds now. Switch and sign: their channel's signal is on. */
  signal?: boolean;
  /** Sensor and sign: the storage, tank or battery they read (the nearest one; none: the sensor's own power network). */
  link?: number;
  /** Sensor and sign: the last value read (in the unit of its settings). */
  reading?: number;
  /** Power switch: open, so no power crosses it. */
  open?: boolean;
  /** Sign: the team's text. */
  text?: string;
}
