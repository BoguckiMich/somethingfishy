import { tx } from '../i18n';
import { timeOfDay, type TimeOfDay } from './clock';
import { POOL_SPECIES, SPECIES, speciesById, type Species } from './data/fish';
import { TIER_RANK, isGoldOrBetter, isTier, starFor, tierFor, type Tier } from './data/stars';
import { FERRYMAN, IRONJAW, OTHER_ANGLER, PALE_ONE } from './data/legendary';
import { RARE_RULES } from './data/rare';
import { candidates, type HookedFish } from './fish';
import { ALL_LOCATIONS, LOCATIONS, OLD_QUARRY, RIVER_BEND, SEA_PIER, UNDERGROUND_LAKE, locationById } from './data/locations';
import { FIRSTBORN } from './data/cave';
import { FROSTJAW, ICE_FISH, POND_ID } from './data/ice';
import { canBiteWithin, livesAt, poolAt, zonesOfSpecies, type Location } from './location';
import type { WeatherEffects } from './daily/weather';
import type { WeatherId } from './data/weather';
import type { TideState } from './tide';
import { KNOWLEDGE_TIERS } from './data/fishKnowledge';

/**
 * The fish log: per species how many were caught and the record (longest fish; weight follows
 * length). Plain serialisable data inside PlayerState; every function returns a new log.
 */
export interface LogEntry {
  count: number;
  bestLengthCm: number;
  bestWeightG: number;
  /**
   * The best tier a perfect catch earned (slice 23f), stored only when it beats what the record length alone earns
   * (so older saves have none and read as before).
   */
  bestTier?: Tier;
}

export type FishLog = Record<string, LogEntry>;

export type CatchOutcome =
  | { kind: 'newSpecies' }
  /** Only a strictly longer fish beats the record. `previousCm` is the old best. */
  | { kind: 'newRecord'; previousCm: number }
  | { kind: 'normal' };

export const newFishLog = (): FishLog => ({});

/** Records a won fight. A first catch is a new species (not also a record). A perfect catch can raise the species' best tier. */
export function recordCatch(log: FishLog, hooked: HookedFish, perfect = false): { log: FishLog; outcome: CatchOutcome } {
  const old = log[hooked.speciesId];
  const species = speciesById(hooked.speciesId);
  const tier: Tier = species ? tierFor(species, hooked.lengthCm, perfect) : 'none';
  /** `bestTier` after this catch: the better of the old one and this catch's tier, kept only when it beats the record length's star. */
  const bestTierOf = (entry: Omit<LogEntry, 'bestTier'>, before?: Tier): Partial<LogEntry> => {
    const best = before && TIER_RANK[before] > TIER_RANK[tier] ? before : tier;
    const base: Tier = species ? starFor(species, entry.bestLengthCm) : 'none';
    return TIER_RANK[best] > TIER_RANK[base] ? { bestTier: best } : {};
  };
  if (!old) {
    const entry = { count: 1, bestLengthCm: hooked.lengthCm, bestWeightG: hooked.weightG };
    return { log: { ...log, [hooked.speciesId]: { ...entry, ...bestTierOf(entry) } }, outcome: { kind: 'newSpecies' } };
  }
  if (hooked.lengthCm > old.bestLengthCm) {
    const entry = { count: old.count + 1, bestLengthCm: hooked.lengthCm, bestWeightG: hooked.weightG };
    return { log: { ...log, [hooked.speciesId]: { ...entry, ...bestTierOf(entry, old.bestTier) } }, outcome: { kind: 'newRecord', previousCm: old.bestLengthCm } };
  }
  const { bestTier: _drop, ...rest } = old;
  const entry = { ...rest, count: old.count + 1 };
  return { log: { ...log, [hooked.speciesId]: { ...entry, ...bestTierOf(entry, old.bestTier) } }, outcome: { kind: 'normal' } };
}

/** The best tier a species earned: the record length's star, or a better one from a perfect catch (`bestTier`). Old saves have no `bestTier`. */
export function bestStar(log: FishLog, species: Species): Tier {
  const entry = log[species.id];
  if (!entry) return 'none';
  const base: Tier = starFor(species, entry.bestLengthCm);
  return isTier(entry.bestTier) && TIER_RANK[entry.bestTier] > TIER_RANK[base] ? entry.bestTier : base;
}

