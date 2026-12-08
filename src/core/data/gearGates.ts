/**
 * Shop gear gates (slice 23a, reworked in balance A2, 2026-11-26): what must be finished on the checklist before an item can be
 * bought (coins still pay). An id that is not listed is open from the start (bamboo, fiberglass rod, worms, baits). The night kit
 * keeps its own rule (a fiberglass rod, `core/data/nightKit.ts`).
 *
 * A gate is a named bundle (the deep rod waits for the bottom-feeders, the best line and reel for the night fish) or a count of the
 * main bundles. Duck Tax (one bleak) and Petrol Money (500 coins) never count: one is a gift and the other is only coins, so they
 * would open the shop without any real fishing.
 */
export type GearGate =
  | { bundle: string }
  | { count: number; excluding: readonly string[]; /** The place whose checklist is counted (slice 25g); absent = Quiet Lake's. */ place?: string };

const MAIN_ONLY = ['duck-tax', 'petrol'] as const;
/** The river's coin-only bundle (Ferry Fare, 800 coins) never counts either, for the same reason as Petrol Money. */
const RIVER_MAIN_ONLY = ['ferry-fare'] as const;

/** The quarry's coin-only bundle (Gate Key Fund, 1500 coins) never counts either (slice 35f). */
const QUARRY_MAIN_ONLY = ['gate-key-fund'] as const;

/** The sea's coin-only bundle (Lighthouse Oil, 2500 coins) never counts either (slice 51e, SEA_PIER.md section 8). */
const SEA_MAIN_ONLY = ['lighthouse-oil'] as const;

export const GEAR_GATES: Readonly<Record<string, GearGate>> = {
  braided: { count: 1, excluding: MAIN_ONLY },
  smooth: { count: 1, excluding: MAIN_ONLY },
  // Bags (slice 36): the canvas creel is open; the wicker creel waits for the first lake bundle, the keep net for three.
  wicker: { count: 1, excluding: MAIN_ONLY },
  keepnet: { count: 3, excluding: MAIN_ONLY },
  carbon: { bundle: 'bottom-of-things' },
  fluoro: { bundle: 'night-shift' },
  pro: { bundle: 'night-shift' },
  // River gear (slice 25g): by finished river checklist bundles.
  float: { count: 1, excluding: RIVER_MAIN_ONLY, place: 'river-bend' },
  lead: { count: 2, excluding: RIVER_MAIN_ONLY, place: 'river-bend' },
  // The spinning rod and its lures (slice 32), same river bundles. The spinner has no gate of its own: it only needs the rod.
  spinrod: { count: 1, excluding: RIVER_MAIN_ONLY, place: 'river-bend' },
  wobbler: { count: 2, excluding: RIVER_MAIN_ONLY, place: 'river-bend' },
  jig: { count: 3, excluding: RIVER_MAIN_ONLY, place: 'river-bend' },
  // Quarry gear (slice 35f): by finished quarry checklist bundles.
  glasses: { count: 1, excluding: QUARRY_MAIN_ONLY, place: 'old-quarry' },
  sinker: { count: 2, excluding: QUARRY_MAIN_ONLY, place: 'old-quarry' },
  // Sea gear (slice 51e): by finished sea checklist bundles (0 until the sea has a checklist, slice 51c).
  grip: { count: 1, excluding: SEA_MAIN_ONLY, place: 'sea-pier' },
  spade: { count: 2, excluding: SEA_MAIN_ONLY, place: 'sea-pier' },
};
