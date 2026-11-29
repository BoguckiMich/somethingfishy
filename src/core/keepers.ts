import { claimedFish, fittingSlots } from './checklist/checklist';
import { isUnique, speciesById } from './data/fish';
import { bagTier, isGoldOrBetter } from './data/stars';
import { bagValue, sellSome, type BagFish, type Outcome, type PlayerState } from './inventory';

/** Why a bagged fish is a keeper (slice 37): "Sell all" leaves these in the bag. */
export type KeeperReason = 'checklist' | 'gold' | 'medal' | 'trophy';

const claimedCache = new WeakMap<PlayerState, Map<string, Set<BagFish>>>();
/** The fish the open checklist slots would take, computed once per player state (the bag UI asks per row). */
function claimedOf(state: PlayerState, place?: string): Set<BagFish> {
  let byPlace = claimedCache.get(state);
  if (!byPlace) claimedCache.set(state, (byPlace = new Map()));
  const key = place ?? '';
  let set = byPlace.get(key);
  if (!set) byPlace.set(key, (set = claimedFish(state, place)));
  return set;
}

/**
 * Is this fish worth keeping rather than selling in bulk? A trophy or the legendary, a gold-star fish, a
 * medal (perfect) fish, or a fish an open slot of this place's checklist would take (one fish per slot, like the hand-in; `place` = the checklist id;
 * undefined = Quiet Lake's, as in `fittingSlots`).
 */
export function keeperReason(state: PlayerState, fish: BagFish, place?: string | null): KeeperReason | undefined {
  if (isUnique(speciesById(fish.speciesId))) return 'trophy';
  const tier = bagTier(fish);
  if (tier === 'medal') return 'medal';
  if (isGoldOrBetter(tier)) return 'gold';
  if (place !== null) {
    const inBag = state.bag.includes(fish);
    if (inBag ? claimedOf(state, place).has(fish) : fittingSlots(state, fish, place).length > 0) return 'checklist';
  }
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

/** The fish a full bag gives up for a new one: the cheapest ordinary fish; only when every fish is a keeper, the cheapest overall (`keeper` says so). -1 for an empty bag. */
export function cheapestSwappable(state: PlayerState, place?: string | null): { index: number; keeper: boolean } {
  const ordinary = ordinaryIndexes(state, place);
  const pool = ordinary.length > 0 ? ordinary : state.bag.map((_, i) => i);
  let best = -1;
  for (const i of pool) if (best < 0 || state.bag[i].price < state.bag[best].price) best = i;
  return { index: best, keeper: best >= 0 && ordinary.length === 0 };
}

/** Swaps the new fish in for `cheapestSwappable` (like `swapForCheapest`, but a keeper goes only when nothing else can). */
export function swapForCheapestOrdinary(state: PlayerState, fish: BagFish, place?: string | null): { state: PlayerState; removed: BagFish } {
  const { index } = cheapestSwappable(state, place);
  if (index < 0) return { state: { ...state, bag: [fish] }, removed: fish };
  return { state: { ...state, bag: [...state.bag.filter((_, j) => j !== index), fish] }, removed: state.bag[index] };
}