/** In how many non-legendary species the best tier is gold or a medal ("Gold x/15"). */
export const goldCount = (log: FishLog): number => POOL_SPECIES.filter((s) => isGoldOrBetter(bestStar(log, s))).length;

/** How many different species are in the log ("7" of "7/12"). */
/** Species in the log that count toward the "all fish" totals (not the side places' own, e.g. the Frostjaw). */
export const speciesCaught = (log: FishLog): number => Object.keys(log).filter((id) => !speciesById(id)?.side).length;

/** What a locked log tile tells (slice 22b): icons for the depth and the times, and the same said in words for the tap card. */
export interface LockedHint {
  depth: 'shallow' | 'deep';
  /** The kinds of time to draw: day = sun, dawn and dusk = one half sun, night = moon. All four times = all three icons. */
  times: ('sun' | 'half' | 'moon')[];
  text: string;
}

const TIME_ICON: Record<TimeOfDay, 'sun' | 'half' | 'moon'> = { dawn: 'half', day: 'sun', dusk: 'half', night: 'moon' };
const TIME_PHRASE: Record<TimeOfDay, string> = { dawn: tx('at dawn'), day: tx('by day'), dusk: tx('at dusk'), night: tx('at night') };

/** The place a trophy or a legendary belongs to (the lake's three and the Pale One, the river's three and the Ferryman). */
const homeOf = (species: Species): string =>
  (species.rarity === 'trophy' ? RARE_RULES.find((r) => r.speciesId === species.id)?.placeId : species.id === FERRYMAN.speciesId ? FERRYMAN.placeId : species.id === IRONJAW.speciesId ? IRONJAW.placeId : species.id === OTHER_ANGLER.speciesId ? OTHER_ANGLER.placeId : species.id === FROSTJAW.speciesId ? FROSTJAW.placeId : species.id === FIRSTBORN.speciesId ? FIRSTBORN.placeId : undefined) ?? 'quiet-lake';

/**
 * The species on one place's log page (slice 34), in log order: the fish of its pools, then its trophies, then its legendary.
 * A species that lives at two places is on both pages. A place with no data of its own gets an empty page.
 */
export function speciesAtPlace(placeId: string): Species[] {
  const place = ALL_LOCATIONS.find((l) => l.id === placeId);
  if (!place) return [];
  const pool = SPECIES.filter((s) => s.rarity !== 'legendary' && s.rarity !== 'trophy' && livesAt(place, s.id));
  const specials = (rarity: 'trophy' | 'legendary') => SPECIES.filter((s) => s.rarity === rarity && locationById(homeOf(s)).id === placeId);
  return [...pool, ...specials('trophy'), ...specials('legendary')];
}

/** "Found n/m" for one page, and whether it is complete (every species found; an empty page is never complete). */
export function pageProgress(log: FishLog, placeId: string): { found: number; total: number; complete: boolean } {
  const list = speciesAtPlace(placeId);
  const found = list.filter((s) => log[s.id]).length;
  return { found, total: list.length, complete: list.length > 0 && found === list.length };
}

/** The places (by name, in map order) where this species bites; each trophy and legendary belongs to one place. One book, one "where" line per card (slice 25d). */
export function placesOf(species: Species): string[] {
  if (species.rarity === 'legendary' || species.rarity === 'trophy') return [ALL_LOCATIONS.find((l) => l.id === homeOf(species))?.name ?? tx('Quiet Lake')];
  return (species.side ? ALL_LOCATIONS : LOCATIONS).filter((l) => livesAt(l, species.id)).map((l) => l.name);
}

/** The river's bands in plain words (the zone ids of RIVER_BEND). */
const RIVER_WORDS: Record<string, string> = { riffle: tx('Shallows (short cast)'), seam: tx('Middle of the river'), pool: tx('Deep pool (long cast)') };

/**
 * The line under a species' fact: "Quiet Lake", "River bend", "Quiet Lake · River bend", or, when a shared species sits in a different
 * depth at each place, "Quiet Lake: shallow water · River bend: deep pool".
 */
