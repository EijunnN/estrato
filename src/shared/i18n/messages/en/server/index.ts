import { deepOps } from "./deepOps";
import { files } from "./files";
import { fleet } from "./fleet";
import { orbitOps } from "./orbitOps";
import { plant } from "./plant";
import { room } from "./room";
import { works } from "./works";

/** What the server says to players, by domain (see server/presence/Outbox.ts for who reads it in which language). */
export const SERVER = { deepOps, files, fleet, orbitOps, plant, room, works };
