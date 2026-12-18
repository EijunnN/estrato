import type { ItemId } from "../../shared/data/items";
import { BELT_ITEM, type BeltTier, tierOf } from "../../shared/data/ports";
import { type Grade, gradeOf, pipeItem } from "../../shared/hydraulics/lines";
import type { Inventory } from "../../shared/net/protocol";
import { Favorites } from "../control/Favorites";
import { type Action, SLOTS } from "../core/Input";
import { HOTBAR_SIZE, placeMode, pressSlot, type Slots } from "../ui/hotbar/hotbarSlots";

/** The build modes the bar starts (BuildMode, StructureMode, BeltMode, PipeMode, WireMode, RailMode). */
export interface QuickModes {
  rovers?: { active: boolean; kind: "rover" | "hover"; start(kind?: "rover" | "hover"): void };
  build: { item: ItemId | null; start(item: ItemId): void };
  raising: { item: ItemId | null; start(item: ItemId): void };
  laying: { active: boolean; tier: BeltTier; start(from: null, port: null, tier: BeltTier): void };
  piping: { active: boolean; grade?: Grade; start(from?: null, grade?: Grade): void };
  wire: { active: boolean; start(): void };
  railway: { mode: { active: boolean; start(): void } };
}

/**
 * The quick bar (keys 1–8): which item sits in each slot, and what is in hand. A placeable item (machine, building
 * piece, Mk1/Mk2 belt or conduit, pipe, cable) goes straight into its build mode; pressing its key again or right-clicking (the
 * modes' own cancel) puts it away. Anything else is just held, so its name shows above the bar.
 */
export class QuickSlots {
  readonly favorites = new Favorites();
  slots: Slots = new Array(HOTBAR_SIZE).fill(null);
  /** A non-placeable item picked from the bar. */
  private picked: ItemId | null = null;

  constructor(
    private readonly modes: QuickModes,
    /** End whichever build mode runs; true if one did. */
    private readonly stop: () => boolean,
  ) {}

  /** The item whose build mode runs (also when started from the wrist menu), else the one picked. */
  get active(): ItemId | null {
    return this.placingItem ?? this.picked;
  }

  get placingItem(): ItemId | null {
    const m = this.modes;
    if (m.rovers?.active) return m.rovers.kind;
    if (m.build.item) return m.build.item;
    if (m.raising.item) return m.raising.item;
    if (m.laying.active) return BELT_ITEM[m.laying.tier];
    if (m.piping.active) return pipeItem(m.piping.grade);
    if (m.railway.mode.active) return "rail";
    return m.wire.active ? "cable" : null;
  }

  /** Follow the inventory, then act on keys 1–8. */
  update(input: { pressed(a: Action): boolean }, inv: Inventory) {
    this.slots = this.favorites.assign(this.slots, inv);
    if (this.picked && !((inv[this.picked] ?? 0) > 0)) this.picked = null;
    const key = SLOTS.findIndex((a) => input.pressed(a));
    const item = this.slots[key];
    if (key >= 0 && (!item || inv[item])) this.press(key);
  }

  press(index: number) {
    const p = pressSlot(this.slots, index, this.active);
    if (!p) return;
    this.stop();
    this.picked = p.t === "select" ? p.item : null;
    if (p.t === "place") this.place(p.item);
  }

  place(item: ItemId) {
    const m = this.modes;
    const mode = placeMode(item);
    if (mode === "rover") m.rovers?.start(item === "hover" ? "hover" : "rover");
    else if (mode === "machine") m.build.start(item);
    else if (mode === "structure") m.raising.start(item);
    else if (mode === "belt") m.laying.start(null, null, tierOf(item) ?? 1);
    else if (mode === "pipe") m.piping.start(null, gradeOf(item));
    else if (mode === "wire") m.wire.start();
    else if (mode === "rail") m.railway.mode.start();
  }
}
