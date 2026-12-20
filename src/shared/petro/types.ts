/** The machines of the petrochemical industry and of fluid engineering (G11), by what they do. */
export const WELLS = ["oil_pump", "oil_derrick", "oil_platform"] as const;
export const PLANTS = [
  ...(["distiller", "cracker", "fuel_refinery", "polymer_plant", "chem_plant"] as const),
  ...(["electrolyzer", "treatment", "packager", "unpackager"] as const),
] as const;
export const BURNERS = ["fuel_gen", "gas_turbine", "combined"] as const;
export const BIG_TANKS = ["tank2", "tank3", "tank4"] as const;
export const FITTINGS = [
  ...(["booster", "booster2", "check_valve", "flow_valve"] as const),
  ...(["fluid_splitter", "pipe_cross", "flow_meter", "pipe_rack"] as const),
] as const;
export const DEPOTS = ["fluid_dock", "fuel_station"] as const;

export type Well = (typeof WELLS)[number];
export type Plant = (typeof PLANTS)[number];
export type Burner = (typeof BURNERS)[number];
export type BigTank = (typeof BIG_TANKS)[number];
export type Fitting = (typeof FITTINGS)[number];
export type Depot = (typeof DEPOTS)[number];
export type PetroType = Well | Plant | Burner | BigTank | Fitting | Depot;

export const PETRO_TYPES: readonly PetroType[] = [
  ...WELLS,
  ...PLANTS,
  ...BURNERS,
  ...BIG_TANKS,
  ...FITTINGS,
  ...DEPOTS,
];
const has = <T extends string>(list: readonly T[]) => {
  const set: ReadonlySet<string> = new Set(list);
  return (type: string): type is T => set.has(type);
};
export const isWell = has(WELLS);
export const isPlant = has(PLANTS);
export const isBurner = has(BURNERS);
export const isBigTank = has(BIG_TANKS);
export const isFitting = has(FITTINGS);
export const isPetro = has(PETRO_TYPES);
/** A table with one entry per G11 machine. */
export const byPetro = <V>(f: (type: PetroType) => V): Record<PetroType, V> => {
  const out: Partial<Record<PetroType, V>> = {};
  for (const type of PETRO_TYPES) out[type] = f(type);
  return out as Record<PetroType, V>;
};
