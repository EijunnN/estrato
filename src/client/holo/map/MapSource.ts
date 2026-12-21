import type { StructureState } from "../../../shared/data/structures";
import type { MsgKey } from "../../../shared/i18n/t";
import type { BeltState, CableState, MachineState, PipeState, PlayerInfo } from "../../../shared/net/protocol";
import type { WorldGen } from "../../../shared/world/worldgen";
import { MapPins } from "../../control/MapPins";
import { Monitor } from "../../control/Monitor";
import { Tasks } from "../../control/Tasks";
import type { DroneMark } from "../../drones/Drones";
import type { RailFeeds } from "../../trains/ui/mapTrains";
import { Discovery, type DiscoveryStore } from "./Discovery";
import { MapTiles } from "./MapTiles";
import { MapView, type Point } from "./mapView";

/** The map's area on the hologram canvas, and the side panel to its right. */
export const MAP_RECT = { x: 30, y: 96, w: 900, h: 568 };

export type MapLayer = "nets" | "machines" | "deposits" | "players";
/** Layer switches with the key of the name each shows (written with t() when drawn). */
export const LAYERS: Array<[MapLayer, MsgKey]> = [
  ["nets", "holoMap.layNets"],
  ["machines", "holoMap.layMachines"],
  ["deposits", "holoMap.layDeposits"],
  ["players", "holoMap.layPlayers"],
];

/** Someone on the map (another player, as last interpolated). */
export interface MapPlayer {
  info: PlayerInfo;
  x: number;
  z: number;
  yaw: number;
}

/** A ping (T, or a click on the map) still showing. */
export interface MapPing {
  who: PlayerInfo;
  x: number;
  z: number;
  /** 0..1 of its life left. */
  left: number;
}

/** Where the map reads the live game from. */
export interface MapFeeds extends RailFeeds {
  rovers?(): Iterable<import("../../../shared/vehicles/rover").RoverState>;
  players(): Iterable<MapPlayer>;
  pings(): Iterable<MapPing>;
  cables(): Iterable<CableState>;
  belts(): Iterable<BeltState>;
  pipes(): Iterable<PipeState>;
  machines(): Iterable<MachineState>;
  structures(): Iterable<StructureState>;
  /** Crashed capsules: every site, and those the player has found. */
  capsules?(): import("../../frontier/frontierMap").CapsuleFeed;
  /** Cargo drones, flying or on their pads. */
  drones(): Iterable<DroneMark>;
}

const DISCOVER_EVERY = 0.5;

/**
 * Everything the tactical map keeps between frames: its camera (following the
 * player until dragged away), the ground tiles, which deposits are known, the
 * layer switches, the drag in progress and the cursor's spot.
 */
export class MapSource {
  readonly pins = new MapPins();
  readonly tasks = new Tasks();
  readonly monitor = new Monitor();
  readonly view = new MapView(MAP_RECT);
  readonly tiles: MapTiles;
  readonly discovery: Discovery;
  readonly layers: Record<MapLayer, boolean> = { nets: true, machines: true, deposits: true, players: true };
  /** The side panel shows the legend and layers, or the colony summary (power and production). */
  panel: "layers" | "colony" | "atlas" = "layers";
  /** The view stays on the player until the map is dragged; CENTRAR (or Space / C) brings it back. */
  targetId?: number;
  follow = true;
  drag: { moved: number } | null = null;
  /** Canvas pixel of the cursor while over the map (null elsewhere). */
  cursor: Point | null = null;
  private discoverIn = 0;

  constructor(
    readonly world: WorldGen,
    readonly feeds: MapFeeds,
    store: DiscoveryStore | null,
  ) {
    this.tiles = new MapTiles(world);
    this.discovery = new Discovery(store);
  }

  /** Every frame, open or not: reveal deposits near the player, keep the view on them while following. */
  update(dt: number, x: number, z: number) {
    this.monitor.update(dt, this.feeds, x, z);
    this.discoverIn -= dt;
    if (this.discoverIn <= 0) {
      this.discoverIn = DISCOVER_EVERY;
      this.discovery.near(this.world, x, z);
    }
    if (this.follow) this.view.centerOn(x, z);
  }

  /** Is anything built yet (VER COLONIA needs a machine or a structure)? */
  hasColony(): boolean {
    return !firstOf(this.feeds.machines()).done || !firstOf(this.feeds.structures()).done;
  }

  /**
   * VER COLONIA: stop following and frame every machine and structure in the room, and the players online (`self`
   * among them), with a margin. False (nothing changes) while nothing is built.
   */
  frameColony(self: { x: number; z: number }): boolean {
    if (!this.hasColony()) return false;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const add = (x: number, z: number) => {
      box[0] = Math.min(box[0]!, x);
      box[1] = Math.min(box[1]!, z);
      box[2] = Math.max(box[2]!, x);
      box[3] = Math.max(box[3]!, z);
    };
    for (const m of this.feeds.machines()) add(m.x, m.z);
    for (const s of this.feeds.structures()) add(s.x, s.z);
    for (const p of [self, ...this.feeds.players()]) add(p.x, p.z);
    this.follow = false;
    this.view.frame(box[0]!, box[1]!, box[2]!, box[3]!);
    return true;
  }
}

const firstOf = <T>(list: Iterable<T>) => list[Symbol.iterator]().next();