export function wherePlaces(species: Species): string {
  // The Old quarry (slice 35b) and the Sea pier (51b) are named at the end, with the bands they bite in ("Old quarry: ledge, drop-off") unless it bites in all three.
  const all = placesOf(species);
  const places = all.filter((n) => n !== OLD_QUARRY.name && n !== SEA_PIER.name);
  const base = lakeRiverWhere(species, places);
  const tail = (place: Location, words: Record<string, string>): string => {
    if (!all.includes(place.name)) return '';
    const bands = zonesOfSpecies(place, species);
    return bands.length > 0 && bands.length < place.zones.length ? `${place.name}: ${bands.map((z) => (words[z.id] ?? z.name).toLowerCase()).join(', ')}` : place.name;
  };
  return [base, tail(OLD_QUARRY, QUARRY_WORDS), tail(SEA_PIER, SEA_WORDS)].filter((x) => x !== '').join(' · ');
}

function lakeRiverWhere(species: Species, places: string[]): string {
  if (places.length < 2) return places.join('');
  const lakeDeep = species.zone === 'deep';
  const bands = zonesOfSpecies(RIVER_BEND, species);
  const riverDeep = bands.every((z) => z.fishZone === 'deep');
  const riverShallow = bands.every((z) => z.fishZone === 'shallow');
  if ((lakeDeep && riverDeep) || (!lakeDeep && riverShallow)) return places.join(' · ');
  return tx('Quiet Lake: {0} water · River bend: {1}', tx(lakeDeep ? 'deep' : 'shallow'), bands.map((z) => (RIVER_WORDS[z.id] ?? z.name).toLowerCase()).join(', '));
}

/** The small line on the log card of an odd catch (`Species.odd`: burbot, lamprey; slice 35b). */
export const ODD_TAG = tx('Odd catch');

/** The quarry's bands in plain words (the zone ids of OLD_QUARRY). */
const QUARRY_WORDS: Record<string, string> = { ledge: tx('Ledge'), dropoff: tx('Drop-off'), pit: tx('The pit') };

/** The sea's bands in plain words (the zone ids of SEA_PIER). */
const SEA_WORDS: Record<string, string> = { surf: tx('The surf'), posts: tx('Pier posts'), open: tx('Open sea') };

/** A species that lives at the Sea pier and nowhere else (slice 51b): it is described by the sea's own band names. */
const seaOnly = (species: Species): boolean => species.rarity !== 'legendary' && species.rarity !== 'trophy' && placesOf(species).join() === SEA_PIER.name;

/** "The surf, Pier posts": the sea bands where it bites. */
const seaWhere = (species: Species): string => zonesOfSpecies(SEA_PIER, species).map((z) => SEA_WORDS[z.id] ?? z.name).join(', ');

/** A species that lives at the Old quarry and nowhere else (slice 35b): it is described by the quarry's own band names. */
const quarryOnly = (species: Species): boolean => species.rarity !== 'legendary' && species.rarity !== 'trophy' && placesOf(species).join() === OLD_QUARRY.name;

/** "Ledge, Drop-off": the quarry bands where it bites. */
const quarryWhere = (species: Species): string => zonesOfSpecies(OLD_QUARRY, species).map((z) => QUARRY_WORDS[z.id] ?? z.name).join(', ');

/** A species that lives at the River bend and nowhere else: it is described by the river's own band names. */
const riverOnly = (species: Species): boolean => species.rarity !== 'legendary' && species.rarity !== 'trophy' && placesOf(species).join() === RIVER_BEND.name;

/** "Riffle, Seam, Bend pool": the river bands where it bites. */
const riverWhere = (species: Species): string => zonesOfSpecies(RIVER_BEND, species).map((z) => RIVER_WORDS[z.id] ?? z.name).join(', ');

