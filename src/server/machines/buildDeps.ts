import type { Blueprint } from "../../shared/blueprints/blueprint";
import type { Anchor } from "../../shared/blueprints/plan";
import type { ItemId } from "../../shared/data/items";
import type { ServerMsg } from "../../shared/net/protocol";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Inventories } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";
import type { TechSystem } from "../tech/TechSystem";

/** What the build systems need of their room: the world, the clock, messaging, inventories, research and sunlight. */
export interface BuildDeps {
  world: WorldGen;
  now(): number;
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  /** A message with text for everyone, each in their language (see presence/Outbox.ts; none: a test rig). */
  announce?(write: () => ServerMsg): void;
  /** Add items (clamped to the cap); returns how many fit. */
  give(p: ServerPlayer, item: ItemId, count: number): number;
  /** True if all these items would fit in the player's inventory. */
  fits(p: ServerPlayer, items: Array<[ItemId, number]>): boolean;
  syncInventory(p: ServerPlayer): void;
  /** The room's research, which every nexus feeds (none: nexuses take nothing). */
  research?: Pick<TechSystem, "needs" | "deliver" | "contribute" | "state"> & {
    produced?(item: ItemId): void;
    conduitDelivered?(): void;
  };
  /** The top of the foundation a support at (x, z) would stand on (picked by the builder's height), if any. */
  roadSites?: () => Iterable<import("../../shared/data/structures").StructureState>;
  felledTree?: (id: number) => boolean;
  floorY?(x: number, z: number, level: number): number | undefined;
  /** Sunlight on the solar panels now, 0..1 (none: always full sun). */
  sun?(): number;
  day?(): number;
  /** May the colony use this recipe? Alternative recipes are unlocked by capsules (none: all of them). */
  alts?(recipe: string): boolean;
  /** Why a machine cannot be dismantled now, for the systems outside the build ones (a roboport with jobs). */
  busy?(id: number): string | null;
  /** Hand a blueprint stamp to the roboports: null when a job was ordered, else why not (none: no robots). */
  robotStamp?(p: ServerPlayer, bp: Blueprint, at: Anchor): string | null;
}

export function roomBuildDeps(
  inventories: Inventories,
  {
    world,
    send,
    broadcast,
    now,
    sun,
    day,
    announce,
  }: Pick<BuildDeps, "world" | "send" | "broadcast" | "now" | "sun" | "day" | "announce">,
): BuildDeps {
  const syncInventory = (p: ServerPlayer) => send(p, { t: "inv", inventory: p.inventory });
  return {
    world,
    send,
    broadcast,
    now,
    sun,
    day,
    announce,
    syncInventory,
    give: (p, item, n) => {
      const count = inventories.give(p, item, n);
      syncInventory(p);
      return count;
    },
    fits: (p, items) => inventories.fits(p, items),
  };
}
