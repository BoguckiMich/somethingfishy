import { addDays, dayNumber, isValidDate, weekdayIndex } from './daily/dates';
import { COUNTED_SPECIES, speciesById } from './data/fish';
import { isSidePlace, LOCATIONS, locationById } from './data/locations';
import { rollLength, weightG, type HookedFish } from './fish';
import type { PlayerState } from './inventory';
import { canBiteWithin } from './location';
import { seededRng } from './random';
import { hashString } from './quests/quests';

/**
 * The weekend derby (slice 62b). Pure. On real Saturdays and Sundays: the biggest fish by weight of one ordinary species, against four made-up
 * local anglers. Their catches come from the weekend's date and the species alone (their own seeded rng, never the game's), and show as the hours
 * pass, so nothing can be rerolled by reloading. It closes on Sunday at 18:00; landing that species is the only way in.
 */
export const DERBY = {
  /** Fish species in the log before the derby shows at all. */
  minSpecies: 5,
  /** Sunday's closing hour. */
  closeHour: 18,
  /** Coins by placing, first to fifth. */
  coins: [60, 35, 25, 20, 15],
  maxRibbons: 60,
} as const;

export const CLOSE_AT = 24 + DERBY.closeHour;

/** Each angler's catches over the weekend: how many, and the hours (from Saturday 00:00) each can fall in. */
export const ANGLERS = [
  { id: 'zenon', windows: [[6, 30], [24, CLOSE_AT]] },
  { id: 'plum', windows: [[10, 20], [32, CLOSE_AT], [32, CLOSE_AT]] },
  { id: 'tosia', windows: [[7, 11], [12, 24], [30, CLOSE_AT]] },
  { id: 'gutek', windows: [[11, 14], [35, 38]] },
] as const;

export type AnglerId = (typeof ANGLERS)[number]['id'];

export interface DerbyBest {
  weightG: number;
  lengthCm: number;
}

export interface Derby {
  /** The weekend's Saturday. */
  week: string;
  speciesId: string;
  /** Her biggest so far; missing = not entered. */
  best?: DerbyBest;
  /** Pajkel has announced it. */
  said?: true;
  /** Settled: results given (or there was nothing to give). */
  done?: true;
}

export interface Ribbon {
  week: string;
  speciesId: string;
  /** 1 to 5. */
  place: number;
}

/** The Saturday of the weekend `today` is in, or null on a weekday. */
export function weekendOf(today: string): string | null {
  if (!isValidDate(today)) return null;
  const d = weekdayIndex(today);
  return d < 5 ? null : addDays(today, 5 - d);
}

/** Hours since the Saturday 00:00, held between 0 and the close. */
export const derbyHours = (week: string, today: string, hour: number): number => Math.min(CLOSE_AT, Math.max(0, (dayNumber(today) - dayNumber(week)) * 24 + hour));

/** Fish count now: from Saturday until Sunday's close. A date before the Saturday is not open. */
export function derbyOpen(week: string, today: string, hour: number): boolean {
  const h = (dayNumber(today) - dayNumber(week)) * 24 + hour;
  return h >= 0 && h < CLOSE_AT;
}

/** Past Sunday's close. */
export const derbyClosed = (week: string, today: string, hour: number): boolean => (dayNumber(today) - dayNumber(week)) * 24 + hour >= CLOSE_AT;

export const derbyUnlocked = (p: PlayerState): boolean => COUNTED_SPECIES.filter((s) => p.log[s.id]).length >= DERBY.minSpecies;

/** A species that has its own size bias in some band (the chub) would not be fair against the anglers' plain rolls. */
const skewed = (id: string): boolean => LOCATIONS.some((l) => l.zones.some((z) => z.sizeSkew?.[id] !== undefined));

/** Ordinary: a common fish she has caught before, that her rod reaches at an open place (never a side place). */
export function derbyOptions(p: PlayerState, places: readonly string[], reachM: number): string[] {
  const open = places.filter((id) => !isSidePlace(id)).map((id) => locationById(id));
  return COUNTED_SPECIES.filter((s) => s.rarity === 'common' && p.log[s.id] && !skewed(s.id) && open.some((l) => canBiteWithin(l, s, reachM)))
    .map((s) => s.id)
    .sort();
}

/** The last weekend she has anything from: nothing earlier is ever rolled or paid again. */
const lastWeek = (p: PlayerState): string => [p.derby?.week ?? '', ...(p.ribbons ?? []).map((r) => r.week)].sort().at(-1) ?? '';

/** This weekend's derby, rolled once and saved. Waits while an entered one is still unsettled, and ignores a clock moved backwards. */
export function ensureDerby(p: PlayerState, today: string, hour: number, places: readonly string[], reachM: number): PlayerState {
  const week = weekendOf(today);
  if (!week || !derbyOpen(week, today, hour) || week <= lastWeek(p) || !derbyUnlocked(p)) return p;
  if (p.derby?.best && !p.derby.done) return p;
  const options = derbyOptions(p, places, reachM);
  if (options.length === 0) return p;
  return { ...p, derby: { week, speciesId: options[hashString(`derby:${week}`) % options.length] } };
}

