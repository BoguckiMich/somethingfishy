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
} satisfies Record<string, Value>;
