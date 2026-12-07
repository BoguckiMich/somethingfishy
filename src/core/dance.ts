import { DANCE_ITEMS, DANCE_ITEM_IDS, DANCE_MAX, DANCE_TIMING, danceItemById, type DanceItemId } from './data/dance';
import { QUIET_LAKE_STOCK, sold, type ShopStock } from './data/shopStock';
import { WEATHER_IDS, type WeatherId } from './data/weather';
import type { PlayerState, ShopError } from './inventory';
import { makeSpell } from './weatherSpell';

/**
 * The weather dance (slice 46): the three ingredients (counts on the player), buying them, starting a dance (spends one of each, sets the
 * weather spell) and the choreography numbers. Pure: no Phaser, no DOM, no clock of its own.
 */

// ---- The ingredients -------------------------------------------------------------------------

/** How many of one ingredient she has. */
export const danceCount = (p: PlayerState, id: DanceItemId): number => Math.max(0, Math.min(DANCE_MAX, Math.floor(p.danceKit?.[id] ?? 0)));

/** At least one of each: she can ask Pajkel for a dance. */
export const hasDanceKit = (p: PlayerState): boolean => DANCE_ITEM_IDS.every((id) => danceCount(p, id) >= 1);

/** Adds `n` of an ingredient (capped); unknown ids and n <= 0 change nothing. */
export function addDanceItem(p: PlayerState, id: string, n: number): PlayerState {
  if (!danceItemById(id) || !(n > 0)) return p;
  return { ...p, danceKit: { ...p.danceKit, [id]: Math.min(DANCE_MAX, danceCount(p, id as DanceItemId) + Math.floor(n)) } };
}

/** One of each ingredient (dev flag `?dance=1`). */
export const giveDanceKit = (p: PlayerState, sets = 1): PlayerState => DANCE_ITEM_IDS.reduce((acc, id) => addDanceItem(acc, id, sets), p);

export type DanceBuy = { ok: true; state: PlayerState } | { ok: false; state: PlayerState; error: ShopError | 'full'; missing?: number };

/** Buys one of an ingredient sold at this place. */
export function buyDanceItem(p: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): DanceBuy {
  const item = danceItemById(id);
  if (!item) return { ok: false, state: p, error: 'notSold' };
  if (!sold(stock, item.id)) return { ok: false, state: p, error: 'notSoldHere' };
  if (danceCount(p, item.id) >= DANCE_MAX) return { ok: false, state: p, error: 'full' };
  if (p.coins < item.price) return { ok: false, state: p, error: 'needCoins', missing: item.price - p.coins };
  return { ok: true, state: addDanceItem({ ...p, coins: p.coins - item.price }, item.id, 1) };
}

/** Counts of the shape saved: known ingredients, whole numbers >= 1, at most DANCE_MAX. */
export function normalizeDanceKit(v: unknown): Partial<Record<DanceItemId, number>> {
  const out: Partial<Record<DanceItemId, number>> = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  const o = v as Record<string, unknown>;
  for (const id of DANCE_ITEM_IDS) {
    const n = o[id];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 1) out[id] = Math.min(DANCE_MAX, Math.floor(n));
  }
  return out;
}

// ---- Starting a dance --------------------------------------------------------------------------

/** The five weathers for the pick card, in the usual order, the one on now marked (it is greyed: dancing for the weather you have does nothing). */
export const danceChoices = (current: WeatherId | undefined): { id: WeatherId; current: boolean }[] => WEATHER_IDS.map((id) => ({ id, current: id === current }));

/** Pajkel offers the dance only while she is idle (no cast, bite or fight) with nothing else up. */
export const danceAllowed = (fishingKind: string, busy: boolean): boolean => !busy && fishingKind === 'idle';

/**
 * Uses one of each ingredient and sets the weather spell (until the end of the next real hour, from `now`). It never fails on its own: without the
 * kit, or for the weather already on, it returns undefined and the card stays shut.
 */
export function beginDance(p: PlayerState, weather: WeatherId, current: WeatherId | undefined, now: Date): PlayerState | undefined {
  if (!hasDanceKit(p) || weather === current || !WEATHER_IDS.includes(weather)) return undefined;
  const kit = { ...p.danceKit };
  for (const item of DANCE_ITEMS) {
    const left = danceCount(p, item.id) - 1;
    if (left > 0) kit[item.id] = left;
    else delete kit[item.id];
  }
  const { danceKit: _old, ...rest } = p;
  return { ...rest, ...(Object.keys(kit).length > 0 ? { danceKit: kit } : {}), weatherSpell: makeSpell(weather, now) };
}

// ---- The choreography --------------------------------------------------------------------------

export interface DanceStage {
  /** 0..1: how much of the fire and the dancers shows (fades in and out). */
  alpha: number;
  /** Pajkel: his feet, the dance frame (0..3), the way he faces, a hop in px, and whether the fire hides him (he is behind it). */
  paj: { x: number; y: number; frame: number; face: 1 | -1; hop: number; behind: boolean };
  /** Bestia: her feet, her hop in px, her tail frame and the way she faces. */
  dog: { x: number; y: number; hop: number; tail: 0 | 1; face: 1 | -1 };
  /** Which howl is on (0 or 1) while its "Awooo!" shows, else -1, and how far into it (0..1). */
  howl: { index: number; k: number };
  /** The drum thump number now (0, 1, 2...): a new number is a new thump. */
  thump: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The dancers' orbit round the fire `fire` (its feet): Pajkel circles it, Bestia hops beside it. `t` = ms into the dance. */
export function danceStage(t: number, fire: { x: number; y: number }): DanceStage {
  const T = DANCE_TIMING;
  const alpha = Math.min(clamp01(t / T.inMs), clamp01((T.totalMs - t) / T.outMs));
  const a = (t / T.lapMs) * Math.PI * 2;
  const rx = 26;
  const ry = 8;
  const px = fire.x + Math.cos(a) * rx;
  const py = fire.y + 4 + Math.sin(a) * ry;
  const vx = -Math.sin(a); // x speed sign: he faces the way he is going round
  const hop = Math.round(Math.abs(Math.sin((t / 150) * Math.PI)) * 3);
  const frame = Math.floor(t / 150) % 4;
  const howlIndex = T.howlsAtMs.findIndex((at) => t >= at && t < at + T.howlTextMs);
  return {
    alpha,
    paj: { x: px, y: py, frame, face: vx >= 0 ? 1 : -1, hop, behind: Math.sin(a) < 0 },
    dog: {
      x: fire.x + 40,
      y: fire.y + 6,
      hop: Math.round(Math.abs(Math.sin((t / 190) * Math.PI)) * 5),
      tail: (Math.floor(t / 120) % 2) as 0 | 1,
      face: -1,
    },
    howl: howlIndex < 0 ? { index: -1, k: 0 } : { index: howlIndex, k: (t - T.howlsAtMs[howlIndex]) / T.howlTextMs },
    thump: Math.floor(t / T.thumpMs),
  };
}
