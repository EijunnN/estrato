/** Shared simulation constants (client + server). Units: meters, seconds. */

export const NET = {
  /** Client -> server state upload rate. */
  CLIENT_SEND_HZ: 20,
  /** Server -> clients snapshot broadcast rate. */
  SNAPSHOT_HZ: 20,
  /** Remote entities are rendered this far in the past for smooth interpolation. */
  INTERP_DELAY_MS: 110,
  MAX_PLAYERS_PER_ROOM: 8,
  MAX_NAME_LEN: 20,
} as const;

export const PLAYER = {
  HEIGHT: 1.8,
  CROUCH_HEIGHT: 1.2,
  EYE_OFFSET: 0.12, // eye distance below top of capsule
  RADIUS: 0.35,
  WALK_SPEED: 5.2,
  SPRINT_SPEED: 8.6,
  CROUCH_SPEED: 2.6,
  GROUND_ACCEL: 60,
  AIR_ACCEL: 12,
  GROUND_FRICTION: 9,
  JUMP_VELOCITY: 6.4,
  GRAVITY: 19,
  COYOTE_TIME: 0.12,
  JUMP_BUFFER: 0.14,
  MAX_SLOPE_STEP: 0.6,
} as const;

export const MINING = {
  /** Max distance (eye -> node surface) for a valid hit. Server adds slack. */
  REACH: 3.4,
  /** Seconds between strikes while the button is held. */
  SWING_INTERVAL: 0.62,
  /** Normalized time (0..1) within a swing where the tool hits. */
  STRIKE_AT: 0.42,
  /** Ore units granted per strike. */
  YIELD_PER_HIT: 1,
} as const;

/** Felling trees with the pick (trees never grow back). */
export const CHOP = {
  /** Strikes to fell a tree at scale 1 (bigger trees take more). */
  HITS: 5,
  REACH: 3.6,
  /** Logs per tree at scale 1, per species (bushes can't be felled). */
  LOGS: [4, 3, 0] as const,
  /** Branches from the crown of a felled tree at scale 1, per species. */
  BRANCHES: [7, 5, 0] as const,
};

export const PICKUP = {
  REACH: 3.2,
  /** Seconds until a collected branch pile grows back. */
  BRANCH_RESPAWN: 180,
  BRANCH_YIELD: 3,
} as const;

export const WORLD = {
  SIZE: 1024, // playable square, centered on origin
  CHUNK_SIZE: 64,
  CHUNK_RES: 48, // quads per chunk side
  SEA_LEVEL: -2,
} as const;

/** Health and toxic air (the gas itself is in world/toxicity.ts). */
export const HEALTH = {
  MAX: 100,
  /** Toxic air without a respirator: HP/s, from the edge of the gas to its thickest. */
  DAMAGE_MIN: 16,
  DAMAGE_MAX: 22,
  /** Clean or filtered air: HP/s back up to MAX. */
  REGEN: 8,
  /** After a revive, stale positions from the client are not harmful for this long (s). */
  GRACE: 2,
} as const;

export const FIXED_DT = 1 / 60;

/** Solar panels and batteries (see server/machines/power.ts). */
export const POWER = {
  /** A panel's output in full sun (kW). */
  SOLAR_KW: 120,
  /** What a battery holds (MJ), and how fast it takes and gives energy (kW). */
  BATTERY_MJ: 60,
  CHARGE_KW: 180,
  DISCHARGE_KW: 300,
} as const;

/** The J-4 jetpack (client physics; the server only checks it is worn). */
export const JETPACK = {
  /** Upward push while thrusting (m/s², against gravity) and the fastest climb (m/s): a full charge climbs ~12 m,
   *  three floors of 4 m. */
  THRUST: 31,
  MAX_RISE: 2.8,
  /** Seconds of continuous thrust on a full charge, and seconds to refill it standing on the ground. */
  BURN_SECONDS: 4.5,
  REFILL_SECONDS: 2.5,
  /** Extra air control while thrusting (multiplies the normal air acceleration). */
  AIR_CONTROL: 3,
} as const;
