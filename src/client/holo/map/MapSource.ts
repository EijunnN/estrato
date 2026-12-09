import type { StructureState } from "../../../shared/data/structures";
import type { BeltState, CableState, MachineState, PipeState, PlayerInfo } from "../../../shared/net/protocol";
import type { WorldGen } from "../../../shared/world/worldgen";
import type { DroneMark } from "../../drones/Drones";
import type { RailFeeds } from "../../trains/ui/mapTrains";
import { Discovery, type DiscoveryStore } from "./Discovery";
import { MapTiles } from "./MapTiles";
import { MapView, type Point } from "./mapView";

/** The map's area on the hologram canvas, and the side panel to its right. */
export const MAP_RECT = { x: 30, y: 96, w: 900, h: 568 };

export type MapLayer = "nets" | "machines" | "deposits" | "players";
export const LAYERS: Array<[MapLayer, string]> = [
  ["nets", "REDES"],
  ["machines", "MÁQUINAS"],
  ["deposits", "YACIMIENTOS"],
  ["players", "JUGADORES"],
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
  players(): Iterable<MapPlayer>;
  pings(): Iterable<MapPing>;
  cables(): Iterable<CableState>;
  belts(): Iterable<BeltState>;
  pipes(): Iterable<PipeState>;
  machines(): Iterable<MachineState>;
  structures(): Iterable<StructureState>;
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
  readonly view = new MapView(MAP_RECT);
  readonly tiles: MapTiles;
  readonly discovery: Discovery;
  readonly layers: Record<MapLayer, boolean> = { nets: true, machines: true, deposits: true, players: true };
  /** The side panel shows the legend and layers, or the colony summary (power and production). */
  panel: "layers" | "colony" = "layers";
  /** The view stays on the player until the map is dragged; CENTRAR (or Space / C) brings it back. */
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
    this.discoverIn -= dt;
    if (this.discoverIn <= 0) {
      this.discoverIn = DISCOVER_EVERY;
      this.discovery.near(this.world, x, z);
    }
    if (this.follow) this.view.centerOn(x, z);
  }
}
