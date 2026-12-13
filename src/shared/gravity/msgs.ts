/** What a player sets on a gravity machine: a field generator's mode and reach, a coupler's channel and direction. */
export type GravityClientMsg = {
  t: "gravity_set";
  id: number;
  field?: number;
  reach?: number;
  channel?: number;
  mode?: "send" | "receive";
};
