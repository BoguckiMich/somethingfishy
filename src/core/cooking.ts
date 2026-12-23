import { tx } from '../i18n';
import type { GameClock } from './clock';
import { MINUTES_PER_DAY } from './clock';
import { hasCamp } from './camp';
import { addScraps } from './garden';
import { SPECIES, speciesById } from './data/fish';
import {
  COOK,
  COOK_METHODS,
  FAMILY_HINT,
  SPICE_JAR_USES,
  SPICE_MAX,
  SPICES,
  favouriteSpice,
  isCookable,
  isMethod,
  isSpiceId,
  spiceById,
  type CookMethod,
  type SpiceId,
} from './data/kitchen';
import { QUIET_LAKE_STOCK, sold, type ShopStock } from './data/shopStock';
import { keeperReason } from './keepers';
import type { PlayerState } from './inventory';
import { questsOf, questsOnSale } from './quests/quests';
import { grammarOf } from '../i18n/grammar';

/**
 * Pajkel's kitchen (slice 40). Pure rules: starting a dish from a bag fish, the slots and the timing (on the GAME clock, so naps and nights count),
 * finishing, dish prices, the recipe book and Pajkel's hints. Nothing here knows about Phaser; the scene asks `collectDone` now and then.
 */

/** A dish being cooked: the fish is gone from the bag, the price is already fixed. */
export interface CookJob {
  speciesId: string;
  method: CookMethod;
  spice?: SpiceId;
  /** Coins the finished dish sells for. */
  price: number;
  /** The game minute (`gameMinute`) it went in. */
  startAt: number;
}

/** A finished dish on her dish list (not in the bag). */
export interface Dish {
  speciesId: string;
  method: CookMethod;
  spice?: SpiceId;
  price: number;
}

/** Limits a save is cut to (slice 38 style). */
export const KITCHEN_LIMITS = { dishes: COOK.maxDishes, misses: 9, recipes: 80 } as const;

/** The game clock as one number: minutes since the first morning (day 1, 00:00 = 0). */
export const gameMinute = (c: GameClock): number => (c.day - 1) * MINUTES_PER_DAY + c.minute;

/** The game day (1-based) of a game minute. */
export const dayOfMinute = (now: number): number => Math.floor(Math.max(0, now) / MINUTES_PER_DAY) + 1;

/** Dishes still allowed in this method today (the counts reset when the game day changes). */
export function cooksLeft(p: PlayerState, m: CookMethod, now: number): number {
  const used = p.cookDay && p.cookDay.day === dayOfMinute(now) ? p.cookDay[m] : 0;
  return Math.max(0, COOK.dailyLimit - used);
}

export const recipeKey = (speciesId: string, method: CookMethod): string => `${speciesId}:${method}`;

/** Every recipe of the book: each cookable species (fish data order) x each method. */
export const ALL_RECIPES: readonly string[] = SPECIES.filter((sp) => isCookable(sp)).flatMap((sp) => COOK_METHODS.map((m) => recipeKey(sp.id, m)));

// ---- What she has ---------------------------------------------------------------------------------

export const hasMethod = (p: PlayerState, m: CookMethod): boolean => hasCamp(p, m);
export const methodsOwned = (p: PlayerState): CookMethod[] => COOK_METHODS.filter((m) => hasMethod(p, m));

export const dishesOf = (p: PlayerState): Dish[] => p.dishes ?? [];
export const jobsOf = (p: PlayerState): CookJob[] => p.cooking ?? [];
export const jobsOn = (p: PlayerState, m: CookMethod): CookJob[] => jobsOf(p).filter((j) => j.method === m);
export const slotsFree = (p: PlayerState, m: CookMethod): number => (hasMethod(p, m) ? Math.max(0, COOK[m].slots - jobsOn(p, m).length) : 0);
export const dishesValue = (dishes: readonly Dish[]): number => dishes.reduce((s, d) => s + d.price, 0);

/** Uses left of a spice. */
export const spiceCount = (p: PlayerState, id: SpiceId): number => Math.max(0, Math.floor(p.spices?.[id] ?? 0));
/** The spices she has any of, in shop order. */
export const ownedSpices = (p: PlayerState): { id: SpiceId; count: number }[] => SPICES.filter((s) => spiceCount(p, s.id) > 0).map((s) => ({ id: s.id, count: spiceCount(p, s.id) }));

/** Adds `n` uses of a spice (capped); unknown ids and n <= 0 change nothing. */
export function addSpice(p: PlayerState, id: string, n: number): PlayerState {
  if (!isSpiceId(id) || !(n > 0)) return p;
  return { ...p, spices: { ...p.spices, [id]: Math.min(SPICE_MAX, spiceCount(p, id) + Math.floor(n)) } };
}

