import { ROCK_POOL_TUNING } from './data/moments';
import type { PlayerState } from './inventory';
import { randInt, type Rng } from './random';

/**
 * Rock-pool finds at the Sea pier (slice 51c), pure: a counter of the finds tapped on the wet sand at low tide. The sea checklist's Rock Pools bundle shows them
 * one slot at a time (like the quarry's fossils); a find stays counted, it is never spent. The moment's picture lives in scenes/MomentsView.ts.
 */
export const rockPoolsOf = (p: PlayerState): number => {
  const n = p.rockPools;
  return typeof n === 'number' && Number.isFinite(n) && n >= 1 ? Math.floor(n) : 0;
};

export interface PoolFind {
  player: PlayerState;
  /** The few coins the find gave. */
  coins: number;
}

/** A rock-pool find was tapped: counted, and a few coins. The rng is drawn once. */
export function findRockPool(p: PlayerState, rng: Rng): PoolFind {
  const coins = randInt(rng, ROCK_POOL_TUNING.coins.min, ROCK_POOL_TUNING.coins.max);
  return { player: { ...p, coins: p.coins + coins, rockPools: rockPoolsOf(p) + 1 }, coins };
}
