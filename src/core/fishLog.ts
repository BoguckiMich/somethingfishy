import type { TimeOfDay } from './clock';
import { POOL_SPECIES, SPECIES, speciesById, type Species } from './data/fish';
import { TIER_RANK, isGoldOrBetter, isTier, starFor, tierFor, type Tier } from './data/stars';
import { FERRYMAN, IRONJAW, PALE_ONE } from './data/legendary';
import { RARE_RULES } from './data/rare';
import type { HookedFish } from './fish';
import { LOCATIONS, OLD_QUARRY, RIVER_BEND, locationById } from './data/locations';
import { livesAt, zonesOfSpecies } from './location';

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
export const speciesCaught = (log: FishLog): number => Object.keys(log).length;

/** What a locked log tile tells (slice 22b): icons for the depth and the times, and the same said in words for the tap card. */
export interface LockedHint {
  depth: 'shallow' | 'deep';
  /** The kinds of time to draw: day = sun, dawn and dusk = one half sun, night = moon. All four times = all three icons. */
  times: ('sun' | 'half' | 'moon')[];
  text: string;
}

const TIME_ICON: Record<TimeOfDay, 'sun' | 'half' | 'moon'> = { dawn: 'half', day: 'sun', dusk: 'half', night: 'moon' };
const TIME_PHRASE: Record<TimeOfDay, string> = { dawn: 'at dawn', day: 'by day', dusk: 'at dusk', night: 'at night' };

/** The place a trophy or a legendary belongs to (the lake's three and the Pale One, the river's three and the Ferryman). */
const homeOf = (species: Species): string =>
  (species.rarity === 'trophy' ? RARE_RULES.find((r) => r.speciesId === species.id)?.placeId : species.id === FERRYMAN.speciesId ? FERRYMAN.placeId : species.id === IRONJAW.speciesId ? IRONJAW.placeId : undefined) ?? 'quiet-lake';

/**
 * The species on one place's log page (slice 34), in log order: the fish of its pools, then its trophies, then its legendary.
 * A species that lives at two places is on both pages. A place with no data of its own gets an empty page.
 */
export function speciesAtPlace(placeId: string): Species[] {
  const place = LOCATIONS.find((l) => l.id === placeId);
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
  if (species.rarity === 'legendary' || species.rarity === 'trophy') return [LOCATIONS.find((l) => l.id === homeOf(species))?.name ?? 'Quiet Lake'];
  return LOCATIONS.filter((l) => livesAt(l, species.id)).map((l) => l.name);
}

/** The river's bands in plain words (the zone ids of RIVER_BEND). */
const RIVER_WORDS: Record<string, string> = { riffle: 'Shallows (short cast)', seam: 'Middle of the river', pool: 'Deep pool (long cast)' };

/**
 * The line under a species' fact: "Quiet Lake", "River bend", "Quiet Lake · River bend", or, when a shared species sits in a different
 * depth at each place, "Quiet Lake: shallow water · River bend: deep pool".
 */
export function wherePlaces(species: Species): string {
  // The Old quarry (slice 35b) is named at the end, with the bands it bites in ("Old quarry: ledge, drop-off") unless it bites in all three.
  const all = placesOf(species);
  const places = all.filter((n) => n !== OLD_QUARRY.name);
  const base = lakeRiverWhere(species, places);
  if (all.length === places.length) return base;
  const bands = zonesOfSpecies(OLD_QUARRY, species);
  const quarry = bands.length > 0 && bands.length < OLD_QUARRY.zones.length ? `${OLD_QUARRY.name}: ${bands.map((z) => (QUARRY_WORDS[z.id] ?? z.name).toLowerCase()).join(', ')}` : OLD_QUARRY.name;
  return [base, quarry].filter((x) => x !== '').join(' · ');
}

function lakeRiverWhere(species: Species, places: string[]): string {
  if (places.length < 2) return places.join('');
  const lakeDeep = species.zone === 'deep';
  const bands = zonesOfSpecies(RIVER_BEND, species);
  const riverDeep = bands.every((z) => z.fishZone === 'deep');
  const riverShallow = bands.every((z) => z.fishZone === 'shallow');
  if ((lakeDeep && riverDeep) || (!lakeDeep && riverShallow)) return places.join(' · ');
  return `Quiet Lake: ${lakeDeep ? 'deep' : 'shallow'} water · River bend: ${bands.map((z) => (RIVER_WORDS[z.id] ?? z.name).toLowerCase()).join(', ')}`;
}

/** The small line on the log card of an odd catch (`Species.odd`: burbot, lamprey; slice 35b). */
export const ODD_TAG = 'Odd catch';

/** The quarry's bands in plain words (the zone ids of OLD_QUARRY). */
const QUARRY_WORDS: Record<string, string> = { ledge: 'Ledge', dropoff: 'Drop-off', pit: 'The pit' };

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
  const where = river ? riverWhere(species) : quarryOnly(species) ? quarryWhere(species) : depth === 'deep' ? 'Deep water' : 'Shallow water';
  const when = anyTime ? 'any time' : species.times.map((t, i) => (i === 0 ? TIME_PHRASE[t] : TIME_PHRASE[t].replace(/^(at|by) /, ''))).join(' and ');
  const text = species.logHint ?? `${where} · ${when}`;
  return { depth, times: anyTime ? ['sun', 'half', 'moon'] : times, text };
}

/** "Shallow water · day", "Deep water · dusk, night", "Deep water · any time". */
export function whereWhen(species: Species): string {
  if (species.id === FERRYMAN.speciesId) return `Deep pool, ${FERRYMAN.minDistanceM} m or more · dusk`;
  if (species.id === IRONJAW.speciesId) return `The pit, ${IRONJAW.minDistanceM} m or more · noon, sunny or overcast`;
  if (species.rarity === 'legendary') {
    const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
    return `Deep water, ${PALE_ONE.minDistanceM} m or more · ${hh(PALE_ONE.fromHour)} to ${hh(PALE_ONE.toHour)}`;
  }
  if (species.rarity === 'trophy') return RARE_RULES.find((r) => r.speciesId === species.id)?.where ?? 'Quiet Lake';
  const where = riverOnly(species) ? riverWhere(species) : quarryOnly(species) ? quarryWhere(species) : species.zone === 'deep' ? 'Deep water' : 'Shallow water';
  const when = species.times.length >= 4 ? 'any time' : species.times.join(', ');
  return `${where} · ${when}`;
}
