import { bagSlotsOf, nextBag } from '../core/bags';
import { buyCampItem, hasCamp } from '../core/camp';
import { buySpice, methodsOwned, spiceCount } from '../core/cooking';
import { CLOTHES, clothesOnSale, type XmasTarget } from '../core/christmas/items';
import { buyClothes, isOwned } from '../core/christmas/state';
import { buyDanceItem, danceCount } from '../core/dance';
import { BAGS } from '../core/data/bags';
import { SHOP_BAITS } from '../core/data/baits';
import { CAMP_ITEMS } from '../core/data/camp';
import { DANCE_ITEMS } from '../core/data/dance';
import { GARDEN_ITEMS, GARDEN_STOCK_MAX } from '../core/data/garden';
import { SPICES, SPICE_JAR_USES } from '../core/data/kitchen';
import { NIGHT_KIT } from '../core/data/nightKit';
import { PLACE_GEAR_ITEMS } from '../core/data/placeGear';
import { RODS } from '../core/data/rods';
import { SHOP } from '../core/data/shop';
import { sold, type ShopStock } from '../core/data/shopStock';
import { LURES, SPIN_ROD } from '../core/data/spinning';
import { TREATS } from '../core/data/treats';
import { treatsOf } from '../core/feeding';
import { buyGardenItem, gardenStockOf } from '../core/garden';
import type { Line, Reel, Rod } from '../core/gear';
import { gateText, gearUnlocked } from '../core/gearGates';
import {
  baitCount, buyBag, buyBait, buyLine, buyLure, buyNightKit, buyPlaceGear, buyReel, buyRod, buySpinRod, buyTreats, buyWorms,
  equippedLine, equippedReel, hasNightKit, hasPlaceGear, hasSpinRod, lureCount, nextLine, nextReel, nextRod, nightKitForSale, ownedPlaceGear,
  type PlayerState,
} from '../core/inventory';
import { fillText, tr, type LineKey, tx } from '../i18n';

/**
 * What the shop of a place shows a player, as plain data: departments of shelves of items, each with its own way to buy it. The panel
 * (bagShop.ts) only draws it, so an item is on sale exactly when `sold` and its `buy` say so (shopCatalogue.test.ts holds them together).
 * A new thing for sale is one more item here.
 */
export type ShopDept = 'bait' | 'gear' | 'camp' | 'spices' | 'garden' | 'clothes' | 'dance';

export interface ShopItem {
  id: string;
  name: string;
  effect: string;
  /** Price in coins; omit for an item that is already owned. */
  price?: number;
  /** What is shown in place of the Buy button (e.g. "Best owned"). */
  note?: string;
  /** How many she has already (shown when there is nothing more pressing to say). */
  have?: number;
  /** Not for her yet: dimmed, a lock and what is missing, no button. */
  locked?: string;
  /** A reason the Buy button is off although she has the coins (e.g. "jar is full"). */
  blocked?: string;
  /** Buys one. Present exactly when the item has a price. */
  buy?: (p: PlayerState) => { ok: boolean; state: PlayerState };
}

export interface ShopShelf {
  heading?: string;
  /** A small line under the heading. */
  note?: string;
  items: ShopItem[];
  /** Said on a shelf with nothing on it. */
  empty?: string;
}

/** What the spinning rod does, for its card (slice 32). */
const SPIN_ROD_EFFECT = tx('Casts lures up to {0} m. Predators follow, then strike', SPIN_ROD.maxCastM);

/** A rod's red core as a share of its catch zone: "20%" (slice 23f). */
const coreText = (rod: Rod): string => `${Math.round((rod.barGear.coreShare ?? 0) * 100)}%`;

const rodEffect = (current: Rod, next: Rod): string =>
  tx('Reach {0} to {1} m{2}, catch zone {3}% to {4}%, red core {5} to {6}', current.maxCastM, next.maxCastM, next.maxCastM > 15 && current.maxCastM <= 15 ? tx(' (deep water)') : '', Math.round(current.barGear.zoneSize * 100), Math.round(next.barGear.zoneSize * 100), coreText(current), coreText(next));

export const rodInHand = (p: PlayerState): Rod => RODS.find((r) => r.id === p.rodId) ?? RODS[0];

/** Everything she fishes with, for the "Your tackle" strip: the rod, line and reel, the night kit, the places' gear, the spinning rod. */
export const tackleOf = (p: PlayerState): { id: string; name: string }[] =>
  [rodInHand(p), equippedLine(p), equippedReel(p), hasNightKit(p) ? NIGHT_KIT : undefined, ...ownedPlaceGear(p), hasSpinRod(p) ? SPIN_ROD : undefined].filter((x) => x !== undefined);