/** Every spice, 5 uses (dev flag ?spices=all). */
export const allSpices = (p: PlayerState, n = SPICE_JAR_USES): PlayerState => SPICES.reduce((acc, s) => addSpice(acc, s.id, n), p);

// ---- Prices and names -----------------------------------------------------------------------------

/** The multiplier of a dish on the fish's price: the method's, plus the favourite (+1.0) or any other spice (+0.4). */
export function dishMultiplier(speciesId: string, method: CookMethod, spice: SpiceId | undefined): number {
  const bonus = spice === undefined ? 0 : spice === favouriteSpice(speciesId, method) ? COOK.favBonus : COOK.spiceBonus;
  return COOK[method].mult + bonus;
}

export const dishPrice = (fishPrice: number, speciesId: string, method: CookMethod, spice: SpiceId | undefined): number => Math.round(fishPrice * dishMultiplier(speciesId, method, spice));

/** "Grilled perch", "Smoked eel with juniper", "Grilled roach with salt & pepper". */
export function dishName(d: { speciesId: string; method: CookMethod; spice?: SpiceId }): string {
  return grammarOf().dishName(d); // per language (src/i18n/grammar)
}

/** Is this dish made with the species' favourite spice (the best one)? */
export const isFavourite = (d: { speciesId: string; method: CookMethod; spice?: SpiceId }): boolean => d.spice !== undefined && d.spice === favouriteSpice(d.speciesId, d.method);

// ---- Starting a dish -------------------------------------------------------------------------------

export type CookError = 'badIndex' | 'noMethod' | 'doneToday' | 'full' | 'keeper' | 'notCookable' | 'noSpice' | 'dishesFull';
export type CookOutcome = { ok: true; state: PlayerState } | { ok: false; state: PlayerState; error: CookError };

const cookFail = (state: PlayerState, error: CookError): CookOutcome => ({ ok: false, state, error });

/** Can this bag fish go in the method at all (the cook card greys what cannot)? Keepers (slice 37) stay out; `place` is the checklist id of where she is. */
export function cookCheck(p: PlayerState, bagIndex: number, method: CookMethod, spice: SpiceId | undefined, place?: string | null, now?: number): CookError | undefined {
  const fish = p.bag[bagIndex];
  if (!fish) return 'badIndex';
  if (!isCookable(speciesById(fish.speciesId)) || keeperReason(p, fish, place) !== undefined) return keeperReason(p, fish, place) !== undefined ? 'keeper' : 'notCookable';
  if (!hasMethod(p, method)) return 'noMethod';
  if (slotsFree(p, method) <= 0) return 'full';
  if (now !== undefined && cooksLeft(p, method, now) <= 0) return 'doneToday';
  if (spice !== undefined && spiceCount(p, spice) <= 0) return 'noSpice';
  if (dishesOf(p).length + jobsOf(p).length >= COOK.maxDishes) return 'dishesFull';
  return undefined;
}

/** Can she cook this fish at all (by what it is, not by what is free)? Used to show or hide the Cook button. */
export const cookable = (p: PlayerState, bagIndex: number, place?: string | null): boolean => {
  const fish = p.bag[bagIndex];
  return fish !== undefined && methodsOwned(p).length > 0 && isCookable(speciesById(fish.speciesId)) && keeperReason(p, fish, place) === undefined;
};

/** Puts a bag fish in the grill or the smoker with a spice (or none). The fish leaves the bag, one use of the spice is used up. */
export function startCooking(p: PlayerState, bagIndex: number, method: CookMethod, spice: SpiceId | undefined, now: number, place?: string | null): CookOutcome {
  const err = cookCheck(p, bagIndex, method, spice, place, now);
  if (err) return cookFail(p, err);
  const fish = p.bag[bagIndex];
  const job: CookJob = { speciesId: fish.speciesId, method, ...(spice ? { spice } : {}), price: dishPrice(fish.price, fish.speciesId, method, spice), startAt: Math.max(0, now) };
  const day = dayOfMinute(now);
  const cookDay = { day, grill: COOK.dailyLimit - cooksLeft(p, 'grill', now), smoker: COOK.dailyLimit - cooksLeft(p, 'smoker', now) };
  cookDay[method]++;
  let next: PlayerState = { ...p, bag: p.bag.filter((_, i) => i !== bagIndex), cooking: [...jobsOf(p), job], cookDay };
  if (spice) {
    const spices = { ...next.spices };
    const left = spiceCount(p, spice) - 1;
    if (left > 0) spices[spice] = left;
    else delete spices[spice];
    next = Object.keys(spices).length > 0 ? { ...next, spices } : omit(next, 'spices');
  }
  // The fish scraps go in the glasshouse's compost (slice 47).
  return { ok: true, state: addScraps(next) };
}