/** "Shallow water · by day", "Deep water · at dusk and night", "Shallow water · any time"; the Pale One keeps its riddle. */
export function lockedHint(species: Species): LockedHint {
  const depth = species.zone === 'deep' ? 'deep' : 'shallow';
  const river = riverOnly(species);
  const anyTime = species.times.length >= 4;
  const times = [...new Set(species.times.map((t) => TIME_ICON[t]))];
  const where = river ? riverWhere(species) : quarryOnly(species) ? quarryWhere(species) : seaOnly(species) ? seaWhere(species) : depth === 'deep' ? tx('Deep water') : tx('Shallow water');
  const when = anyTime ? tx('any time') : species.times.map((t, i) => (i === 0 ? TIME_PHRASE[t] : TIME_PHRASE[t].replace(/^(at|by) /, ''))).join(tx(' and '));
  const text = species.logHint ?? `${where} · ${when}`;
  return { depth, times: anyTime ? ['sun', 'half', 'moon'] : times, text };
}

/** "Shallow water · day", "Deep water · dusk, night", "Deep water · any time". */
export function whereWhen(species: Species): string {
  if (species.id === FERRYMAN.speciesId) return tx('Deep pool, {0} m or more · dusk', FERRYMAN.minDistanceM);
  if (species.id === FROSTJAW.speciesId) return tx('Frozen pond, half way down · dusk and night, a gently jigged bait');
  if (species.id === FIRSTBORN.speciesId) return tx('The black water, {0} m or more · night, a glow bait', FIRSTBORN.minDistanceM);
  if (species.side && species.rarity !== 'legendary' && livesAt(UNDERGROUND_LAKE, species.id)) return tx('{0} · any time', UNDERGROUND_LAKE.zones.find((z) => z.fishZone === species.zone)!.name);
  if (species.id === IRONJAW.speciesId) return tx('The pit, {0} m or more · noon, sunny or overcast', IRONJAW.minDistanceM);
  if (species.id === OTHER_ANGLER.speciesId) return tx('Open sea, {0} m or more · midnight to 03:00, high tide', OTHER_ANGLER.minDistanceM);
  if (species.rarity === 'legendary') {
    const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
    return tx('Deep water, {0} m or more · {1} to {2}', PALE_ONE.minDistanceM, hh(PALE_ONE.fromHour), hh(PALE_ONE.toHour));
  }
  if (species.rarity === 'trophy') return RARE_RULES.find((r) => r.speciesId === species.id)?.where ?? tx('Quiet Lake');
  const where = riverOnly(species) ? riverWhere(species) : quarryOnly(species) ? quarryWhere(species) : seaOnly(species) ? seaWhere(species) : species.zone === 'deep' ? tx('Deep water') : tx('Shallow water');
  const when = species.times.length >= 4 ? tx('any time') : species.times.map((t) => tx(t)).join(', ');
  return `${where} · ${when}`;
}

// ---- What bites now, what is in the way, mastery (slice 45) ----

/** Where, when and with what she fishes: what the log needs to say "bites now" and "your rod doesn't reach". */
export interface LogNow {
  placeId: string;
  /** Minute of the in-game day. */
  minute: number;
  /** Today's weather id (the whole day, fog included) and what it does to the bites. */
  weather?: WeatherId;
  fx?: WeatherEffects;
  /** The sea's tide as the player sees it (slice 51d; the sea trophies' rules read it); absent elsewhere. */
  tide?: TideState;
  /** The equipped rod's `maxCastM`. */
  reachM: number;
}

const MINUTES_PER_DAY = 24 * 60;

/**
 * Can this species bite right now at the place she stands at? A pool fish: its hours (or the weather's any-time rule, the same as `candidates`)
 * in a band her rod reaches. A trophy: its rule's weather and time of day (or hours) match; bait, distance and band are hers to work out.
 * A legendary never says so. Only for the page of the current place (other places' fish are never "now").
 */
