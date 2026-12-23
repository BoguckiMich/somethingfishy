import * as bags from '../core/data/bags';
import * as baits from '../core/data/baits';
import * as camp from '../core/data/camp';
import * as checklist from '../core/data/checklist';
import * as fish from '../core/data/fish';
import * as fossils from '../core/data/fossils';
import * as garden from '../core/data/garden';
import * as kitchen from '../core/data/kitchen';
import * as locations from '../core/data/locations';
import * as moments from '../core/data/moments';
import * as nightKit from '../core/data/nightKit';
import * as quarryGear from '../core/data/quarryGear';
import * as rare from '../core/data/rare';
import * as riverGear from '../core/data/riverGear';
import * as rods from '../core/data/rods';
import * as seaGear from '../core/data/seaGear';
import * as shopStock from '../core/data/shopStock';
import * as spinning from '../core/data/spinning';
import * as sticks from '../core/data/sticks';
import * as story from '../core/data/story';
import * as tackle from '../core/data/tackle';
import * as treats from '../core/data/treats';
import * as weather from '../core/data/weather';
import * as clock from '../core/clock';
import { localText } from './index';
import { PL_SPECIES } from './pl/nouns';

/** Every module whose tables hold text the player reads. A new data file with names in it goes here (`text.test.ts` walks the same list). */
export const DATA_MODULES: readonly object[] = [bags, baits, camp, checklist, clock, fish, fossils, garden, kitchen, locations, moments, nightKit, quarryGear, rare, riverGear, rods, seaGear, shopStock, spinning, sticks, story, tackle, treats, weather];

/** One lower-case word is an id ('dawn', 'corn'), never a text: it is not looked up. */
const isId = (s: string): boolean => /^[a-z][A-Za-z0-9-]*$/.test(s);

/** Calls `visit` for every text in the tables of `root` and writes back what it returns. Getters (keys that already follow the language) are left alone. */
export function visitText(root: unknown, visit: (text: string) => string, seen = new Set<object>()): void {
  if (typeof root !== 'object' || root === null || seen.has(root)) return;
  seen.add(root);
  for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(root))) {
    if (d.get || key === 'id' || key === 'plural') continue; // English plurals: Polish has its own in `nouns.ts`
    if (typeof d.value === 'string') {
      if (isId(d.value)) continue;
      const next = visit(d.value);
      if (next !== d.value && d.writable) (root as Record<string, unknown>)[key] = next;
    } else visitText(d.value, visit, seen);
  }
}

const capital = (s: string): string => s[0].toLocaleUpperCase('pl') + s.slice(1);

/**
 * Puts the current language into the game data, once, before anything reads it (`boot.ts`): names, effects, facts and notes are then
 * right wherever they are shown or joined into a sentence. English leaves the data as it is.
 */
export function localizeData(): void {
  if (localText('Quiet Lake') === 'Quiet Lake') return;
  for (const s of fish.SPECIES) {
    const noun = PL_SPECIES[s.id];
    if (noun) (s as { name: string }).name = capital(noun.nom);
  }
  // A module's own exports cannot be written, only the tables inside them.
  for (const m of DATA_MODULES) for (const table of Object.values(m)) visitText(table, localText);
}
