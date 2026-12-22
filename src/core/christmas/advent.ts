import { addBait, type PlayerState } from '../inventory';
import { addTreats } from '../feeding';
import { LUCKY_TUNING } from '../luckyStone';
import { ADVENT_DOORS, adventCatchUp, adventDay, seasonYear } from './season';
import { christmasOf, giveItem, isOwned } from './state';

/** What is behind one door: a cosmetic, or a treat (coins, worms, a special bait, dog treats, a fresh lucky stone). */
export type DoorGift =
  | { kind: 'item'; id: string }
  | { kind: 'coins'; n: number }
  | { kind: 'worms'; n: number }
  | { kind: 'bait'; id: string; n: number }
  | { kind: 'treats'; n: number }
  | { kind: 'lucky' };

/**
 * The 24 doors (slice 48), door 1 first. Twelve are cosmetics (every one the calendar gives, once), twelve are treats. Door 24 is the best: the camp's full
 * set of Christmas lights. A cosmetic she already owns (the calendar comes back every year) turns into coins, so a door is never empty.
 */
export const DOORS: readonly DoorGift[] = [
  { kind: 'item', id: 'santaHat' },
  { kind: 'coins', n: 40 },
  { kind: 'item', id: 'antlers' },
  { kind: 'treats', n: 3 },
  { kind: 'item', id: 'sweater' },
  { kind: 'bait', id: 'glow', n: 2 },
  { kind: 'coins', n: 60 },
  { kind: 'item', id: 'bandana' },
  { kind: 'item', id: 'snowman' },
  { kind: 'treats', n: 4 },
  { kind: 'item', id: 'elfHat' },
  { kind: 'lucky' },
  { kind: 'item', id: 'wreath' },
  { kind: 'coins', n: 80 },
  { kind: 'item', id: 'uglySweater' },
  { kind: 'worms', n: 20 },
  { kind: 'item', id: 'tree' },
  { kind: 'bait', id: 'corn', n: 6 },
  { kind: 'item', id: 'scarf' },
  { kind: 'coins', n: 100 },
  { kind: 'item', id: 'carLights' },
  { kind: 'treats', n: 5 },
  { kind: 'coins', n: 150 },
  { kind: 'item', id: 'campLights' },
];

/** Coins a repeated cosmetic is worth. */
export const REPEAT_COINS = 50;

export const giftOf = (door: number): DoorGift | undefined => DOORS[door - 1];

/** The doors opened in the season of `today`. */
export function openedDoors(p: Pick<PlayerState, 'xmas'>, today: string): number[] {
  return christmasOf(p).doors[String(seasonYear(today))] ?? [];
}

/**
 * Door states for the grid on `today`: `opened` (done), `ready` (up to today's number and not yet opened, so missed days can be caught up) or `locked`.
 * From Dec 25 to Jan 6 every unopened door is ready; outside the season nothing is.
 */
export type DoorState = 'opened' | 'ready' | 'locked';
export function doorStates(p: Pick<PlayerState, 'xmas'>, today: string): DoorState[] {
  const opened = openedDoors(p, today);
  const upTo = adventDay(today);
  return Array.from({ length: ADVENT_DOORS }, (_, i) => (opened.includes(i + 1) ? 'opened' : i + 1 <= upTo ? 'ready' : 'locked'));
}

/** How many doors wait to be opened today (shown as a count on the card). */
export const doorsReady = (p: Pick<PlayerState, 'xmas'>, today: string): number => doorStates(p, today).filter((s) => s === 'ready').length;

/** Does the crate hold the calendar on `today`? Always on Dec 1-24; from Dec 25 to Jan 6 only while a missed door waits. */
export const calendarUp = (p: Pick<PlayerState, 'xmas'>, today: string): boolean => (adventCatchUp(today) ? doorsReady(p, today) > 0 : adventDay(today) > 0);

export interface DoorResult {
  player: PlayerState;
  /** What came out (a cosmetic she already had shows as `coins`; `repeat` says so). */
  gift: DoorGift;
  repeat: boolean;
}

/**
 * Opens door `n` on `today`: only doors up to today's number (all of them from Dec 25 to Jan 6), only in the season and only once. Returns null when it cannot be opened (the player is
 * untouched then). The gift is added and the door recorded for the season's year.
 */
export function openDoor(player: PlayerState, today: string, n: number): DoorResult | null {
  if (!Number.isInteger(n) || n < 1 || n > adventDay(today)) return null;
  const year = String(seasonYear(today));
  const s = christmasOf(player);
  if ((s.doors[year] ?? []).includes(n)) return null;
  const planned = giftOf(n)!;
  const repeat = planned.kind === 'item' && isOwned(player, planned.id);
  const gift: DoorGift = repeat ? { kind: 'coins', n: REPEAT_COINS } : planned;
  let next: PlayerState = { ...player, xmas: { ...s, doors: { ...s.doors, [year]: [...(s.doors[year] ?? []), n].sort((a, b) => a - b) } } };
  next = grant(next, gift);
  return { player: next, gift, repeat };
}

function grant(p: PlayerState, g: DoorGift): PlayerState {
  switch (g.kind) {
    case 'item':
      return giveItem(p, g.id);
    case 'coins':
      return { ...p, coins: p.coins + g.n };
    case 'worms':
      return { ...p, worms: p.worms + g.n };
    case 'bait':
      return addBait(p, g.id, g.n);
    case 'treats':
      return addTreats(p, g.n);
    case 'lucky':
      return { ...p, luckyStone: LUCKY_TUNING.charges };
  }
}
