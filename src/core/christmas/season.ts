import { isValidDate } from '../daily/dates';

/**
 * The Christmas season (slice 48). Pure: "today" is the device's real local date (`YYYY-MM-DD`), injected; nothing here reads a clock.
 * The season runs from Dec 1 to Jan 6. The advent calendar has one door a day, Dec 1 to Dec 24; missed doors can be caught up until the season ends. Two characters have birthdays inside the season.
 */
export const SEASON = { from: { month: 12, day: 1 }, to: { month: 1, day: 6 } } as const;
export const ADVENT_DOORS = 24;

const parts = (date: string): { y: number; m: number; d: number } | null => {
  if (!isValidDate(date)) return null;
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d };
};

/** Dec 1 to Jan 6, both included. */
export function inSeason(date: string): boolean {
  const p = parts(date);
  if (!p) return false;
  return p.m === 12 || (p.m === 1 && p.d <= SEASON.to.day);
}

/** Winter for the landscape (slice 59): December, January and February (leap days too). Apart from the Christmas season above. */
export function inWinter(date: string): boolean {
  const p = parts(date);
  return !!p && (p.m === 12 || p.m <= 2);
}

/** The year the season started in: Dec 2026 and Jan 2027 are both season 2026 (the advent calendar and its doors belong to that year). 0 outside the season. */
export function seasonYear(date: string): number {
  const p = parts(date);
  if (!p || !inSeason(date)) return 0;
  return p.m === 12 ? p.y : p.y - 1;
}

/** The highest door that may be opened: the day's number on Dec 1..24, all 24 from Dec 25 to Jan 6 (catching up), 0 outside the season. */
export function adventDay(date: string): number {
  const p = parts(date);
  if (!p || !inSeason(date)) return 0;
  return p.m === 12 ? Math.min(p.d, ADVENT_DOORS) : ADVENT_DOORS;
}

/** Dec 25 to Jan 6: no new doors, only missed ones to catch up. */
export const adventCatchUp = (date: string): boolean => inSeason(date) && (parts(date)!.m === 1 || parts(date)!.d > ADVENT_DOORS);

/** Dec 24: Wigilia, the Christmas carp. */
export const isChristmasEve = (date: string): boolean => parts(date)?.m === 12 && parts(date)?.d === 24;

/** Dec 31 (the fireworks at midnight). */
export const isNewYearsEve = (date: string): boolean => parts(date)?.m === 12 && parts(date)?.d === 31;

/** Jan 1. */
export const isNewYearsDay = (date: string): boolean => parts(date)?.m === 1 && parts(date)?.d === 1;

export type Birthday = 'alex' | 'pajkel';

/** Whose birthday it is: Alex on Dec 30, Pajkel on Jan 1 (the characters' fixed dates). */
export function birthdayOn(date: string): Birthday | null {
  const p = parts(date);
  if (!p) return null;
  if (p.m === 12 && p.d === 30) return 'alex';
  if (p.m === 1 && p.d === 1) return 'pajkel';
  return null;
}

/** The calendar year of a date (0 when invalid). */
export const yearOf = (date: string): number => parts(date)?.y ?? 0;

/** True when the date went from Dec 31 to the next Jan 1: the midnight crossing, spotted while the game stays open. */
export function crossedNewYear(prev: string, now: string): boolean {
  const a = parts(prev);
  const b = parts(now);
  return !!a && !!b && a.m === 12 && a.d === 31 && b.m === 1 && b.d === 1 && b.y === a.y + 1;
}

/**
 * How much snow is falling at `ms` of scene time, 0..1: a slow, deterministic cycle (about 70 s of light snow in every 3 minutes, easing in and
 * out). `heavy` (the weather is rain, which turns to snow in the season) holds it high.
 */
export function snowfall(ms: number, heavy: boolean): number {
  if (heavy) return 1;
  const period = 180_000;
  const t = (((ms + 40_000) % period) + period) % period; // the first minute of a visit is already snowing a little
  const on = 70_000;
  if (t >= on) return 0;
  const ease = 12_000;
  return Math.min(1, t / ease, (on - t) / ease) * 0.55;
}
