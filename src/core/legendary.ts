import { FERRYMAN, IRONJAW, OTHER_ANGLER, PALE_ONE } from './data/legendary';
import type { WeatherId } from './data/weather';
import { LAKE_ID } from './data/rare';
import { FIRSTBORN } from './data/cave';
import { firstbornCanSpawn } from './cave';
import { speciesById, type Species } from './data/fish';
import type { Rng } from './random';
import type { TideState } from './tide';

/**
 * Rules for the legendary "Pale One" (pure). It is not in the weighted spawn pool: a landed cast
 * far enough out, inside the clock window, replaces the normal pick with a fixed chance.
 */

const MINUTES_PER_DAY = 24 * 60;

/** Is the clock inside the Pale One's window (02:00 to 04:00)? Any minute works; it wraps around the day. */
export function inPaleWindow(minute: number): boolean {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m >= PALE_ONE.fromHour * 60 && m < PALE_ONE.toHour * 60;
}

/** Can the Pale One bite for a bobber that landed at `distanceM` when the clock shows `minute`? */
export function paleCanSpawn(distanceM: number, minute: number): boolean {
  return distanceM >= PALE_ONE.minDistanceM && inPaleWindow(minute);
}

/** Is the clock inside the Ferryman's window (the dusk, 18:00 to 20:00)? */
export function inFerrymanWindow(minute: number): boolean {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m >= FERRYMAN.fromHour * 60 && m < FERRYMAN.toHour * 60;
}

/** Can the Ferryman bite for a bobber that landed in band `bandId` at `distanceM` when the clock shows `minute` (at the River bend)? */
export function ferrymanCanSpawn(placeId: string | undefined, bandId: string | undefined, distanceM: number, minute: number): boolean {
  return placeId === FERRYMAN.placeId && bandId === FERRYMAN.bandId && distanceM >= FERRYMAN.minDistanceM && inFerrymanWindow(minute);
}

/** Is the clock inside the Ironjaw's window (the noon, 11:00 to 13:00)? */
export function inIronjawWindow(minute: number): boolean {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m >= IRONJAW.fromHour * 60 && m < IRONJAW.toHour * 60;
}

/** Does the day's weather let the light reach the bottom (sunny or overcast)? */
export const noonLightReaches = (weather: WeatherId | undefined): boolean => weather !== undefined && (IRONJAW.weathers as readonly string[]).includes(weather);

/** Can the Ironjaw bite for a bobber that landed in band `bandId` at `distanceM` when the clock shows `minute` on a `weather` day (at the Old quarry)? */
export function ironjawCanSpawn(placeId: string | undefined, bandId: string | undefined, distanceM: number, minute: number, weather: WeatherId | undefined): boolean {
  return placeId === IRONJAW.placeId && bandId === IRONJAW.bandId && distanceM >= IRONJAW.minDistanceM && inIronjawWindow(minute) && noonLightReaches(weather);
}

/** Is the clock inside the Other Angler's window (midnight to 03:00)? */
export function inAnglerWindow(minute: number): boolean {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m >= OTHER_ANGLER.fromHour * 60 && m < OTHER_ANGLER.toHour * 60;
}

/** Can the Other Angler bite for a bobber that landed in band `bandId` at `distanceM` at `minute`, with the sea at `tide` (the Sea pier)? */
export function anglerCanSpawn(placeId: string | undefined, bandId: string | undefined, distanceM: number, minute: number, tide: TideState | undefined): boolean {
  return placeId === OTHER_ANGLER.placeId && bandId === OTHER_ANGLER.bandId && distanceM >= OTHER_ANGLER.minDistanceM && inAnglerWindow(minute) && tide === OTHER_ANGLER.tide;
}

/**
 * Rolls the replacement for a landed cast: the place's legendary (the Pale One at Quiet Lake, the Ferryman at the River bend, the Ironjaw at the Old quarry, the Other Angler at the Sea pier) with its chance
 * when the conditions hold, otherwise undefined. The rng is only drawn when the conditions hold, so every other cast rolls exactly as before.
 * A cast with no place is Quiet Lake's.
 */
export function rollLegendary(distanceM: number, minute: number, rng: Rng, placeId: string = LAKE_ID, bandId?: string, weather?: WeatherId, tide?: TideState, cave?: { baitId?: string; spent?: boolean }): Species | undefined {
  if (placeId === FIRSTBORN.placeId) return firstbornCanSpawn(bandId, distanceM, minute, cave?.baitId, cave?.spent === true) && rng() < FIRSTBORN.chance ? speciesById(FIRSTBORN.speciesId) : undefined;
  if (placeId === OTHER_ANGLER.placeId) return anglerCanSpawn(placeId, bandId, distanceM, minute, tide) && rng() < OTHER_ANGLER.chance ? speciesById(OTHER_ANGLER.speciesId) : undefined;
  if (placeId === LAKE_ID) return paleCanSpawn(distanceM, minute) && rng() < PALE_ONE.chance ? speciesById(PALE_ONE.speciesId) : undefined;
  if (placeId === IRONJAW.placeId) return ironjawCanSpawn(placeId, bandId, distanceM, minute, weather) && rng() < IRONJAW.chance ? speciesById(IRONJAW.speciesId) : undefined;
  return ferrymanCanSpawn(placeId, bandId, distanceM, minute) && rng() < FERRYMAN.chance ? speciesById(FERRYMAN.speciesId) : undefined;
}

/** Legendaries are trophies: after the show-off they slip away (no bag slot, no coins). */
export function slipsAway(speciesId: string): boolean {
  return speciesById(speciesId)?.rarity === 'legendary';
}
