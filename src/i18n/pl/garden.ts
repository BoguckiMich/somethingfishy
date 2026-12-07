import type { Value } from '../types';

/** Polish, area "garden" (slice 47): the glasshouse's lines. B5: proofread. */
export const garden = {
  'garden.back': 'Wróć',
  'garden.hint': 'Dotknij grządki lub narzędzia',
  'garden.ripeN': { one: 'Do zbioru: {n} grządka', few: 'Do zbioru: {n} grządki', many: 'Do zbioru: {n} grządek', other: 'Do zbioru: {n} grządki' },
  'garden.dryN': { one: 'Spragniona: {n} grządka', few: 'Spragnione: {n} grządki', many: 'Spragnionych: {n} grządek', other: 'Spragnione: {n} grządki' },
  'garden.growing': 'Rośnie. Wróć później.',
  'garden.needSeeds': 'Brak nasion. Są w sklepie.',
  'garden.needCompost': 'Trzeba 2 kompostu. Ugotuj lub kup.',
  'garden.needFertiliser': 'Brak nawozu. Jest w sklepie.',
  'garden.nothing.hoe': 'Żadna grządka nie chce motyki.',
  'garden.nothing.seeds': 'Żadna grządka nie chce nasion.',
  'garden.nothing.can': 'Żadna grządka nie chce wody.',
  'garden.nothing.feed': 'Nie ma czego karmić.',
  'garden.nothing.harvest': 'Nic jeszcze nie dojrzało.',
  'garden.corn': '+{n} kukurydzy',
  'garden.worms': { one: '+{n} robak', few: '+{n} robaki', many: '+{n} robaków', other: '+{n} robaka' },
  'garden.shopHeading': 'Ogród',
  'garden.hello': '{companion}: Motyka, ziarno, woda. Kukurydza dobę, robaki pół.',
  'garden.firstHarvest': '{companion}: Własna przynęta. {dog} się zgadza.',
} satisfies Record<string, Value>;