function omit<K extends keyof PlayerState>(p: PlayerState, key: K): PlayerState {
  const next = { ...p };
  delete next[key];
  return next;
}

// ---- Timing ------------------------------------------------------------------------------------------

/** Game minutes a job has cooked (0 until it goes in; never more than its time). */
export function jobElapsed(job: CookJob, now: number): number {
  return Math.min(COOK[job.method].minutes, Math.max(0, now - job.startAt));
}
export const jobDone = (job: CookJob, now: number): boolean => now - job.startAt >= COOK[job.method].minutes;
/** 0..1 */
export const jobProgress = (job: CookJob, now: number): number => jobElapsed(job, now) / COOK[job.method].minutes;
/** Game minutes still to go. */
export const jobLeft = (job: CookJob, now: number): number => COOK[job.method].minutes - jobElapsed(job, now);

/** Is anything cooking in the method right now? */
export const isCooking = (p: PlayerState, m: CookMethod): boolean => jobsOn(p, m).length > 0;

/** What finishing a dish told the scene: Pajkel's hint or reveal, and a recipe that was just found. */
export interface CookEvent {
  dish: Dish;
  /** The dish came off this method. */
  method: CookMethod;
  /** Pajkel's line (the hint after the first miss, the answer after the third), when there is one. */
  line?: string;
  /** The recipe key found with this dish (the first time the favourite spice was used). */
  recipe?: string;
}

/** The hint after a species was first cooked with a spice that is not its favourite: a nudge by taste family, never the answer. */
export function hintLine(speciesId: string, method: CookMethod): string {
  const sp = speciesById(speciesId);
  const fav = spiceById(favouriteSpice(speciesId, method));
  return tx('Not bad. {0} wants something {1}, I think.', sp?.name ?? tx('It'), fav ? FAMILY_HINT[fav.family] : 'else');
}

/** The answer, after three misses: "Juniper. It has to be juniper." */
export function revealLine(speciesId: string, method: CookMethod): string {
  const fav = spiceById(favouriteSpice(speciesId, method));
  const name = fav ? fav.name : 'something';
  return tx('{0}. It has to be {1}.', name, name.toLowerCase());
}

/**
 * Moves every finished job to the dish list (the scene calls this a few times a second; `now` is `gameMinute(clock)`). Counts the misses and
 * finds the recipes. A clock set back (a hand-edited save) never leaves a job waiting for ever: its start is pulled back into range.
 */
export function collectDone(p: PlayerState, now: number): { player: PlayerState; events: CookEvent[] } {
  const jobs = jobsOf(p);
  if (jobs.length === 0) return { player: p, events: [] };
  const events: CookEvent[] = [];
  const dishes = [...dishesOf(p)];
  const recipes = [...(p.recipes ?? [])];
  const misses = { ...p.cookMiss };
  const left: CookJob[] = [];
  let changed = false;
  for (const raw of jobs) {
    const job = raw.startAt - now > COOK[raw.method].minutes ? { ...raw, startAt: now } : raw;
    if (job !== raw) changed = true;
    if (!jobDone(job, now)) {
      left.push(job);
      continue;
    }
    changed = true;
    const dish: Dish = { speciesId: job.speciesId, method: job.method, ...(job.spice ? { spice: job.spice } : {}), price: job.price };
    dishes.push(dish);
    const ev: CookEvent = { dish, method: job.method };
    const key = recipeKey(job.speciesId, job.method);
    if (job.spice !== undefined) {
      if (isFavourite(dish)) {
        if (!recipes.includes(key)) {
          recipes.push(key);
          ev.recipe = key;
        }
      } else {
        const n = Math.min(KITCHEN_LIMITS.misses, (misses[key] ?? 0) + 1);
        misses[key] = n;
        if (n === 1 && !recipes.includes(key)) ev.line = hintLine(job.speciesId, job.method);
        else if (n === COOK.missesToReveal && !recipes.includes(key)) ev.line = revealLine(job.speciesId, job.method);
      }
    }
    events.push(ev);
  }
  if (!changed) return { player: p, events };
  const next: PlayerState = { ...p, dishes: dishes.slice(0, KITCHEN_LIMITS.dishes) };
  if (left.length > 0) next.cooking = left;
  else delete next.cooking;
  if (recipes.length > 0) next.recipes = recipes;
  if (Object.keys(misses).length > 0) next.cookMiss = misses;
  return { player: next, events };
}

