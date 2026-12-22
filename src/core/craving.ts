import { dishesOf, methodsOwned, recipeFound, ALL_RECIPES, RECIPE_CARDS, type Dish } from './cooking';
import { isValidDate } from './daily/dates';
import { speciesById } from './data/fish';
import { COOK_METHODS, isCookable, isMethod, type CookMethod } from './data/kitchen';
import { locationById } from './data/locations';
import type { PlayerState } from './inventory';
import { livesAt } from './location';
import { hashString, questsOf, questsOnSale } from './quests/quests';

/**
 * Pajkel's craving (slice 57). Pure: once per real day (local date) he wants one dish (species + method, any spice or none). Rolled from the date
 * and what she has at that moment, then saved, so it cannot change that day. Giving him the dish pays double; every fifth one is a recipe hint.
 */
export const CRAVING = {
  payMultiplier: 2,
  /** Every this many cravings fulfilled: a recipe hint. */
  hintEvery: 5,
  /** Paid instead of the hint when there is no recipe left to hint at. */
  extraCoins: 60,
  maxMet: 1_000_000,
} as const;

export interface Craving {
  /** The real date it was rolled for. A craving of another date is only "yesterday's wish". */
  date: string;
  speciesId: string;
  method: CookMethod;
  /** He has eaten it. */
  done?: boolean;
  /** He has asked for it in a bubble. */
  said?: boolean;
}

export interface Wish {
  speciesId: string;
  method: CookMethod;
}

/**
 * Every dish he may ask for now: a method she owns, a cookable species she has caught that lives at one of `places`. `places` are the places she
 * can fish at TODAY: the caller leaves out a place that is locked or closed for the season, so nothing that cannot bite is asked for (no species
 * in the game has a season of its own).
 */
export function cravingOptions(p: PlayerState, places: readonly string[]): Wish[] {
  const methods = methodsOwned(p);
  if (methods.length === 0) return [];
  const here = places.map((id) => locationById(id));
  return Object.keys(p.log)
    .filter((id) => isCookable(speciesById(id)) && here.some((loc) => livesAt(loc, id)))
    .sort()
    .flatMap((speciesId) => methods.map((method) => ({ speciesId, method })));
}

/** Today's craving, or undefined when there is none (no kitchen, nothing to ask for, or the saved one is of another day). */
export const cravingToday = (p: PlayerState, today: string): Craving | undefined => (p.craving?.date === today ? p.craving : undefined);
/** Today's craving while he is still waiting for it. */
export const openCraving = (p: PlayerState, today: string): Craving | undefined => {
  const c = cravingToday(p, today);
  return c && !c.done ? c : undefined;
};

/** Rolls today's craving if there is none yet. A day already rolled is never touched. Avoids the last wish's fish, then the last dish. */
export function ensureCraving(p: PlayerState, today: string, places: readonly string[]): PlayerState {
  if (!isValidDate(today) || cravingToday(p, today)) return p;
  const all = cravingOptions(p, places);
  if (all.length === 0) return p;
  const last = p.craving;
  const otherFish = all.filter((w) => w.speciesId !== last?.speciesId);
  const otherDish = all.filter((w) => w.speciesId !== last?.speciesId || w.method !== last?.method);
  const pool = otherFish.length > 0 ? otherFish : otherDish.length > 0 ? otherDish : all;
  // Species first, then method, so two methods do not make a species twice as likely.
  const ids = [...new Set(pool.map((w) => w.speciesId))];
  const speciesId = ids[hashString(`craving:${today}`) % ids.length];
  const of = pool.filter((w) => w.speciesId === speciesId);
  return { ...p, craving: { date: today, ...of[hashString(`craving-how:${today}`) % of.length] } };
}

export const isWanted = (c: Craving | undefined, d: Dish): boolean => c !== undefined && !c.done && d.speciesId === c.speciesId && d.method === c.method;

/** The dish "Sell dishes" leaves alone: the most valuable one that he is waiting for, or -1. */
export function reservedDishIndex(p: PlayerState, today: string): number {
  const c = openCraving(p, today);
  let best = -1;
  dishesOf(p).forEach((d, i) => {
    if (isWanted(c, d) && (best < 0 || d.price > dishesOf(p)[best].price)) best = i;
  });
  return best;
}

export type CravingReward = { kind: 'hint'; key: string } | { kind: 'coins'; coins: number };

