import { bar } from './bar';
import { christmas } from './christmas';
import { common } from './common';
import { compass } from './compass';
import { pajkel } from './pajkel';
import { settings } from './settings';
import { words } from './words';

/** Every English table, one per area, merged (keys are flat and dotted: `common.releasedBack`). The Polish tables are typed against this. */
export const EN_STRINGS = { ...common, ...pajkel, ...compass, ...bar, ...settings, ...words, ...christmas };

/** The areas, so a test can check no key is defined twice (a merge would silently let one win). */
export const EN_AREAS = [common, pajkel, compass, bar, settings, words, christmas] as const;
