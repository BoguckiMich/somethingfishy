/**
 * What the quarry gear does (slice 35f, OLD_QUARRY.md section 7). Pure. Both items are passive and always on, and act only at the Old quarry:
 * the lake and the river never read them (a test pins that their play is byte-identical).
 * The polarised glasses act through `core/shadows.ts` (`ShadowEnv.glasses`, `sightAt`'s radius); the deep sinker acts on the bite countdown here.
 */
export interface QuarryGearOwned {
  glasses: boolean;
  sinker: boolean;
}

export const QUARRY_GEAR = {
  /** The only place either item works. */
  placeId: 'old-quarry',
  /** Polarised glasses: shadows also show at dawn and dusk, 05:00-07:00 and 19:00-21:00, in addition to the day window. */
  glassesExtraWindows: [
    [5 * 60, 7 * 60],
    [19 * 60, 21 * 60],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Polarised glasses: "show it the bait" radius in px (22 without; the spook radius stays 6). */
  glassesLureRadiusPx: 30,
  /** Deep sinker: the band it works in, and how much faster the bite countdown runs there. */
  sinkerBandId: 'pit',
  sinkerBiteMul: 1.3,
} as const;

export const NO_QUARRY_GEAR: QuarryGearOwned = { glasses: false, sinker: false };

/** The bite countdown's speed from the deep sinker: x1.3 in the pit at the quarry, 1 everywhere else. */
export function sinkerBiteMul(gear: QuarryGearOwned | undefined, placeId: string, bandId: string): number {
  return gear?.sinker && placeId === QUARRY_GEAR.placeId && bandId === QUARRY_GEAR.sinkerBandId ? QUARRY_GEAR.sinkerBiteMul : 1;
}

/** Are the glasses on at this place? (Only the quarry.) */
export const glassesOn = (gear: QuarryGearOwned | undefined, placeId: string): boolean => gear?.glasses === true && placeId === QUARRY_GEAR.placeId;
