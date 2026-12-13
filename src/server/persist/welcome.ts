import type { ServerMsg } from "../../shared/net/protocol";
import type { ServerPlayer } from "../state/players";
import type { RoomParts } from "./roomParts";
import { roomView } from "./roomSave";

type Welcome = Extract<ServerMsg, { t: "welcome" }>;
export function welcome(
  p: ServerPlayer,
  parts: RoomParts,
  players: Iterable<ServerPlayer>,
  room: string,
  seed: number,
  time: number,
  spawn: Welcome["spawn"],
  chat: Welcome["chat"],
): Welcome {
  return {
    t: "welcome",
    room,
    seed,
    time,
    id: p.info.id,
    players: [...players].filter((o) => o.joined && o !== p).map((o) => o.info),
    inventory: p.inventory,
    gear: { ...p.gear },
    ...(spawn ? { spawn } : {}),
    access: parts.gate.view(),
    ...roomView(parts),
    chat,
  };
}
