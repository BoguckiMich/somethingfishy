/**
 * The bag tiers (slice 36). The starter bag is owned from the start; each of the others is bought once in the shop (any place) and
 * replaces the last. The wicker creel and the keep net also wait for lake checklist bundles (`core/data/gearGates.ts`). Tunable data, no logic.
 */
export interface BagTier {
  id: string;
  name: string;
  slots: number;
  /** Coins; 0 for the starter bag (never sold). */
  price: number;
  effect: string;
}

export const BAGS: readonly BagTier[] = [
  { id: 'starter', name: 'Starter bag', slots: 10, price: 0, effect: 'Room for 10 fish' },
  { id: 'canvas', name: 'Canvas creel', slots: 14, price: 400, effect: 'Room for 14 fish' },
  { id: 'wicker', name: 'Wicker creel', slots: 18, price: 1200, effect: 'Room for 18 fish' },
  { id: 'keepnet', name: 'Keep net', slots: 24, price: 3000, effect: 'Room for 24 fish' },
];

/** The bags that are for sale (everything after the starter), in buying order. */
export const SHOP_BAG_IDS: readonly string[] = BAGS.filter((b) => b.price > 0).map((b) => b.id);
