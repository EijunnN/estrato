import type { StructureState, StructureType } from "../data/structures";

/** Building pieces: place one where the player aims (the server snaps it like the client), or take one down. */
export type StructureClientMsg =
  | { t: "structure"; type: StructureType; x: number; y: number; z: number; rot: number }
  | { t: "unstructure"; id: number };

export type StructureServerMsg =
  | { t: "structures"; list: StructureState[] }
  | { t: "unstructure"; id: number }
  | { t: "structured"; ok: boolean; reason?: string };
