import type { Value } from '../types';

/**
 * Polish, area "bar". The bottom bar has 248 px for three labels with two-digit counts, and VT323 is 10 px per character:
 * "Wór 10/10" + "Sklep" + "Log 38/38" is exactly 9 + 5 + 9 characters (see `src/ui/barLayout.ts`). "Kosz" / "Ryby" would be one
 * character longer each and do not fit; a test (`i18n.test.ts`) protects the layout whatever B5 chooses. B5: proofread.
 */
export const bar = {
  'bar.bag': 'Wór {n}/{m}',
  'bar.shop': 'Sklep',
  'bar.log': 'Log {n}/{m}',
  'tabs.fish': 'Ryby',
  'tabs.sticks': 'Patyki {n}/{m}',
  'tabs.fossils': 'Skamieniałości {n}/{m}',
  'tabs.recipes': 'Przepisy {n}/{m}',
  'tabs.album': 'Zdjęcia {n}',
  'tabs.sell': 'Sprzedaj ({n})',
  'tabs.buy': 'Kup',
} satisfies Record<string, Value>;
