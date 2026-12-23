import type { PlayerState } from '../inventory';
import { ITEM_IDS, clothesOnSale, itemById } from './items';

/**
 * What the player keeps of Christmas (slice 48): the cosmetics she owns (for good) and wears, the advent doors opened per year, the birthday
 * surprises already played (`alex-2026`: once per date per year) and the year of the New Year fireworks she saw. Optional in the save: older saves have none.
 */
export interface ChristmasState {
  /** Cosmetic ids owned, in the order they were found. */
  owned: string[];
  /** The owned ones that are switched on. */
  worn: string[];
  /** Advent doors opened, by season year ("2026": [1, 2, 5]). */
  doors: Record<string, number[]>;
  /** `<who>-<calendar year>` of the birthday surprises played. */
  birthdays: string[];
  /** The calendar year of the last New Year fireworks she saw (0 = never). */
  fireworks: number;
}

export const newChristmas = (): ChristmasState => ({ owned: [], worn: [], doors: {}, birthdays: [], fireworks: 0 });
export const christmasOf = (p: Pick<PlayerState, 'xmas'>): ChristmasState => p.xmas ?? newChristmas();
export const isOwned = (p: Pick<PlayerState, 'xmas'>, id: string): boolean => christmasOf(p).owned.includes(id);
export const isWorn = (p: Pick<PlayerState, 'xmas'>, id: string): boolean => christmasOf(p).worn.includes(id);

/** True when there is nothing to keep (the save then stores no key). */
export const christmasIsEmpty = (s: ChristmasState): boolean =>
  s.owned.length === 0 && s.worn.length === 0 && Object.keys(s.doors).length === 0 && s.birthdays.length === 0 && s.fireworks === 0;

const MAX_YEARS = 6;

/** Anything saved to a valid state: known ids only, no duplicates, worn only if owned and one per slot, doors 1..24 only, at most six years. Never throws. */
export function normalizeChristmas(v: unknown): ChristmasState {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return newChristmas();
  const o = v as Record<string, unknown>;
  const owned = [...new Set(Array.isArray(o.owned) ? o.owned.filter((id): id is string => typeof id === 'string' && ITEM_IDS.includes(id)) : [])];
  const wornIn = Array.isArray(o.worn) ? o.worn.filter((id): id is string => typeof id === 'string' && owned.includes(id)) : [];
  const worn: string[] = [];
  const taken = new Set<string>();
  for (const id of wornIn) {
    const it = itemById(id)!;
    const key = `${it.target}:${it.slot}`;
    if (taken.has(key) || worn.includes(id)) continue;
    taken.add(key);
    worn.push(id);
  }
  const doors: Record<string, number[]> = {};
  if (typeof o.doors === 'object' && o.doors !== null && !Array.isArray(o.doors)) {
    const years = Object.keys(o.doors).filter((y) => /^\d{4}$/.test(y)).sort().slice(-MAX_YEARS);
    for (const y of years) {
      const list = (o.doors as Record<string, unknown>)[y];
      const nums = [...new Set(Array.isArray(list) ? list.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 24) : [])].sort((a, b) => a - b);
      if (nums.length > 0) doors[y] = nums;
    }
  }
  const birthdays = [...new Set(Array.isArray(o.birthdays) ? o.birthdays.filter((b): b is string => typeof b === 'string' && /^(alex|pajkel)-\d{4}$/.test(b)) : [])].slice(-12);
  const fireworks = typeof o.fireworks === 'number' && Number.isInteger(o.fireworks) && o.fireworks >= 2000 && o.fireworks <= 9999 ? o.fireworks : 0;
  return { owned, worn, doors, birthdays, fireworks };
}

function wearIn(s: ChristmasState, id: string, on: boolean): ChristmasState {
  const it = itemById(id)!;
  const rest = s.worn.filter((w) => {
    if (w === id) return false;
    const o = itemById(w);
    return !(on && o && o.target === it.target && o.slot === it.slot);
  });
  return { ...s, worn: on ? [...rest, id] : rest };
}

/** Gives an item for good (nothing happens for an unknown id or one already owned). A new item is put on at once. */
export function giveItem(p: PlayerState, id: string): PlayerState {
  const it = itemById(id);
  const s = christmasOf(p);
  if (!it || s.owned.includes(id)) return p;
  return { ...p, xmas: wearIn({ ...s, owned: [...s.owned, id] }, id, true) };
}

/** Buys one of the shop's clothes and puts it on (what was in its slot stays in the wardrobe). */
export function buyClothes(p: PlayerState, id: string, today: string): { ok: boolean; state: PlayerState } {
  const price = itemById(id)?.price;
  if (price === undefined || !clothesOnSale(today) || isOwned(p, id) || p.coins < price) return { ok: false, state: p };
  return { ok: true, state: giveItem({ ...p, coins: p.coins - price }, id) };
}

/** Wears or takes off an owned item; wearing it takes off whatever else is in its slot. */
export function setWorn(p: PlayerState, id: string, on: boolean): PlayerState {
  const s = christmasOf(p);
  if (!s.owned.includes(id)) return p;
  return { ...p, xmas: wearIn(s, id, on) };
}

/** What is worn on one target, as ids. */
export const wornOn = (p: Pick<PlayerState, 'xmas'>, target: string): string[] => christmasOf(p).worn.filter((id) => itemById(id)?.target === target);

/** Owns and wears every Christmas item and has every door opened for `year` (the dev flag `?advent=all`). The party hats and the shop's clothes are owned, not worn. */
export function ownEverything(p: PlayerState, year: number): PlayerState {
  const s = christmasOf(p);
  let next: ChristmasState = { ...s, owned: [...new Set([...s.owned, ...ITEM_IDS])], doors: { ...s.doors, [String(year)]: Array.from({ length: 24 }, (_, i) => i + 1) } };
  for (const id of ITEM_IDS) if (!id.startsWith('party') && itemById(id)?.price === undefined) next = wearIn(next, id, true);
  return { ...p, xmas: next };
}
