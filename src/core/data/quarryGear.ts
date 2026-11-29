/**
 * Quarry gear (slice 35f, OLD_QUARRY.md section 7): two passive items sold in the Old quarry's "Quarry tackle" section, bought once, owned
 * forever and always on (like the river gear). What they do lives in `core/quarryGear.ts` and `core/shadows.ts`; they act only at the quarry.
 * Each waits for finished QUARRY checklist bundles (`data/gearGates.ts`).
 */
export interface QuarryGearItem {
  id: 'glasses' | 'sinker';
  name: string;
  price: number;
  effect: string;
  /** The `PlayerState` flag that says it is owned. */
  flag: 'glasses' | 'sinker';
}

export const QUARRY_GEAR_ITEMS: readonly QuarryGearItem[] = [
  { id: 'glasses', name: 'Polarised glasses', price: 1000, effect: 'Cut the glare: shadows show at dawn and dusk too, wind cannot hide them, and they notice a bait from further away', flag: 'glasses' },
  { id: 'sinker', name: 'Deep sinker', price: 1200, effect: 'Gets the bait right down into the pit: it bites sooner there', flag: 'sinker' },
];

export const quarryGearItem = (id: string): QuarryGearItem | undefined => QUARRY_GEAR_ITEMS.find((g) => g.id === id);
