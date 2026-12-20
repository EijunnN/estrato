/** The electric train: speed, cargo and how it moves along a trip (the same on client and server). */
export const TRAIN = {
  /** Top speed (m/s) and how fast it speeds up and brakes (m/s²). */
  SPEED: 26,
  ACCEL: 3,
  /** Units the wagon carries (all items together). */
  CAPACITY: 300,
  /** Between the locomotive's and the wagon's centers (m); each car's bogies are BOGIE m from its center. */
  SPACING: 7.5,
  BOGIE: { loco: 2.25, wagon: 2.2 },
  /** Seconds a train waits after the last item moved before it leaves. */
  DWELL: 3,
  /** Units moved per second between a station and its train. */
  TRANSFER: 40,
  /** Lines a station can serve. */
  LINES: 4,
};

/** A tank wagon: litres of one fluid, litres per second a liquid station moves, how near its train station it works. */
export const TANKER = { CAPACITY: 3000, RATE: 40, RANGE: 18 };

/** Top speed reached on a trip of `length` m that starts and ends at rest. */
const peak = (length: number) => Math.min(TRAIN.SPEED, Math.sqrt(Math.max(0, length) * TRAIN.ACCEL));

/** How long a trip of `length` m takes (s): speed up, cruise, brake to a stop at the station. */
export function legDuration(length: number): number {
  const v = peak(length);
  if (v <= 0) return 0;
  return (2 * v) / TRAIN.ACCEL + (length - (v * v) / TRAIN.ACCEL) / v;
}

/** Meters covered `t` seconds into a trip of `length` m. */
export function legDistance(length: number, t: number): number {
  const v = peak(length);
  if (v <= 0) return 0;
  const a = TRAIN.ACCEL;
  const ta = v / a;
  const total = legDuration(length);
  if (t <= 0) return 0;
  if (t >= total) return length;
  if (t < ta) return 0.5 * a * t * t;
  if (t > total - ta) return length - 0.5 * a * (total - t) ** 2;
  return (v * v) / (2 * a) + v * (t - ta);
}

/** Speed (m/s) `t` seconds into a trip of `length` m. */
export function legSpeed(length: number, t: number): number {
  const v = peak(length);
  const total = legDuration(length);
  if (t <= 0 || t >= total) return 0;
  return Math.min(v, TRAIN.ACCEL * t, TRAIN.ACCEL * (total - t));
}