/** The recipe the next hint is about: caught species, not found and not hinted; a method she owns first, then one she has not missed yet. */
export function nextHintKey(p: PlayerState, seed: string): string | undefined {
  const owned = methodsOwned(p);
  let pool = RECIPE_CARDS.filter((c) => p.log[c.speciesId] && !recipeFound(p, c.speciesId, c.method) && !(p.recipeHints ?? []).includes(c.key));
  const prefer = (keep: (c: (typeof pool)[number]) => boolean) => {
    const next = pool.filter(keep);
    if (next.length > 0) pool = next;
  };
  prefer((c) => owned.includes(c.method));
  prefer((c) => !p.cookMiss?.[c.key]);
  return pool.length > 0 ? pool[hashString(`hint:${seed}`) % pool.length].key : undefined;
}

export type GiveOutcome = { ok: true; state: PlayerState; coins: number; reward?: CravingReward } | { ok: false; state: PlayerState };

/** He eats the dish: it is gone, she gets double its price. Only today's craving, once. */
export function giveCraving(p: PlayerState, index: number, today: string): GiveOutcome {
  const c = openCraving(p, today);
  const dish = dishesOf(p)[index];
  if (!c || !dish || !isWanted(c, dish)) return { ok: false, state: p };
  const coins = dish.price * CRAVING.payMultiplier;
  const met = Math.min(CRAVING.maxMet, (p.cravingsMet ?? 0) + 1);
  const rest = dishesOf(p).filter((_, i) => i !== index);
  let next: PlayerState = { ...p, coins: p.coins + coins, craving: { ...c, done: true }, cravingsMet: met };
  if (rest.length > 0) next.dishes = rest;
  else delete next.dishes;
  // It is a sale, so it counts for the "sell for N coins" quests.
  if (next.quests) next = { ...next, quests: questsOnSale(questsOf(next), coins).quests };
  let reward: CravingReward | undefined;
  if (met % CRAVING.hintEvery === 0) {
    const key = nextHintKey(next, `${today}:${met}`);
    if (key) {
      next = { ...next, recipeHints: [...(next.recipeHints ?? []), key] };
      reward = { kind: 'hint', key };
    } else {
      next = { ...next, coins: next.coins + CRAVING.extraCoins };
      reward = { kind: 'coins', coins: CRAVING.extraCoins };
    }
  }
  return { ok: true, state: next, coins, ...(reward ? { reward } : {}) };
}

/** Dev flag `?craving=<species>[:grill|smoker]`: today's craving is that dish (and she has the grill and the smoker to cook it). */
export function forceCraving(p: PlayerState, speciesId: string, method: CookMethod, today: string): PlayerState {
  return { ...p, camp: [...new Set([...(p.camp ?? []), ...COOK_METHODS])], craving: { date: today, speciesId, method } };
}

/** `<species>[:grill|smoker]` of the dev flag, or null. */
export function parseCravingFlag(v: string | null): Wish | null {
  const [speciesId, method = 'grill'] = (v ?? '').split(':');
  return isCookable(speciesById(speciesId)) && isMethod(method) ? { speciesId, method } : null;
}

// ---- Normalising a save -------------------------------------------------------------------------------

/** The craving's saved fields, each key only when there is something to keep (older saves have none). */
export function normalizeCraving(p: Record<string, unknown>): Pick<PlayerState, 'craving' | 'cravingsMet' | 'recipeHints'> {
  const c = (typeof p.craving === 'object' && p.craving !== null ? p.craving : {}) as Record<string, unknown>;
  const craving: Craving | undefined =
    isValidDate(c.date) && typeof c.speciesId === 'string' && isCookable(speciesById(c.speciesId)) && isMethod(c.method)
      ? { date: c.date, speciesId: c.speciesId, method: c.method, ...(c.done === true ? { done: true } : {}), ...(c.said === true ? { said: true } : {}) }
      : undefined;
  const met = typeof p.cravingsMet === 'number' && Number.isFinite(p.cravingsMet) ? Math.min(CRAVING.maxMet, Math.floor(p.cravingsMet)) : 0;
  const hints = Array.isArray(p.recipeHints) ? ALL_RECIPES.filter((k) => (p.recipeHints as unknown[]).includes(k)) : [];
  return {
    ...(craving ? { craving } : {}),
    ...(met >= 1 ? { cravingsMet: met } : {}),
    ...(hints.length > 0 ? { recipeHints: hints } : {}),
  };
}