/** The shelves of every department here, for this player; a department with none is not shown. `today` is the real date (the clothes come on sale on one). */
export function shopCatalogue(p: PlayerState, stock: ShopStock, today?: string): Record<ShopDept, ShopShelf[]> {
  const here = <T extends { id: string }>(list: readonly T[]): T[] => list.filter((x) => sold(stock, x.id));
  /** The checklist bundle it still waits for, if any. */
  const gate = (id: string): string | undefined => (gearUnlocked(id, p) ? undefined : gateText(id, p));
  /** Bought once: owned (no price), or for sale. */
  const once = (item: { id: string; name: string; effect: string; price: number }, owned: boolean, buy: ShopItem['buy'], locked = gate(item.id)): ShopItem =>
    owned ? { id: item.id, name: item.name, effect: item.effect, note: tx('Owned') } : { id: item.id, name: item.name, effect: item.effect, price: item.price, locked, buy };

  const bait: ShopItem[] = [
    { id: 'worms', name: tx('Worm pack'), have: p.worms, price: SHOP.wormPackPrice, effect: tx('{0} worms for bait', SHOP.wormPackSize), buy: (s) => buyWorms(s, stock) },
    // The special baits (slice 15c), packs of 10; glow bait is not sold.
    ...here(SHOP_BAITS).map((b) => ({ id: b.id, name: b.name, have: baitCount(p, b.id), price: b.pack!.price, effect: tx('{0} per pack. {1}', b.pack!.size, b.effect), buy: (s: PlayerState) => buyBait(s, b.id, stock) })),
  ];

  const treats: ShopItem[] = here([TREATS]).map((t) => ({
    id: t.id, name: `${t.name} x${t.packSize}`, have: treatsOf(p), price: t.price, effect: fillText("For {dog}'s bowl by the car. She will be so pleased."), buy: (s) => buyTreats(s, stock),
  }));

  // Jars of five, by place; shown once she owns a grill or a smoker (slice 40).
  const spices: ShopItem[] = (methodsOwned(p).length > 0 ? here(SPICES) : []).map((x) => {
    const t = buySpice(p, x.id, stock);
    return { id: x.id, name: x.name, have: spiceCount(p, x.id), price: x.price, effect: tx('{0} uses. {1}', SPICE_JAR_USES, x.effect), blocked: !t.ok && t.error === 'jarFull' ? tx('jar is full') : undefined, buy: (s) => buySpice(s, x.id, stock) };
  });

  // Seeds, fertiliser and compost, once she owns the glasshouse (slice 47).
  const garden: ShopItem[] = (hasCamp(p, 'glasshouse') ? here(GARDEN_ITEMS) : []).map((x) => {
    const have = gardenStockOf(p, x.id);
    return { id: x.id, name: `${x.name} x${x.pack}`, have, price: x.price, effect: fillText(x.effect), blocked: have >= GARDEN_STOCK_MAX ? tx('stock is full') : undefined, buy: (s) => buyGardenItem(s, x.id, stock) };
  });

  // One of each makes one weather dance (slice 46).
  const dance: ShopItem[] = here(DANCE_ITEMS).map((x) => {
    const t = buyDanceItem(p, x.id, stock);
    return { id: x.id, name: tr(`dance.${x.id}.name`), have: danceCount(p, x.id), price: x.price, effect: tr(`dance.${x.id}.effect`), blocked: !t.ok && t.error === 'full' ? 'enough' : undefined, buy: (s) => buyDanceItem(s, x.id, stock) };
  });

  const shelf = (items: ShopItem[], heading?: string, note?: string): ShopShelf[] => (items.length > 0 ? [{ heading, note, items }] : []);
  return {
    bait: shelf(bait),
    gear: [...gearShelf(p, stock, once, gate), ...shelf(bagItems(p, stock, once), tr('common.bagsHeading'))],
    camp: [...shelf(treats, tr('common.feedHeading')), ...shelf(here(CAMP_ITEMS).map((x) => once(x, hasCamp(p, x.id), (s) => buyCampItem(s, x.id, stock))), tx('Camp'))],
    spices: shelf(spices, tx('Spices')),
    garden: shelf(garden, tr('garden.shopHeading')),
    clothes: today === undefined ? [] : clothesShelves(p, today),
    dance: shelf(dance, tr('dance.shopHeading'), tr('dance.shopNote')),
  };
}

