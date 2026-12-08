/**
 * Sea gear (slice 51e, SEA_PIER.md section 7): two items sold in the Sea pier's "Sea tackle" section, bought once, owned forever (the quarry gear's
 * pattern). What they do lives in `core/seaGear.ts`; each waits for finished SEA checklist bundles (`data/gearGates.ts`).
 */
export interface SeaGearItem {
  id: 'grip' | 'spade';
  name: string;
  price: number;
  effect: string;
  /** The `PlayerState` flag that says it is owned. */
  flag: 'gripLead' | 'baitSpade';
}

export const SEA_GEAR_ITEMS: readonly SeaGearItem[] = [
  { id: 'grip', name: 'Grip lead', price: 1200, effect: 'Holds the bottom in the open sea: bites come sooner out there', flag: 'gripLead' },
  { id: 'spade', name: 'Bait spade', price: 1500, effect: 'At low tide, dig lugworms on the wet sand (once per low tide). Sea fish love them', flag: 'baitSpade' },
];

export const seaGearItem = (id: string): SeaGearItem | undefined => SEA_GEAR_ITEMS.find((g) => g.id === id);