// ---- The recipe book ------------------------------------------------------------------------------

export const recipesFound = (p: PlayerState): string[] => (p.recipes ?? []).filter((k) => ALL_RECIPES.includes(k));
export const recipeFound = (p: PlayerState, speciesId: string, method: CookMethod): boolean => (p.recipes ?? []).includes(recipeKey(speciesId, method));
/** The book as cards, in fish order then grill, smoker. */
export const RECIPE_CARDS: readonly { key: string; speciesId: string; method: CookMethod; spice: SpiceId }[] = ALL_RECIPES.map((key) => {
  const [speciesId, method] = key.split(':') as [string, CookMethod];
  return { key, speciesId, method, spice: favouriteSpice(speciesId, method)! };
});

/** Every recipe (dev flag ?recipes=all). */
export const allRecipes = (p: PlayerState): PlayerState => ({ ...p, recipes: [...ALL_RECIPES] });

// ---- Selling dishes --------------------------------------------------------------------------------

/** Adds the coins of a dish sale to the sell-coins quests (a no-op without quests). */
function withSale(state: PlayerState, coins: number): PlayerState {
  if (!state.quests) return state;
  const r = questsOnSale(questsOf(state), coins);
  return r.quests === state.quests ? state : { ...state, quests: r.quests };
}

export type SellDishError = 'badIndex' | 'noDishes';
export type SellDishOutcome = { ok: true; state: PlayerState; coins: number } | { ok: false; state: PlayerState; error: SellDishError };

function withDishes(p: PlayerState, dishes: Dish[]): PlayerState {
  const next = { ...p };
  if (dishes.length > 0) next.dishes = dishes;
  else delete next.dishes;
  return next;
}

export function sellDish(p: PlayerState, index: number): SellDishOutcome {
  const d = dishesOf(p)[index];
  if (!d) return { ok: false, state: p, error: 'badIndex' };
  const state = withSale({ ...withDishes(p, dishesOf(p).filter((_, i) => i !== index)), coins: p.coins + d.price }, d.price);
  return { ok: true, state, coins: d.price };
}

/** Sells every dish but the one at `keep` (slice 57: the one Pajkel is waiting for; -1 = none). */
export function sellAllDishes(p: PlayerState, keep = -1): SellDishOutcome {
  const dishes = dishesOf(p).filter((_, i) => i !== keep);
  if (dishes.length === 0) return { ok: false, state: p, error: 'noDishes' };
  const coins = dishesValue(dishes);
  return { ok: true, state: withSale({ ...withDishes(p, dishesOf(p).filter((_, i) => i === keep)), coins: p.coins + coins }, coins), coins };
}

/** `n` finished dishes of the first cookable fish (dev flag ?dishes=N); a mix of methods and spices so the Sell tab shows the names. */
export function devDishes(p: PlayerState, n: number): PlayerState {
  const species = SPECIES.filter((s) => isCookable(s));
  const spices: (SpiceId | undefined)[] = [undefined, 'salt', 'dill', 'juniper'];
  const dishes: Dish[] = [];
  for (let i = 0; i < Math.min(n, COOK.maxDishes); i++) {
    const sp = species[(i * 5) % species.length];
    const method: CookMethod = i % 2 === 0 ? 'grill' : 'smoker';
    const spice = i % 4 === 1 ? favouriteSpice(sp.id, method) : spices[i % spices.length];
    dishes.push({ speciesId: sp.id, method, ...(spice ? { spice } : {}), price: dishPrice(sp.basePrice * 1.2, sp.id, method, spice) });
  }
  return withDishes(p, dishes);
}

// ---- Buying spices ---------------------------------------------------------------------------------

export type SpiceOutcome = { ok: true; state: PlayerState } | { ok: false; state: PlayerState; error: 'notSold' | 'notSoldHere' | 'needCoins' | 'jarFull'; missing?: number };

/** Buys one jar (5 uses) of a spice sold at this place. */
export function buySpice(p: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): SpiceOutcome {
  const spice = spiceById(id);
  if (!spice) return { ok: false, state: p, error: 'notSold' };
  if (!sold(stock, id)) return { ok: false, state: p, error: 'notSoldHere' };
  if (spiceCount(p, spice.id) >= SPICE_MAX - SPICE_JAR_USES + 1) return { ok: false, state: p, error: 'jarFull' };
  if (p.coins < spice.price) return { ok: false, state: p, error: 'needCoins', missing: spice.price - p.coins };
  return { ok: true, state: addSpice({ ...p, coins: p.coins - spice.price }, spice.id, SPICE_JAR_USES) };
}

