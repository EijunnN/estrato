/**
 * The singularity as the instruments read it: a deterministic signal of the room's seed and the project clock (s), the
 * same on the server and on every client. Nothing here is random, so a window or a storm can be predicted.
 */
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const phase = (seed: number, k: number) => ((Math.imul(seed ^ (k * 0x9e3779b1), 2654435761) >>> 0) % 6283) / 1000;

/** Seconds of one distortion cycle, and the level under which an approach window is open. */
export const CYCLE = 300;
export const WINDOW = 0.44;
/** Activity above this is a perturbation: probes wear, anchors drift and the corona runs hot. */
export const STORM = 0.84;

export interface Reading {
  /** Flares of the accretion disc, 0..1. */
  activity: number;
  /** How hard space bends on the way in, 0..1 (low: a window). */
  distortion: number;
  /** Energy the disc offers, as a share of the nominal flow (0.7..1). */
  flux: number;
  /** How quiet the working orbit is, 0..1. */
  stability: number;
}

export function reading(seed: number, t: number): Reading {
  const activity = clamp(0.5 + 0.3 * Math.sin(t / 61 + phase(seed, 1)) + 0.2 * Math.sin(t / 17 + phase(seed, 2)));
  const distortion = clamp(
    0.5 + 0.34 * Math.sin((TAU * t) / CYCLE + phase(seed, 3)) + 0.16 * Math.sin((TAU * t) / 83 + phase(seed, 4)),
  );
  return {
    activity,
    distortion,
    flux: 0.7 + 0.3 * activity,
    stability: clamp(1 - 0.7 * distortion - 0.3 * activity ** 3),
  };
}

/** Is the approach window open at `t`, how long until it opens (0: now) and how long it stays open (s, up to 600). */
export function windowAt(seed: number, t: number) {
  const open = (at: number) => reading(seed, at).distortion < WINDOW;
  let wait = 0;
  while (wait < 600 && !open(t + wait)) wait += 2;
  let left = 0;
  while (left < 600 && open(t + wait + left)) left += 2;
  return { open: wait === 0, wait, left };
}

/** Seconds until the next perturbation (0: in one now; 600: none in sight) and how long it lasts. */
export function stormAt(seed: number, t: number) {
  const on = (at: number) => reading(seed, at).activity > STORM;
  let wait = 0;
  while (wait < 600 && !on(t + wait)) wait += 1;
  let left = 0;
  while (left < 120 && on(t + wait + left)) left += 1;
  return { on: wait === 0, wait, left };
}

/** Where the lensed image of the disc sits now, as the observatory's two dials (0..1 each). */
export function lensTarget(seed: number, t: number) {
  return {
    az: 0.5 + 0.38 * Math.sin(t / 47 + phase(seed, 5)),
    el: 0.5 + 0.3 * Math.sin(t / 63 + phase(seed, 6)),
  };
}

/** Seconds a correlation puzzle stays the same, and which of the four delays matches in `epoch`. */
export const EPOCH = 60;
export const DELAYS = 4;
export const matchingDelay = (seed: number, epoch: number) =>
  (Math.imul(seed ^ Math.imul(epoch + 1, 0x85ebca6b), 0xc2b2ae35) >>> 13) % DELAYS;
/** The lens trace, and the probe network's for delay `k`: the two overlap only for the matching delay. */
const pitch = (epoch: number) => 2.2 + (epoch % 5) * 0.35;
export const reference = (seed: number, epoch: number, x: number) =>
  Math.sin(x * pitch(epoch) + phase(seed, 7 + epoch)) * 0.6 + Math.sin(x * pitch(epoch) * 2.3) * 0.2;
export function trace(seed: number, epoch: number, k: number, x: number) {
  const off = ((k - matchingDelay(seed, epoch) + DELAYS) % DELAYS) * 0.85;
  return reference(seed, epoch, x + off);
}
