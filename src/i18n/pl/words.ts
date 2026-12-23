import type { Value } from '../types';
import { derby } from './derby';

/**
 * Polish, area "words": quests, rewards, gates and checklist texts. Plural entries give one / few / many / other
 * (1 / 2-4, 22-24... / 0, 5-21... / fractions). Noun phrases from `src/i18n/grammar/pl.ts` come in as {fish}. B5: proofread.
 */
const fish = (one: string, few: string, many: string) => ({ one, few, many, other: few });

export const words = {
  ...derby,
  'quest.catchSpecies': { one: 'Złów {fish}', few: 'Złów {n} {fish}', many: 'Złów {n} {fish}', other: 'Złów {n} {fish}' },
  'quest.catchAny': fish('Złów rybę', 'Złów {n} ryby', 'Złów {n} ryb'),
  'quest.catchDeep': fish('Złów rybę na głębokiej wodzie', 'Złów {n} ryby na głębokiej wodzie', 'Złów {n} ryb na głębokiej wodzie'),
  'quest.sellCoins': fish('Sprzedaj ryby za {n} monetę', 'Sprzedaj ryby za {n} monety', 'Sprzedaj ryby za {n} monet'),
  'quest.beatRecord': 'Pobij rekord życiowy',
  'quest.catchOnLure': fish('Złów drapieżnika na błystkę', 'Złów {n} drapieżniki na błystkę', 'Złów {n} drapieżników na błystkę'),
  'quest.atNight': fish('Złów rybę nocą', 'Złów {n} ryby nocą', 'Złów {n} ryb nocą'),
  'quest.atDawn': fish('Złów rybę o świcie', 'Złów {n} ryby o świcie', 'Złów {n} ryb o świcie'),
  'quest.atDusk': fish('Złów rybę o zmierzchu', 'Złów {n} ryby o zmierzchu', 'Złów {n} ryb o zmierzchu'),
  'weekly.species': fish('Złów {n} inny gatunek', 'Złów {n} różne gatunki', 'Złów {n} różnych gatunków'),
  'weekly.fish': fish('Złów rybę', 'Złów {n} ryby', 'Złów {n} ryb'),
  'weekly.gold': fish('Złów rybę ze złotą gwiazdką', 'Złów {n} ryby ze złotą gwiazdką', 'Złów {n} ryb ze złotą gwiazdką'),
  'weekly.records': fish('Pobij rekord życiowy', 'Pobij {n} rekordy życiowe', 'Pobij {n} rekordów życiowych'),
  'weekly.night': fish('Złów rybę nocą', 'Złów {n} ryby nocą', 'Złów {n} ryb nocą'),
  'weekly.river': fish('Złów rybę w Zakolu Rzeki', 'Złów {n} ryby w Zakolu Rzeki', 'Złów {n} ryb w Zakolu Rzeki'),
  'weekly.lure': fish('Złów rybę na błystkę', 'Złów {n} ryby na błystkę', 'Złów {n} ryb na błystkę'),
  'reward.coins': fish('+{n} moneta', '+{n} monety', '+{n} monet'),
  'reward.worms': fish('+{n} robak', '+{n} robaki', '+{n} robaków'),
  'reward.join': ' · ',
  'gate.where': 'lista Cichego Jeziora: dotknij auta',
  'gate.bundleFallback': 'zestaw z listy',
  // The bundle's name is still English data until B4 (and so is not inflected).
  'gate.finishBundle': 'Skończ: {bundle} ({where})',
  'gate.mainBundles': fish('Skończ główny zestaw {have}/{n} ({where})', 'Skończ {n} główne zestawy {have}/{n} ({where})', 'Skończ {n} głównych zestawów {have}/{n} ({where})'),
  'gate.seaBundles': fish('Odblokuje się po {n} zestawie z listy morza ({have}/{n})', 'Odblokuje się po {n} zestawach z listy morza ({have}/{n})', 'Odblokuje się po {n} zestawach z listy morza ({have}/{n})'),
  'gate.quarryBundles': fish('Odblokuje się po {n} zestawie z listy kamieniołomu ({have}/{n})', 'Odblokuje się po {n} zestawach z listy kamieniołomu ({have}/{n})', 'Odblokuje się po {n} zestawach z listy kamieniołomu ({have}/{n})'),
  'gate.riverBundles': fish('Odblokuje się po {n} zestawie z listy rzeki ({have}/{n})', 'Odblokuje się po {n} zestawach z listy rzeki ({have}/{n})', 'Odblokuje się po {n} zestawach z listy rzeki ({have}/{n})'),
  'checklist.needMore': 'brakuje {n}',
  'checklist.findFossil': 'najpierw znajdź skamieniałość',
  'checklist.findPool': 'najpierw znajdź coś w kałuży przy skałach',  // B5: proofread
  'checklist.notInBag': 'nie ma w torbie',
} satisfies Record<string, Value>;
