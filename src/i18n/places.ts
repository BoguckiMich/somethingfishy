import type { Profile } from '../core/profile';
import { language, WATER_BY_BACKGROUND, type CaseForms, type TextContext } from './index';
import type { Lang } from './types';

/**
 * The place and water nouns of the text context, per language, with the cases `{place:loc}` / `{water:gen}` can ask for.
 * English has one form per noun (every case reads the same), so it only needs the nominative from the game data.
 */
type Forms = Record<'nom' | 'gen' | 'dat' | 'acc' | 'inst' | 'loc', string>;

const PL_PLACES: Record<string, Forms> = {
  // B5: proofread (all the Polish place and water forms)
  'quiet-lake': { nom: 'Ciche Jezioro', gen: 'Cichego Jeziora', dat: 'Cichemu Jezioru', acc: 'Ciche Jezioro', inst: 'Cichym Jeziorem', loc: 'Cichym Jeziorze' },
  'river-bend': { nom: 'Zakole Rzeki', gen: 'Zakola Rzeki', dat: 'Zakolu Rzeki', acc: 'Zakole Rzeki', inst: 'Zakolem Rzeki', loc: 'Zakolu Rzeki' },
  'old-quarry': { nom: 'Stary Kamieniołom', gen: 'Starego Kamieniołomu', dat: 'Staremu Kamieniołomowi', acc: 'Stary Kamieniołom', inst: 'Starym Kamieniołomem', loc: 'Starym Kamieniołomie' },
  'sea-pier': { nom: 'Molo', gen: 'Mola', dat: 'Molu', acc: 'Molo', inst: 'Molem', loc: 'Molo' },
  'frozen-pond': { nom: 'Zamarznięty Staw', gen: 'Zamarzniętego Stawu', dat: 'Zamarzniętemu Stawowi', acc: 'Zamarznięty Staw', inst: 'Zamarzniętym Stawem', loc: 'Zamarzniętym Stawie' },
  'underground-lake': { nom: 'Podziemne Jezioro', gen: 'Podziemnego Jeziora', dat: 'Podziemnemu Jezioru', acc: 'Podziemne Jezioro', inst: 'Podziemnym Jeziorem', loc: 'Podziemnym Jeziorze' },
};

const PL_WATER: Record<'lake' | 'river' | 'quarry' | 'sea' | 'pond' | 'cave', Forms> = {
  cave: { nom: 'jezioro', gen: 'jeziora', dat: 'jezioru', acc: 'jezioro', inst: 'jeziorem', loc: 'jeziorze' },
  pond: { nom: 'staw', gen: 'stawu', dat: 'stawowi', acc: 'staw', inst: 'stawem', loc: 'stawie' },
  lake: { nom: 'jezioro', gen: 'jeziora', dat: 'jezioru', acc: 'jezioro', inst: 'jeziorem', loc: 'jeziorze' },
  river: { nom: 'rzeka', gen: 'rzeki', dat: 'rzece', acc: 'rzekę', inst: 'rzeką', loc: 'rzece' },
  quarry: { nom: 'kamieniołom', gen: 'kamieniołomu', dat: 'kamieniołomowi', acc: 'kamieniołom', inst: 'kamieniołomem', loc: 'kamieniołomie' },
  sea: { nom: 'morze', gen: 'morza', dat: 'morzu', acc: 'morze', inst: 'morzem', loc: 'morzu' },
};

export interface PlaceInfo {
  /** The place's id (`quiet-lake`...). */
  id: string;
  /** Its English display name from the game data. */
  name: string;
  background: 'lake' | 'river' | 'quarry' | 'sea' | 'pond' | 'cave';
}

/** A place's display name in a language (nominative), for text that shows a name from the game data. */
export function placeLabel(id: string, englishName: string, lang: Lang = language()): string {
  return lang === 'pl' ? PL_PLACES[id]?.nom ?? englishName : englishName;
}

/** The name under a place's pin on the road map: the Polish names are too long to stand side by side there. */
export function mapLabel(id: string, name: string, lang: Lang = language()): string {
  return lang === 'pl' ? { 'old-quarry': 'Kamieniołom', 'frozen-pond': 'Staw' }[id] ?? name : name;
}

/** The text context for the player's names and the place she is at, in a language. */
export function buildTextContext(profile: Profile, place: PlaceInfo, lang: Lang): TextContext {
  if (lang === 'pl') {
    const p = PL_PLACES[place.id];
    const w = PL_WATER[place.background];
    return { ...profile, place: p?.nom ?? place.name, water: w.nom, placeCases: p as CaseForms | undefined, waterCases: w };
  }
  return { ...profile, place: place.name, water: WATER_BY_BACKGROUND[place.background] };
}
