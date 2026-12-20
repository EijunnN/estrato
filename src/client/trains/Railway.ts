import * as THREE from "three";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { RailState } from "../../shared/trains/rails";
import type { TrainState } from "../../shared/trains/trainState";
import type { Audio } from "../audio/Audio";
import { FreightView } from "../freight/FreightView";
import type { Machines } from "../machines/Machines";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { WorldScene } from "../world/WorldScene";
import { Boarding } from "./cars/Boarding";
import { Trains } from "./cars/Trains";
import { RailMode } from "./track/RailMode";
import { RailTrack } from "./track/RailTrack";
import type { RailFeeds } from "./ui/mapTrains";

export interface RailwayDeps {
  camera: THREE.Camera;
  scene: WorldScene;
  player: PlayerController;
  net: NetClient;
  audio: Audio;
  inventory: () => MachineState["items"];
  machines: Machines;
  felled: (tree: number) => boolean;
}

/**
 * The railway on this client: the track (rails and pillar legs), the trains running on it, laying track by hand
 * (RailMode) and riding a train (Boarding). The server's rail and train messages land here.
 */
export class Railway {
  readonly group = new THREE.Group();
  readonly track: RailTrack;
  readonly trains: Trains;
  readonly mode: RailMode;
  private freight: FreightView;
  readonly ride: Boarding;

  constructor(d: RailwayDeps) {
    const { scene, machines } = d;
    const machine = (id: number) => machines.placed.get(id)?.state;
    const ofType = (type: MachineState["type"]) => () =>
      [...machines.placed.values()].map((p) => p.state).filter((m) => m.type === type);
    this.freight = new FreightView(machines, scene);
    this.group.add(this.freight.group);
    this.track = new RailTrack(scene.world, scene.ground, machine, ofType("rail_pillar"));
    this.trains = new Trains(machine, this.track, scene.world, d.audio, () => scene.day.night);
    const view = [d.camera, scene.world, scene.ground, machines, this.track, d.player] as const;
    this.mode = new RailMode(...view, d.net, d.audio, d.inventory, d.felled);
    this.ride = new Boarding(this.trains, (x, z) => scene.world.height(x, z), ofType("train_station"));
    this.group.add(this.track.group, this.trains.group, this.mode.group);
  }

  /** The welcome's track and trains. */
  load(rails: RailState[], trains: TrainState[]) {
    this.track.set(rails);
    this.trains.set(trains);
  }

  /** Follow the server: rails laid and taken up, the answer to laying one, trains running, trains taken back. */
  bind(net: NetClient, audio: Audio, toast: (text: string, color: string) => void) {
    net.on("rails", ({ list }) => this.track.set(list));
    net.on("unrail", ({ ids }) => this.track.remove(ids));
    net.on("railed", ({ ok, reason, end }) => {
      if (ok) audio.gear("link");
      else audio.ui("error");
      if (ok && reason) toast(reason, "#65eac9");
      else if (ok) this.mode.laid(end);
      else toast(reason ?? t("fieldUi.trNoLay"), "#ff6a50");
    });
    net.on("trains", ({ list }) => this.trains.set(list));
    net.on("untrain", ({ ids }) => this.trains.remove(ids));
  }

  update(dt: number, eye: THREE.Vector3) {
    this.freight.update(dt);
    this.track.update(dt);
    this.trains.update(eye);
  }

  /** What the tactical map draws of it. */
  feeds(): RailFeeds {
    return { rails: () => this.track.lines(), trains: () => this.trains.marks() };
  }
}
