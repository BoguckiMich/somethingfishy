import type { Rng } from './random';
import { TIDE_CYCLE_MIN, type TideState } from './tide';

/**
 * What the sea gear does (slice 51e, SEA_PIER.md section 7). Pure. Both items are passive and owned forever, and act only at the Sea pier: the lake, the river and
 * the quarry never read them (a test pins that their play is byte-identical).
 *
 * The grip lead makes the open sea's bites come sooner (x1.3, like the quarry's deep sinker). The bait spade digs lugworms at low tide, once per low tide: a low
 * tide is told apart by the number of its tide cycle, so each new low tide opens a fresh dig (the number is saved). Lugworms are a bait (`data/baits.ts`) that is
 * only ever dug, never sold; on the hook at the sea they weight the sea species x1.4 (the bait's `speciesBoost`) and make the bite countdown run x1.4 too.
 */
export interface SeaGearOwned {
  lead: boolean;
  spade: boolean;
}

export const SEA_GEAR = {
  /** The only place either item (or the lugworm's quicker bites) works. */
  placeId: 'sea-pier',
  /** Grip lead: the band it works in, and how much faster the bite countdown runs there. */
  leadBandId: 'open',
  leadBiteMul: 1.3,
  /** Lugworm: its bait id, and how much faster the bite countdown runs with it on the hook at the sea. */
  lugwormId: 'lugworm',
  lugwormBiteMul: 1.4,
  /** A dig turns up this many lugworms (inclusive). */
  digMin: 3,
  digMax: 5,
} as const;

export const NO_SEA_GEAR: SeaGearOwned = { lead: false, spade: false };

/** The bite countdown's speed from the grip lead: x1.3 in the open sea, 1 everywhere else. */
export function leadBiteMul(gear: SeaGearOwned | undefined, placeId: string, bandId: string): number {
  return gear?.lead && placeId === SEA_GEAR.placeId && bandId === SEA_GEAR.leadBandId ? SEA_GEAR.leadBiteMul : 1;
}

/** The bite countdown's speed from the lugworm on the hook: x1.4 at the sea, 1 with any other bait or at any other place. */
export const lugwormBiteMul = (baitId: string | undefined, placeId: string): number => (baitId === SEA_GEAR.lugwormId && placeId === SEA_GEAR.placeId ? SEA_GEAR.lugwormBiteMul : 1);

/**
 * The number of the tide cycle a moment falls in. The tide's phase starts at 0.75 on day 1 at 00:00 (`tide.ts`), and the low state is the last quarter of a cycle, so
 * `floor(total / cycle + 0.75)` is one number for the whole of a low tide and the next number from the next rising tide on.
 */
export function lowTideCycle(day: number, minute: number): number {
  return Math.floor(((day - 1) * 1440 + minute) / TIDE_CYCLE_MIN + 0.75);
}

/** Can she dig now? Spade owned, low tide at the sea, and this low tide not yet dug (`lastDig` = the cycle number saved at her last dig). */
export function canDig(gear: SeaGearOwned | undefined, tide: TideState | undefined, lastDig: number | undefined, day: number, minute: number): boolean {
  return gear?.spade === true && tide === 'low' && lastDig !== lowTideCycle(day, minute);
}

/** How many lugworms a dig turns up, 3-5. */
export function digCount(rng: Rng): number {
  return SEA_GEAR.digMin + Math.floor(rng() * (SEA_GEAR.digMax - SEA_GEAR.digMin + 1));
}
