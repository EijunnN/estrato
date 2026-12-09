/**
 * The room's solar clock, shared by client and server. `dayTime` runs over [0, 1): 0 sunrise, 0.25 noon, 0.5
 * sunset, 0.75 midnight. A whole cycle takes 12 minutes but not evenly: the sun is up for ~7.75 min, dusk and dawn
 * take ~50 s each and the dark night ~2.5 min (long enough to need batteries, short enough not to drag). Pure.
 */

/** Where a room starts (new rooms, and saves from before the clock): mid-morning. */
export const DAY_START = 0.22;
/** Real seconds of a whole cycle. */
export const DAY_SECONDS = 720;
/** The server resends the clock this often (s); clients run it on their own in between. */
export const DAY_SYNC = 30;

/** The cycle in stretches of `dayTime` and the real seconds each one lasts (they add up to DAY_SECONDS). */
const STRETCHES: ReadonlyArray<readonly [from: number, to: number, seconds: number]> = [
  [0, 0.5, 465], // sun above the horizon
  [0.5, 0.58, 50], // dusk
  [0.58, 0.92, 150], // night
  [0.92, 1, 55], // dawn
];

/** `t` brought into [0, 1) (anything not finite: the start). */
export const wrapDay = (t: number) => (!Number.isFinite(t) ? DAY_START : t >= 0 && t < 1 ? t : (((t % 1) + 1) % 1) % 1);

/** The clock `dt` real seconds later. */
export function advanceDay(t: number, dt: number): number {
  let time = wrapDay(t);
  let left = Math.max(0, dt) % DAY_SECONDS;
  for (let guard = 0; left > 1e-9 && guard < 8; guard++) {
    const s = STRETCHES.find(([from, to]) => time >= from && time < to) ?? STRETCHES[0]!;
    const rate = (s[1] - s[0]) / s[2];
    const step = Math.min(left, (s[1] - time) / rate);
    time += step * rate;
    left -= step;
    if (time >= s[1] - 1e-12) time = s[1] % 1;
  }
  return wrapDay(time);
}

/** Height of the sun over the horizon, -1..1 (1 at noon, -1 at midnight). */
export const sunHeight = (t: number) => Math.sin(wrapDay(t) * Math.PI * 2);

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** How much sunlight reaches a solar panel, 0..1: full most of the day, a soft ramp at dawn and dusk, 0 at night. */
export const sunFactor = (t: number) => smooth(0, 0.6, sunHeight(t));

/** 0 by day, 1 in the dark night, smooth through dusk and dawn (how night-like the sky and light look). */
export const nightFactor = (t: number) => smooth(0.02, -0.5, sunHeight(t));

/**
 * Unit vector toward the sun (Y up): it rises in the south-west (az -57°, from +X toward +Z), peaks 60° high at
 * az 33° and sets in the north-east (az 123°, under the gas giant), then runs below the horizon.
 */
export function sunDirection(t: number, out = { x: 0, y: 0, z: 0 }) {
  const a = wrapDay(t) * Math.PI * 2;
  const rise = (-57 * Math.PI) / 180;
  const noonAz = (33 * Math.PI) / 180;
  const el = (60 * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  out.x = c * Math.cos(rise) + s * Math.cos(el) * Math.cos(noonAz);
  out.y = s * Math.sin(el);
  out.z = c * Math.sin(rise) + s * Math.cos(el) * Math.sin(noonAz);
  const len = Math.hypot(out.x, out.y, out.z) || 1;
  out.x /= len;
  out.y /= len;
  out.z /= len;
  return out;
}

/** The clock as a 24 h time: sunrise 06:00, noon 12:00, sunset 18:00. */
export function dayClock(t: number): string {
  const minutes = Math.floor(wrapDay(t + 0.25) * 24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
