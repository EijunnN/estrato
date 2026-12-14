import { t as tr } from "../../shared/i18n/t";

/** A key cap and what it does, as the suit's footer writes it. */
export const key = (k: string, text: string) => `<b>${k}</b> ${text}`;
const click = (what: "deepUi.kMount" | "deepUi.kPlace", undo: "deepUi.kStrip" | "deepUi.kRemove") =>
  `${key(tr("deepUi.kClick"), tr(what))}　${key(tr("deepUi.kRClick"), tr(undo))}`;

/** Footer line while a part of a crown sector is chosen: its count, what keeps it from being fitted, the keys. */
export function partHint(name: string, have: number, max: number, why: string | undefined, steps: number) {
  const state = why ?? tr(steps ? "deepUi.alignTurn" : "deepUi.aligned");
  return `<b>${name}</b> ${have}/${max}　${state}　${click("deepUi.kMount", "deepUi.kStrip")}　${key("R", tr("deepUi.kRotate"))}　${key("Q", tr("deepUi.kNext"))}`;
}

/** Footer line while a deep-base block is chosen: its name, its bill and the keys. */
export function blockHint(name: string, bill: string) {
  return `<b>${name}</b>　${bill}　${click("deepUi.kPlace", "deepUi.kRemove")}　${key("Q", tr("deepUi.kNext"))}`;
}

/** The suit's controls that are always on offer in the deep region. */
export const suitHint = (boots: boolean) =>
  `${key("B", tr(boots ? "deepUi.kUnboots" : "deepUi.kBoots"))}　${key(tr("deepUi.kSpace"), tr("deepUi.kUpDown"))}　${key("J", tr("deepUi.kConsole"))}`;

/** Umbra's header while she flies: the leg (or the tow), the seconds to arrival and where she is heading. */
export const legHeader = (tow: boolean, leg: string, s: number, toDeep: boolean) =>
  tr("deepUi.legHead", {
    leg: tow ? tr("deepUi.legTow") : leg.toUpperCase(),
    s,
    dest: tr(toDeep ? "deepUi.destDeep" : "deepUi.destStation"),
  });

/** Umbra's header while she is docked, with her fuel and coolant. */
export const dockedHeader = (atDeep: boolean, fuel: number, coolant: number) =>
  tr(atDeep ? "deepUi.dockedDeep" : "deepUi.dockedYard", { fuel, coolant });

/** The warning about a disturbance: under way, or coming within a minute. */
export const stormNote = (on: boolean, left: number, wait: number) =>
  on ? `<i>${tr("deepUi.stormOn", { s: left })}</i>` : wait < 60 ? tr("deepUi.stormWait", { s: wait }) : "";