// ---- Normalising a save -------------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Spice counts: known spices, whole numbers >= 1, at most SPICE_MAX. */
export function normalizeSpices(v: unknown): Partial<Record<SpiceId, number>> {
  const out: Partial<Record<SpiceId, number>> = {};
  if (!isObj(v)) return out;
  for (const s of SPICES) {
    const n = isNum(v[s.id]) ? Math.floor(v[s.id] as number) : 0;
    if (n > 0) out[s.id] = Math.min(SPICE_MAX, n);
  }
  return out;
}

const MAX_PRICE = 1_000_000;

function normalizeDish(v: unknown): Dish | null {
  if (!isObj(v) || typeof v.speciesId !== 'string' || !isCookable(speciesById(v.speciesId)) || !isMethod(v.method) || !isNum(v.price) || v.price < 0) return null;
  return { speciesId: v.speciesId, method: v.method, ...(isSpiceId(v.spice) ? { spice: v.spice } : {}), price: Math.min(MAX_PRICE, Math.floor(v.price)) };
}

/** Finished dishes: known cookable species, a method, an optional spice, a sane price; at most `maxDishes`. */
export function normalizeDishes(v: unknown): Dish[] {
  return Array.isArray(v) ? v.map(normalizeDish).filter((d): d is Dish => d !== null).slice(0, KITCHEN_LIMITS.dishes) : [];
}

/** Dishes in the pans: at most the slots of each method (and the dish cap in all), each with a finite start. */
export function normalizeJobs(v: unknown, dishCount = 0): CookJob[] {
  if (!Array.isArray(v)) return [];
  const per: Record<CookMethod, number> = { grill: 0, smoker: 0 };
  const out: CookJob[] = [];
  for (const raw of v) {
    const d = normalizeDish(raw);
    if (!d || !isObj(raw) || !isNum(raw.startAt)) continue;
    if (per[d.method] >= COOK[d.method].slots || dishCount + out.length >= COOK.maxDishes) continue;
    per[d.method]++;
    out.push({ speciesId: d.speciesId, method: d.method, ...(d.spice ? { spice: d.spice } : {}), price: d.price, startAt: Math.min(1.5e8, Math.max(0, raw.startAt)) });
  }
  return out;
}

/** The recipe book: known recipe keys, no repeats, in book order. */
export function normalizeRecipes(v: unknown): string[] {
  return Array.isArray(v) ? ALL_RECIPES.filter((k) => v.includes(k)).slice(0, KITCHEN_LIMITS.recipes) : [];
}

/** Misses with a species and method that exist, each 1..9. */
export function normalizeMisses(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const key of ALL_RECIPES) {
    const n = isNum(v[key]) ? Math.floor(v[key] as number) : 0;
    if (n > 0) out[key] = Math.min(KITCHEN_LIMITS.misses, n);
  }
  return out;
}

/** The kitchen's saved fields, each key only when there is something to keep (older saves have none). */
/** The daily counts: a day number and the counts per method, each at most the limit; no key when nothing was cooked. */
export function normalizeCookDay(v: unknown): PlayerState['cookDay'] {
  if (!isObj(v) || !isNum(v.day) || v.day < 1) return undefined;
  const n = (x: unknown) => (isNum(x) ? Math.min(COOK.dailyLimit, Math.max(0, Math.floor(x))) : 0);
  const out = { day: Math.min(99_999, Math.floor(v.day)), grill: n(v.grill), smoker: n(v.smoker) };
  return out.grill + out.smoker > 0 ? out : undefined;
}

export function normalizeKitchen(p: Obj): Pick<PlayerState, 'spices' | 'dishes' | 'cooking' | 'recipes' | 'cookMiss' | 'cookDay'> {
  const spices = normalizeSpices(p.spices);
  const dishes = normalizeDishes(p.dishes);
  const cooking = normalizeJobs(p.cooking, dishes.length);
  const recipes = normalizeRecipes(p.recipes);
  const misses = normalizeMisses(p.cookMiss);
  return {
    ...(Object.keys(spices).length > 0 ? { spices } : {}),
    ...(dishes.length > 0 ? { dishes } : {}),
    ...(cooking.length > 0 ? { cooking } : {}),
    ...(recipes.length > 0 ? { recipes } : {}),
    ...(Object.keys(misses).length > 0 ? { cookMiss: misses } : {}),
    ...(normalizeCookDay(p.cookDay) ? { cookDay: normalizeCookDay(p.cookDay) } : {}),
  };
}
