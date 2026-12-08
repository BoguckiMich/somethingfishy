import { randRange, type Rng } from './random';

export type CallKind = 'birds' | 'frogs' | 'drops' | 'crackle' | 'drip' | 'gull' | 'bell' | 'horn';

/** [min, max) gap between two calls of the layer, in ms. Birds and frogs are more than a second apart. */
export const CALL_DELAY_MS: Record<CallKind, readonly [number, number]> = {
  birds: [2500, 9000],
  frogs: [1800, 7000],
  /** Rain droplets and fire crackles are quick, small events (slice 27), not calls: they may come close together. */
  drops: [90, 420],
  crackle: [160, 1400],
  /** The quarry's drip with its echo (slice 35a): rare, so each one is noticed. */
  drip: [3500, 11000],
  /** The sea (slice 51a): gulls drift by every few seconds, a buoy bell tolls now and then, the foghorn sounds about every 40 s (only audible in fog). */
  gull: [3000, 9500],
  bell: [9000, 22000],
  horn: [36000, 44000],
};

/** How long until the next bird or frog call: random, so the ambience never loops audibly. */
export function nextCallDelayMs(kind: CallKind, rng: Rng): number {
  const [lo, hi] = CALL_DELAY_MS[kind];
  return randRange(rng, lo, hi);
}
