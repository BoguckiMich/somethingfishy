import type { BarGear } from './gear';
import type { PlayerState } from './inventory';

/** The lucky stone (slice 33): a 5-skip throw by Pajkel makes the next fights a little steadier. Pure. */
export const LUCKY_TUNING = {
  /** The throw that gives it. */
  skipsNeeded: 5,
  /** Fights it lasts (a new 5-skip refreshes to this, never above). */
  charges: 5,
  /** How much wider the Line gauge's gold band (around its centre) and the Classic sweet zone get while it is active (x1.10). */
  widen: 1.1,
};

/** Charges left (0..5) of the saved player; anything odd reads as none. */
export function luckyChargesOf(p: Pick<PlayerState, 'luckyStone'>): number {
  const n = p.luckyStone;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.min(LUCKY_TUNING.charges, Math.floor(n)) : 0;
}

/** Does a pebble of `skips` skips give the charm? */
export const givesLucky = (skips: number): boolean => skips >= LUCKY_TUNING.skipsNeeded;

/** A new 5-skip: the charges are back to full. Never mutates. */
export function gainLucky(p: PlayerState): PlayerState {
  return { ...p, luckyStone: LUCKY_TUNING.charges };
}

/** A fish was hooked: one charge is spent (win or lose); at zero the key is dropped. No charges = the same player back. */
export function spendLucky(p: PlayerState): PlayerState {
  const n = luckyChargesOf(p);
  if (n <= 0) return p;
  const { luckyStone: _drop, ...rest } = p;
  return n - 1 > 0 ? { ...rest, luckyStone: n - 1 } : rest;
}

/** The rod's bar gear with the charm on: the Classic sweet zone is 10% bigger (Line leaves the gear alone and widens its gold band instead). */
export const luckyBarGear = (gear: BarGear): BarGear => ({ ...gear, zoneSize: Math.min(1, gear.zoneSize * LUCKY_TUNING.widen) });
