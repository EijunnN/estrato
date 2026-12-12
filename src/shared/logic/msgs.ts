import type { LogicCfg } from "./fields";

/**
 * Working a logic piece from its page (within reach, like any machine): change its settings (only the fields sent),
 * write a sign's text, or flip a switch by hand.
 */
export type LogicClientMsg =
  | { t: "logic_set"; id: number; cfg?: Partial<LogicCfg>; text?: string }
  | { t: "logic_toggle"; id: number };
