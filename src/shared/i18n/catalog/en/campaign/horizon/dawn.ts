/** The three commissioning stations, by zone, and the beats of the sequence, by the second each starts at. */
export const EN_ROLES: Record<string, { name: string; where: string }> = {
  deep: { name: "Calibration", where: "the deep base" },
  station: { name: "Power", where: "the station" },
  ground: { name: "Dissipation", where: "the surface" },
};
export const EN_BEATS: Record<string, { name: string }> = {
  0: { name: "Silence" },
  9: { name: "Anchors, Rings and Lenses" },
  20: { name: "Flux Capture" },
  32: { name: "Transmission to the Station" },
  40: { name: "Planetary Reception" },
  47: { name: "First Dawn" },
};
