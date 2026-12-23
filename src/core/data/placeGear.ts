import { QUARRY_GEAR_ITEMS, type QuarryGearItem } from './quarryGear';
import { RIVER_GEAR_ITEMS, type RiverGearItem } from './riverGear';
import { SEA_GEAR_ITEMS, type SeaGearItem } from './seaGear';

/** The passive gear of the river, the quarry and the sea in one table: each is bought once, at its own place, and is a flag on the player. */
export type PlaceGearItem = RiverGearItem | QuarryGearItem | SeaGearItem;
export const PLACE_GEAR_ITEMS: readonly PlaceGearItem[] = [...RIVER_GEAR_ITEMS, ...QUARRY_GEAR_ITEMS, ...SEA_GEAR_ITEMS];

export const placeGearItem = (id: string): PlaceGearItem | undefined => PLACE_GEAR_ITEMS.find((g) => g.id === id);
