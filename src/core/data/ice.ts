import type { TimeOfDay } from '../clock';

/**
 * Ice fishing at the Frozen pond (slice 60). Tunables only; the rules are core/iceFishing.ts (jigging and the bite) and core/pond.ts
 * (season and the drill).
 */

export const POND_ID = 'frozen-pond';

export const ICE_DRILL_COST = 600;

export type DepthBandId = 'under' | 'middle' | 'bottom';

/** The three depth bands of the line, from the ice down. `to` is the band's lower edge in 0..1. */
export const DEPTH_BANDS: readonly { id: DepthBandId; to: number }[] = [
  { id: 'under', to: 0.34 },
  { id: 'middle', to: 0.67 },
  { id: 'bottom', to: 1 },
];

export const depthBandOf = (depth: number): DepthBandId => DEPTH_BANDS.find((b) => depth < b.to)?.id ?? 'bottom';

/** The three holes: where each is drilled (screen x) and how far out it is in metres (the fight starts from there). */
export const ICE_HOLES: readonly { x: number; distanceM: number }[] = [
  { x: 84, distanceM: 12 },
  { x: 190, distanceM: 18 },
  { x: 298, distanceM: 14 },
];

export const ICE_TUNING = {
  /** Depth per second while the line is let down (all the way down in about 2.2 s). */
  lowerPerS: 0.45,
  /** A press shorter than this is a jig tap; a longer one lets the line down. */
  tapMs: 220,
  /** Taps closer together than this frighten the fish. */
  franticMs: 380,
  /** Taps no further apart than this are a gentle rhythm. */
  gentleMs: 1900,
  /** Interest gained by a tap in rhythm, by a lone tap, and lost by a frantic one; and what fades per second. */
  gentleGain: 0.2,
  loneGain: 0.1,
  franticLoss: 0.28,
  interestFadePerS: 0.05,
  /** How long frightened fish keep away (ms), and the bite rate meanwhile. */
  spookMs: 2500,
  spookMul: 0.25,
  /** The bite comes when this much waiting (ms at rate 1) has passed, rolled in this range. */
  biteMs: [9000, 17_000] as [number, number],
  /** Full interest multiplies the bite rate by 1 + this. */
  interestBoost: 1.6,
  /** A nibble shows at this share of the wait. */
  nibbleAt: 0.6,
};

/** Which fish come to which depth, by time of day (weights). Each band has something at every hour. */
export const ICE_FISH: Record<DepthBandId, readonly { id: string; w: Partial<Record<TimeOfDay, number>> }[]> = {
  under: [
    { id: 'perch', w: { dawn: 60, day: 70, dusk: 40, night: 15 } },
    { id: 'vendace', w: { dawn: 35, day: 8, dusk: 35, night: 12 } },
    { id: 'ruffe', w: { dawn: 8, day: 8, dusk: 8, night: 8 } },
  ],
  middle: [
    { id: 'vendace', w: { dawn: 55, day: 40, dusk: 55, night: 30 } },
    { id: 'perch', w: { dawn: 25, day: 35, dusk: 15, night: 5 } },
    { id: 'whitefish', w: { dawn: 20, day: 30, dusk: 20, night: 10 } },
    { id: 'burbot', w: { dusk: 8, night: 15 } },
  ],
  bottom: [
    { id: 'ruffe', w: { dawn: 45, day: 55, dusk: 35, night: 30 } },
    { id: 'whitefish', w: { dawn: 30, day: 35, dusk: 20, night: 12 } },
    { id: 'burbot', w: { dawn: 10, day: 4, dusk: 35, night: 55 } },
  ],
};

/**
 * The legendary Frostjaw: a big pale pike that hunts under the ice in the dark, half way down, and only takes a bait that moves like
 * a small fish (kept interested with gentle jigging).
 */
export const FROSTJAW = {
  speciesId: 'frostjaw',
  placeId: POND_ID,
  times: ['dusk', 'night'] as readonly TimeOfDay[],
  band: 'middle' as DepthBandId,
  /** The least interest (0..1) the bait must have when it is taken. */
  minInterest: 0.4,
  /** Chance per bite with everything right. */
  chance: 0.25,
  showOffMs: 10_000,
};
