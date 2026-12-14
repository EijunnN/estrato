import type { Messages } from "../../../t";
import type { room as es } from "../../es/server/room";

export const room: Messages<typeof es> = {
  full: "The room is full.",
  deploySoon: "New version of Estrato in about {secs} s. Your progress saves itself and you will rejoin automatically.",
  deployNow: "Deploying a new version of Estrato. Your progress is saved; you will be back in a few seconds.",
  badPass: "Wrong password for this private room.",
  nameTaken: "That name already belongs to another operator in this room.",
  replaced: "Session opened somewhere else",
  connectFailed: "Could not connect to the server.",
  closed: "Connection closed.",
  lost: "Connection lost",
  chatFlood: "Too many messages in a row: wait a few seconds.",
  chatHelp: "Commands: /pos (share your position) · /help",
  chatUnknown: "Unknown command: {cmd} · type /help",
  joined: "{name} joined the room",
  left: "{name} left the room",
  techUnlocked: "Technology unlocked: {tech}",
  techUnlockedBy: "Technology unlocked: {tech} (delivered by {by})",
  phaseLaunched: "Phase {phase} launched to orbit by {by}",
  nearNexus: "Get closer to a Research Nexus",
  cargoNoItem: "The cargo doesn't need {item}, or you aren't carrying any",
  cargoNoAny: "The cargo doesn't need any material you are carrying",
  campaignDone: "The campaign is already complete",
  objectivesMissing: "The phase still has operational objectives open",
  cargoIncomplete: "The phase cargo is not complete",
};
