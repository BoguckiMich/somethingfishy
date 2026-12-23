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

/** Every English table, one per area, merged (keys are flat and dotted: `common.releasedBack`). The Polish tables are typed against this. */
export const EN_STRINGS = { ...common, ...pajkel, ...compass, ...dance, ...garden, ...bar, ...settings, ...words, ...log, ...christmas, ...treasure, ...sea, ...feature, ...album, ...pond, ...cave, ...table };

/** The areas, so a test can check no key is defined twice (a merge would silently let one win). */
export const EN_AREAS = [common, pajkel, compass, dance, garden, bar, settings, words, log, christmas, treasure, sea, feature, album, pond, cave, table] as const;