/** Clothes for every day of the year, sold everywhere: a shelf for each of the three who wear them. Before their first day they hang there locked. */
function clothesShelves(p: PlayerState, today: string): ShopShelf[] {
  return (['alex', 'paj', 'dog'] as const satisfies readonly XmasTarget[]).map((who) => ({
    heading: tr(`xmas.who.${who}`),
    items: CLOTHES.filter((c) => c.target === who).map((c): ShopItem => {
      const text = { id: c.id, name: tr(`xmas.item.${c.id}` as LineKey), effect: tr(`clothes.${c.id}` as LineKey) };
      if (isOwned(p, c.id)) return { ...text, note: tr('clothes.owned') };
      return { ...text, price: c.price, locked: clothesOnSale(today) ? undefined : tr('clothes.from'), buy: (s) => buyClothes(s, c.id, today) };
    }),
  }));
}

type Once = (item: { id: string; name: string; effect: string; price: number }, owned: boolean, buy: ShopItem['buy'], locked?: string) => ShopItem;

/** Rods, lines and reels are the lake's ("Upgrades"); the other places sell their own gear under `stock.gearTitle`. */
function gearShelf(p: PlayerState, stock: ShopStock, once: Once, gate: (id: string) => string | undefined): ShopShelf[] {
  const items: ShopItem[] = [];
  const lake = RODS.some((r) => sold(stock, r.id));
  if (lake) {
    const now = rodInHand(p);
    const rod = nextRod(p);
    items.push(
      rod
        ? { id: rod.id, name: rod.name, price: rod.price, effect: rodEffect(now, rod), locked: gate(rod.id), buy: (s) => buyRod(s, stock) }
        : { id: now.id, name: now.name, note: tr('shop.best'), effect: tx('Reach {0} m, catch zone {1}%, red core {2}', now.maxCastM, Math.round(now.barGear.zoneSize * 100), coreText(now)) },
    );
    // The next line and reel up, or the best ones owned.
    const track = (owned: Line | Reel | undefined, next: Line | Reel | undefined, buy: ShopItem['buy']) => {
      if (next && sold(stock, next.id)) items.push({ id: next.id, name: next.name, price: next.price, effect: next.effect, locked: gate(next.id), buy });
      else if (!next && owned) items.push({ id: owned.id, name: owned.name, effect: owned.effect, note: tr('shop.best') });
    };
    track(equippedLine(p), nextLine(p), (s) => buyLine(s, stock));
    track(equippedReel(p), nextReel(p), (s) => buyReel(s, stock));
  }
  for (const g of PLACE_GEAR_ITEMS) if (sold(stock, g.id)) items.push(once(g, hasPlaceGear(p, g.id), (s) => buyPlaceGear(s, g.id, stock)));
  // The spinning rod once, its lures as often as she likes (slice 32).
  if (sold(stock, SPIN_ROD.id)) items.push(once({ ...SPIN_ROD, effect: SPIN_ROD_EFFECT }, hasSpinRod(p), (s) => buySpinRod(s, stock)));
  for (const lure of LURES) {
    if (!sold(stock, lure.id)) continue;
    const have = lureCount(p, lure.id);
    items.push({ id: lure.id, name: lure.name, price: lure.price, effect: lure.effect, ...(have > 0 ? { note: tx('Owned: {0}', have) } : {}), locked: hasSpinRod(p) ? gate(lure.id) : tx('Needs the {0}', SPIN_ROD.name), buy: (s) => buyLure(s, lure.id, stock) });
  }
  // The night kit (slice 16) waits for the fiberglass rod or better.
  if (sold(stock, NIGHT_KIT.id)) items.push(once(NIGHT_KIT, hasNightKit(p), (s) => buyNightKit(s, stock), nightKitForSale(p) ? undefined : tx('Needs the {0}', RODS.find((r) => r.id === NIGHT_KIT.needsRodId)?.name ?? 'Fiberglass Rod')));
  return [{ heading: lake ? tx('Upgrades') : stock.gearTitle ?? tx('River gear'), items, empty: stock.gear.length === 0 ? stock.gearEmpty ?? tx('Nothing for sale here yet.') : undefined }];
}

/** Bags (slice 36): each replaces the last, in order; the ones she has outgrown show as owned. */
function bagItems(p: PlayerState, stock: ShopStock, once: Once): ShopItem[] {
  return BAGS.filter((b) => sold(stock, b.id)).map((bag) => {
    const before = BAGS[BAGS.findIndex((b) => b.id === bag.id) - 1];
    const locked = gearUnlocked(bag.id, p) ? (nextBag(p)?.id === bag.id ? undefined : tx('Buy the {0} first', before?.name ?? tx('smaller bag'))) : gateText(bag.id, p);
    return once(bag, bag.slots <= bagSlotsOf(p), (s) => buyBag(s, bag.id, stock), locked);
  });
}