export function bitesNow(species: Species, now: LogNow): boolean {
  if (species.rarity === 'legendary') return false;
  if (species.rarity === 'trophy') {
    const rule = RARE_RULES.find((r) => r.speciesId === species.id);
    if (!rule || rule.placeId !== now.placeId || !now.weather || (rule.weather && rule.weather !== now.weather) || (rule.tide && rule.tide !== now.tide)) return false;
    const m = ((now.minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (rule.times && !rule.times.includes(timeOfDay(m))) return false;
    if (rule.hours && !(m >= rule.hours.from * 60 && m < rule.hours.to * 60)) return false;
    return true;
  }
  const time = timeOfDay(((now.minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  // Through the ice (slice 60) the hours are the depth tables', not the species' own.
  if (now.placeId === POND_ID) return Object.values(ICE_FISH).some((band) => band.some((f) => f.id === species.id && (f.w[time] ?? 0) > 0));
  const place = ALL_LOCATIONS.find((l) => l.id === now.placeId);
  if (!place || !livesAt(place, species.id)) return false;
  return place.zones.some((z) => z.fromM < now.reachM && candidates(z.fishZone, time, now.fx, poolAt(place, z.fromM)).some((c) => c.id === species.id));
}

/** The one thing she can fix that stops a missing species from ever biting at this place: her rod does not reach its water. */
export type MasteryBlocker = 'reach';

export function missingBlocker(species: Species, placeId: string, reachM: number): MasteryBlocker | undefined {
  if (species.rarity === 'legendary' || species.rarity === 'trophy') return undefined;
  const place = LOCATIONS.find((l) => l.id === placeId);
  if (!place || !livesAt(place, species.id)) return undefined;
  return canBiteWithin(place, species, reachM) ? undefined : 'reach';
}

/** Only the pool species can be mastered: a trophy or a legendary is a one-off catch. */
export const canMaster = (species: Species): boolean => species.rarity !== 'legendary' && species.rarity !== 'trophy';

/** Where a species stands on its way to mastery: gold or better, and `need` catches. */
export interface MasteryProgress {
  count: number;
  need: number;
  gold: boolean;
  mastered: boolean;
}

export function masteryProgress(log: FishLog, species: Species): MasteryProgress {
  const need = KNOWLEDGE_TIERS.gold;
  const count = log[species.id]?.count ?? 0;
  const gold = isGoldOrBetter(bestStar(log, species));
  return { count, need, gold, mastered: canMaster(species) && gold && count >= need };
}

export const isMastered = (log: FishLog, species: Species): boolean => canMaster(species) && masteryProgress(log, species).mastered;

/** "Crowns n/m" of one page: its mastered pool species out of all its pool species. */
export function pageMastery(log: FishLog, placeId: string): { mastered: number; total: number; complete: boolean } {
  const list = speciesAtPlace(placeId).filter(canMaster);
  const mastered = list.filter((s) => isMastered(log, s)).length;
  return { mastered, total: list.length, complete: list.length > 0 && mastered === list.length };
}

/** What one catch changed: the species just became mastered, and the places whose page just got all its crowns. */
export interface MasteryGain {
  species: boolean;
  pages: string[];
}

/** Compares the log before and after a catch of `speciesId` (a catch can only master its own species, so it can only finish its own pages). */
export function masteryGain(before: FishLog, after: FishLog, speciesId: string): MasteryGain {
  const species = speciesById(speciesId);
  if (!species || !canMaster(species) || isMastered(before, species) || !isMastered(after, species)) return { species: false, pages: [] };
  const pages = LOCATIONS.filter((l) => speciesAtPlace(l.id).some((s) => s.id === speciesId) && pageMastery(after, l.id).complete).map((l) => l.id);
  return { species: true, pages };
}

/** The log page's filter chips (slice 45): everything, only what is not in the log yet, only what bites now. */
export type LogFilter = 'all' | 'missing' | 'now';

/** A page's species in log order, narrowed by the filter (`now` needs the current place's `LogNow`). */
export function filterSpecies(list: readonly Species[], log: FishLog, filter: LogFilter, now?: LogNow): Species[] {
  if (filter === 'missing') return list.filter((s) => !log[s.id]);
  if (filter === 'now') return list.filter((s) => !!now && bitesNow(s, now));
  return [...list];
}

/** The species after (`step` 1) or before (-1) `id` in the list, wrapping at the ends; the same id when the list has no other, undefined when `id` is not in it. */
export function neighbourSpecies(list: readonly Species[], id: string, step: 1 | -1): Species | undefined {
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) return undefined;
  return list[(i + step + list.length) % list.length];
}
