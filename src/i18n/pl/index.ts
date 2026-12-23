import type { Strings } from '../types';
import { album } from './album';
import { bar } from './bar';
import { christmas } from './christmas';
import { table } from './table';
import { common } from './common';
import { compass } from './compass';
import { dance } from './dance';
import { feature } from './feature';
import { log } from './log';
import { pond } from './pond';
import { cave } from './cave';
import { garden } from './garden';
import { pajkel } from './pajkel';
import { sea } from './sea';
import { settings } from './settings';
import { treasure } from './treasure';
import { words } from './words';

/**
 * Polish tables, one per area, with the same keys as the English ones (`Strings` is typed against `EN_STRINGS`, so a missing or extra
 * key fails `tsc`). Rules for writing the Polish:
 *
 *  - NAMES ARE NEVER INFLECTED. `{player}`, `{companion}` and `{dog}` are whatever the player typed ("Alex", "Pajkel", "Bestia" or any
 *    other name), always in the nominative. Write the line so the name can stand in the nominative: "Dla psa: {dog}", never "Dla {dog}"
 *    (which would need "Bestii"). A case suffix on a name is ignored by `tr`.
 *  - OUR nouns do have cases: `{water}` and `{place}` take `:nom :gen :dat :acc :inst :loc` ("do {water:gen}", "na {water:loc}"). The forms live in
 *    `src/i18n/places.ts`; bare `{water}` is the nominative.
 *  - Plural entries give `one`, `few`, `many` and `other` (a test checks). Numbers are in `{n}`.
 *  - Short, warm, dry. W.'s notes are terse; Pajkel's story bubbles stay at 40 characters or fewer.
 *  - Mark anything unsure with `// B5: proofread`; the whole file set is a first draft until B5.
 */
export const PL_STRINGS: Strings = { ...common, ...pajkel, ...compass, ...dance, ...garden, ...bar, ...settings, ...words, ...log, ...christmas, ...treasure, ...sea, ...feature, ...album, ...pond, ...cave, ...table };
export const PL_AREAS = [common, pajkel, compass, dance, garden, bar, settings, words, log, christmas, treasure, sea, feature, album, pond, cave, table] as const;
