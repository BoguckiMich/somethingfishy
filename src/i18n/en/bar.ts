import type { Value } from '../types';

/**
 * English, area "bar": the bottom bar, the log tabs and the shop tabs. The bar row is laid out by `src/ui/barLayout.ts`
 * from the worst-case labels of each language (two-digit counts), and a test checks they fit: keep the words short.
 */
export const bar = {
  'bar.bag': 'Bag {n}/{m}',
  'bar.shop': 'Shop',
  'bar.log': 'Log {n}/{m}',
  // The fish log's tabs (the counts are `n/m`); the shop's two tabs.
  'tabs.fish': 'Fish',
  'tabs.sticks': 'Sticks {n}/{m}',
  'tabs.fossils': 'Fossils {n}/{m}',
  'tabs.recipes': 'Recipes {n}/{m}',
  'tabs.album': 'Album {n}',
  'tabs.sell': 'Sell ({n})',
  'tabs.buy': 'Buy',
  // The shop's cards and its departments (the labels sit under an icon in the tiny font: 9 letters at most).
  'shop.have': 'You have {n}',
  'shop.short': '{n} coins short',
  'shop.best': 'Best you can own',
  'shop.cat.bait': 'Bait',
  'shop.cat.gear': 'Tackle',
  'shop.cat.camp': 'Camp',
  'shop.cat.dog': 'Dog',
  'shop.cat.spices': 'Spices',
  'shop.cat.garden': 'Garden',
  'shop.cat.clothes': 'Clothes',
  'shop.cat.dance': 'Dance',
  'shop.buyAria': 'Buy {name}, {n} coins',
} satisfies Record<string, Value>;
