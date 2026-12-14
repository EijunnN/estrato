import { ITEMS } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import { distance, FLIGHT, flightPosition, type Pilot, type rocks, type View } from "../../shared/orbit/model";
export function chart(v: View, p: Pilot, belt: ReturnType<typeof rocks>, i: number) {
  const r = belt[i]!;
  let svg =
    '<svg viewBox="-220 -160 440 320" width="100%" height="260"><circle r="110" stroke="#24516a" fill="none"/><circle cx="-190" cy="102" r="48" fill="#23567e"/><path d="M-190 102L0 0" stroke="#ffb158" stroke-dasharray="4"/>';
  function dot(x: number, z: number, c: string, label: string) {
    svg +=
      '<g transform="translate(' +
      x +
      " " +
      z +
      ')"><circle r="4" fill="' +
      c +
      '"/><text x="7" y="-5" font-size="11" fill="' +
      c +
      '">' +
      label +
      "</text></g>";
  }
  for (const a of belt) dot(a.x, a.z, a.id === i ? "#ffd267" : "#7493ba", `A${a.id + 1}`);
  for (const b of v.state.pieces)
    if (b.kind === "extractor") dot(b.x, b.z, "#ffc659", t("orbitUi.chartDrone", { n: b.target + 1 }));
  const f = v.state.freight;
  if (f) {
    const k = f.down ? 1 - f.left / 24 : f.left / 24;
    dot(-190 * k, 102 * k, "#ff9955", t("orbitUi.chartFreight"));
  }
  const pin = v.state.pin;
  if (pin) dot(pin.x, pin.z, "#ff6075", t("orbitUi.chartBeacon"));
  dot(0, -12, "white", t("orbitUi.chartStation"));
  if (v.state.ship) {
    const u = 1 - flightPosition(v.state) / FLIGHT;
    dot(-190 * u, 102 * u + 12, "#ffc659", "AURORA");
  }
  for (const q of v.crew) if (q.zone !== "seat") dot(q.x, q.z, "cyan", `#${q.id}`);
  return `${svg}</svg>A${i + 1}　${ITEMS[r.ore].name} · ${Math.round(distance(p, r))} m`;
}