/** She landed a fish: it counts when it is the derby's species, the derby is open, it beats her own and it is not from a side place. */
export function derbyCatch(p: PlayerState, fish: HookedFish, today: string, hour: number, placeId: string): PlayerState {
  const d = p.derby;
  if (!d || d.done || d.speciesId !== fish.speciesId || isSidePlace(placeId) || !derbyOpen(d.week, today, hour)) return p;
  if (d.best && d.best.weightG >= fish.weightG) return p;
  return { ...p, derby: { ...d, best: { weightG: fish.weightG, lengthCm: fish.lengthCm } } };
}

/** An angler's biggest fish by `hours` into the weekend, or null before their first. */
export function anglerBest(week: string, speciesId: string, id: AnglerId, hours: number): DerbyBest | null {
  const species = speciesById(speciesId);
  const angler = ANGLERS.find((a) => a.id === id);
  if (!species || !angler) return null;
  const rng = seededRng(hashString(`derby:${week}:${speciesId}:${id}`));
  let best: DerbyBest | null = null;
  for (const [from, to] of angler.windows) {
    // Both numbers are drawn whether or not the fish is in yet, so later ones never change with the hour.
    const at = from + rng() * (to - from);
    const lengthCm = rollLength(species, rng);
    const fish = { weightG: weightG(species, lengthCm), lengthCm };
    if (at <= hours && (!best || fish.weightG > best.weightG)) best = fish;
  }
  return best;
}

export interface Standing {
  /** 'you' or an angler. */
  who: 'you' | AnglerId;
  best: DerbyBest | null;
}

/** Heaviest first; she wins a tie, and those without a fish come last (she before them). */
export function standings(d: Derby, hours: number): Standing[] {
  const rows: Standing[] = [{ who: 'you', best: d.best ?? null }, ...ANGLERS.map((a) => ({ who: a.id, best: anglerBest(d.week, d.speciesId, a.id, hours) }))];
  return rows.sort((a, b) => (b.best?.weightG ?? 0) - (a.best?.weightG ?? 0));
}

export interface DerbyResult {
  week: string;
  speciesId: string;
  place: number;
  coins: number;
  rows: Standing[];
}

/** After the close: the results, paid once. A weekend she did not enter is just closed. */
export function settleDerby(p: PlayerState, today: string, hour: number): { player: PlayerState; result?: DerbyResult } {
  const d = p.derby;
  if (!d || d.done || !derbyClosed(d.week, today, hour)) return { player: p };
  const player: PlayerState = { ...p, derby: { ...d, done: true } };
  if (!d.best || (p.ribbons ?? []).some((r) => r.week === d.week)) return { player };
  const rows = standings(d, CLOSE_AT);
  const place = rows.findIndex((r) => r.who === 'you') + 1;
  const coins = DERBY.coins[place - 1] ?? DERBY.coins[DERBY.coins.length - 1];
  player.coins = p.coins + coins;
  player.ribbons = [...(p.ribbons ?? []), { week: d.week, speciesId: d.speciesId, place }].slice(-DERBY.maxRibbons);
  return { player, result: { week: d.week, speciesId: d.speciesId, place, coins, rows } };
}

/** Dev flags `?derby=<species>` (and `?derbybest=<grams>`): this weekend's derby, or the last one on a weekday (so its results show). */
export function forceDerby(p: PlayerState, speciesId: string, today: string, grams?: number): PlayerState {
  const week = weekendOf(today) ?? addDays(today, -(weekdayIndex(today) + 2));
  const species = speciesById(speciesId);
  if (!species) return p;
  const best = grams ? { weightG: grams, lengthCm: Math.round(Math.cbrt(grams / species.bodyFactor)) } : undefined;
  return { ...p, derby: { week, speciesId, ...(best ? { best } : {}) } };
}

// ---- Normalising a save -------------------------------------------------------------------------------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const amount = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, v) : null);
const isWeek = (v: unknown): v is string => isValidDate(v) && weekdayIndex(v) === 5;
const isFish = (v: unknown): v is string => typeof v === 'string' && speciesById(v) !== undefined;

/** The saved fields, each key only when there is something to keep (older saves have none). */
export function normalizeDerby(p: Record<string, unknown>): Pick<PlayerState, 'derby' | 'ribbons'> {
  const d = isObject(p.derby) ? p.derby : {};
  const b = isObject(d.best) ? d.best : {};
  const g = amount(b.weightG, 1_000_000);
  const cm = amount(b.lengthCm, 1_000);
  const derby: Derby | undefined =
    isWeek(d.week) && isFish(d.speciesId)
      ? { week: d.week, speciesId: d.speciesId, ...(g && cm ? { best: { weightG: g, lengthCm: cm } } : {}), ...(d.said === true ? { said: true as const } : {}), ...(d.done === true ? { done: true as const } : {}) }
      : undefined;
  const ribbons = (Array.isArray(p.ribbons) ? p.ribbons : [])
    .flatMap((r) => (isObject(r) && isWeek(r.week) && isFish(r.speciesId) && Number.isInteger(r.place) && (r.place as number) >= 1 && (r.place as number) <= 5 ? [{ week: r.week, speciesId: r.speciesId, place: r.place as number }] : []))
    .filter((r, i, all) => all.findIndex((x) => x.week === r.week) === i)
    .slice(-DERBY.maxRibbons);
  return { ...(derby ? { derby } : {}), ...(ribbons.length > 0 ? { ribbons } : {}) };
}
