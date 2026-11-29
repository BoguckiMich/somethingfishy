import { BAGS, type BagTier } from './data/bags';
import type { PlayerState } from './inventory';

/** The bag she carries: the owned tier (a missing or unknown id is the starter bag). */
export const bagOf = (p: Pick<PlayerState, 'bagId'>): BagTier => BAGS.find((b) => b.id === p.bagId) ?? BAGS[0];

/** How many fish the bag holds (replaces the old fixed SHOP.bagSlots everywhere). */
export const bagSlotsOf = (p: Pick<PlayerState, 'bagId'>): number => bagOf(p).slots;

/** The next bag up from the owned one, or undefined when the keep net is owned. */
export function nextBag(p: Pick<PlayerState, 'bagId'>): BagTier | undefined {
  return BAGS[BAGS.findIndex((b) => b.id === bagOf(p).id) + 1];
}

/** Is the bag full (no room for another fish)? */
export const bagIsFull = (p: Pick<PlayerState, 'bagId' | 'bag'>): boolean => p.bag.length >= bagSlotsOf(p);

/**
 * The full-bag warning at the cast (slice 36). The warning is asked once per "full episode": after she says "Fish anyway" it stays quiet
 * until the bag has had room again, or she changed place. Kept only in the scene (never saved).
 */
export interface BagWarning {
  /** She already chose "Fish anyway" in this episode. */
  acked: boolean;
  /** The place the episode belongs to. */
  placeId: string;
}

export const newBagWarning = (placeId: string): BagWarning => ({ acked: false, placeId });

/** Brings the warning up to date with the bag and the place: room in the bag, or another place, ends the episode. Call it whenever the bag changes. */
export function syncBagWarning(w: BagWarning, p: Pick<PlayerState, 'bagId' | 'bag'>, placeId: string): BagWarning {
  if (!bagIsFull(p) || w.placeId !== placeId) return w.acked || w.placeId !== placeId ? { acked: false, placeId } : w;
  return w;
}

/** Should a press to cast show the warning card instead? Only with a full bag and an episode she has not acknowledged. */
export const shouldWarnAtCast = (w: BagWarning, p: Pick<PlayerState, 'bagId' | 'bag'>, placeId: string): boolean =>
  bagIsFull(p) && !syncBagWarning(w, p, placeId).acked;

/** "Fish anyway": the rest of this episode casts normally. */
export const ackBagWarning = (placeId: string): BagWarning => ({ acked: true, placeId });
