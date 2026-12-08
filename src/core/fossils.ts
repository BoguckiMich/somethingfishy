import { FOSSILS, FOSSIL_TUNING, fossilById, type FossilDef } from './data/fossils';
import type { PlayerState } from './inventory';
import { randInt, type Rng } from './random';

/** The fossil collection (slice 35d), pure: which fossils she has, which one the next find is, and what a find after the last one gives. */

/** The fossils she has, in the order found (unknown ids and duplicates dropped; non-arrays give none). */
export function normalizeFossils(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const id of v) if (typeof id === 'string' && fossilById(id) && !out.includes(id)) out.push(id);
  return out;
}

export const fossilsOf = (p: PlayerState): string[] => normalizeFossils(p.fossils);
export const fossilCount = (p: PlayerState): number => fossilsOf(p).length;
export const FOSSIL_TOTAL = FOSSILS.length;

/** The next fossil she has not found (data order: the eye fish first), or null when the collection is full. */
export function nextFossil(p: PlayerState): FossilDef | null {
  const have = fossilsOf(p);
  return FOSSILS.find((f) => !have.includes(f.id)) ?? null;
}

export interface FossilFind {
  player: PlayerState;
  /** The fossil found, or null when the collection was already full. */
  fossil: FossilDef | null;
  /** Coins given instead (only when the collection was already full). */
  coins: number;
}

/** The fossil O3 (the story glint) hands over: the third-eye fish. */
export const STORY_FOSSIL_ID = 'eyeFish';

/**
 * A fossil glint was tapped: the next missing fossil is added; with all six found, a few coins instead. Never mutates; the rng is drawn only for the coins.
 * `preferId` (O3 passes the third-eye fish) is awarded instead when she does not own it yet; if she does, the next missing one is added as usual.
 */
export function findFossil(p: PlayerState, rng: Rng, preferId?: string): FossilFind {
  const preferred = preferId !== undefined && !fossilsOf(p).includes(preferId) ? fossilById(preferId) : undefined;
  const fossil = preferred ?? nextFossil(p);
  if (fossil) return { player: { ...p, fossils: [...fossilsOf(p), fossil.id] }, fossil, coins: 0 };
  const coins = randInt(rng, FOSSIL_TUNING.extraCoins.min, FOSSIL_TUNING.extraCoins.max);
  return { player: { ...p, coins: p.coins + coins }, fossil: null, coins };
}

/** The Log's Fossils tab shows once she has been to the quarry or found a fossil. */
export const fossilTabVisible = (p: PlayerState, visitedQuarry: boolean): boolean => visitedQuarry || fossilCount(p) > 0;

/** A quarry catch brings a fossil up on the hook (2026-12-08): only while one is still missing; draws the rng once. */
export function catchFindsFossil(p: PlayerState, rng: Rng): boolean {
  if (nextFossil(p) === null) return false;
  return rng() < FOSSIL_TUNING.catchChance;
}
