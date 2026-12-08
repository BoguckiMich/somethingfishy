import { SHOP_BAITS } from './baits';
import { SHOP_BAG_IDS } from './bags';
import { CAMP_ITEMS } from './camp';
import { NIGHT_KIT } from './nightKit';
import { RODS } from './rods';
import { TREATS } from './treats';
import { LINES, REELS } from './tackle';
import { RIVER_GEAR_ITEMS } from './riverGear';
import { QUARRY_GEAR_ITEMS } from './quarryGear';
import { SEA_GEAR_ITEMS } from './seaGear';
import { LURES, SPIN_ROD_ID } from './spinning';
import { SPICES } from './kitchen';
import { DANCE_ITEM_IDS } from './dance';
import { GARDEN_ITEM_IDS } from './garden';

/** What one place's shop sells, as item ids by section (slice 29). Owned gear stays owned and usable everywhere; this only gates buying. */
export interface ShopStock {
  /** Worm pack ('worms') and the special bait packs. */
  bait: readonly string[];
  /** Rods, lines, reels and the night kit (item ids). */
  gear: readonly string[];
  /** Camp items (the camp stands at the lake). */
  camp: readonly string[];
  /** The bag tiers (slice 36), sold at every place. */
  bags: readonly string[];
  /** The spices of this place's shop (slice 40, Pajkel's kitchen). */
  spices: readonly string[];
  /** The weather dance's ingredients (slice 46), sold at every place. */
  dance: readonly string[];
  /** Shown in place of the Upgrades list when `gear` has nothing for sale here; omitted when the place sells gear. */
  gearEmpty?: string;
  /** The gear section's title when it is not the lake's "Upgrades" (the river's "River tackle"). */
  gearTitle?: string;
}

/** The spices a place's shop sells (slice 40). */
const spicesAt = (place: string): string[] => SPICES.filter((sp) => sp.place === place).map((sp) => sp.id);

/** Worms, the basic bait packs (corn, maggots, strip) and the dog treats (slice 30), sold at every place. */
/** The garden's seeds, fertiliser and compost (slice 47) are sold with the basics too: she tends the glasshouse from anywhere (the shop shows them once she owns it). */
export const BASIC_BAIT: readonly string[] = ['worms', ...SHOP_BAITS.map((b) => b.id), TREATS.id, ...GARDEN_ITEM_IDS];

/** Quiet Lake sells exactly what the shop sold before slice 29. */
export const QUIET_LAKE_STOCK: ShopStock = {
  bait: BASIC_BAIT,
  gear: [...RODS.filter((r) => r.price > 0).map((r) => r.id), ...LINES.map((l) => l.id), ...REELS.map((r) => r.id), NIGHT_KIT.id],
  camp: CAMP_ITEMS.map((c) => c.id),
  bags: SHOP_BAG_IDS,
  spices: spicesAt('quiet-lake'),
  dance: DANCE_ITEM_IDS,
};

/** River bend: the basics and the "River tackle" section (the trotting float and heavy lead, slice 25g; the spinning rod and the three lures, slice 32). Camp items stay at the lake. */
export const RIVER_BEND_STOCK: ShopStock = {
  bait: BASIC_BAIT,
  gear: [...RIVER_GEAR_ITEMS.map((g) => g.id), SPIN_ROD_ID, ...LURES.map((l) => l.id)],
  camp: [],
  bags: SHOP_BAG_IDS,
  spices: spicesAt('river-bend'),
  dance: DANCE_ITEM_IDS,
  gearTitle: 'River tackle',
};

/** Old quarry (slice 35a): the basics and the "Quarry tackle" section (polarised glasses, deep sinker; slice 35f). Camp items stay at the lake. */
export const OLD_QUARRY_STOCK: ShopStock = {
  bait: BASIC_BAIT,
  gear: QUARRY_GEAR_ITEMS.map((g) => g.id),
  camp: [],
  bags: SHOP_BAG_IDS,
  spices: spicesAt('old-quarry'),
  dance: DANCE_ITEM_IDS,
  gearTitle: 'Quarry tackle',
};

/** Sea pier (slice 51a): the basics, sea salt (slice 51b) and the "Sea tackle" section (grip lead, bait spade; slice 51e). Camp items stay at the lake. */
export const SEA_PIER_STOCK: ShopStock = {
  bait: BASIC_BAIT,
  gear: SEA_GEAR_ITEMS.map((g) => g.id),
  camp: [],
  bags: SHOP_BAG_IDS,
  spices: spicesAt('sea-pier'),
  dance: DANCE_ITEM_IDS,
  gearTitle: 'Sea tackle',
};

/** Is this item id sold under this stock (any section)? */
export const sold = (stock: ShopStock, id: string): boolean => stock.bait.includes(id) || stock.gear.includes(id) || stock.camp.includes(id) || stock.bags.includes(id) || stock.spices.includes(id) || stock.dance.includes(id);
