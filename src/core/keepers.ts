import { fittingSlots } from './checklist/checklist';
import { isUnique, speciesById } from './data/fish';
import { bagTier, isGoldOrBetter } from './data/stars';
import { bagValue, sellSome, type BagFish, type Outcome, type PlayerState } from './inventory';

/** Why a bagged fish is a keeper (slice 37): "Sell all" leaves these in the bag. */
export type KeeperReason = 'checklist' | 'gold' | 'medal' | 'trophy';

/**
 * Is this fish worth keeping rather than selling in bulk? A trophy or the legendary, a gold-star fish, a
 * medal (perfect) fish, or a fish that fits an open slot of this place's checklist (`place` = the checklist id;
 * undefined = Quiet Lake's, as in `fittingSlots`).
 */
export function keeperReason(state: PlayerState, fish: BagFish, place?: string | null): KeeperReason | undefined {
  if (isUnique(speciesById(fish.speciesId))) return 'trophy';
  const tier = bagTier(fish);
  if (tier === 'medal') return 'medal';
  if (isGoldOrBetter(tier)) return 'gold';
  if (place !== null && fittingSlots(state, fish, place).length > 0) return 'checklist';
  return undefined;
}

export const isKeeper = (state: PlayerState, fish: BagFish, place?: string | null): boolean => keeperReason(state, fish, place) !== undefined;

/** The fish "Sell all" would sell (everything but the keepers), as bag indexes. */
export function ordinaryIndexes(state: PlayerState, place?: string | null): number[] {
  const out: number[] = [];
  state.bag.forEach((f, i) => {
    if (!isKeeper(state, f, place)) out.push(i);
  });
  return out;
}

/** Coins "Sell all" would pay now. */
export const ordinaryValue = (state: PlayerState, place?: string | null): number =>
  bagValue(ordinaryIndexes(state, place).map((i) => state.bag[i]));

/** "Sell all": sells only the ordinary fish and keeps the keepers. Fails with `onlyKeepers` when nothing ordinary is left. */
export function sellAllOrdinary(state: PlayerState, place?: string | null): Outcome {
  const idx = ordinaryIndexes(state, place);
  if (idx.length === 0) return { ok: false, state, error: state.bag.length === 0 ? 'emptyBag' : 'onlyKeepers' };
  return sellSome(state, idx);
}
