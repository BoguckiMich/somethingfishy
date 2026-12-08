import type { PlayerState } from '../inventory';
import { birthdayOn, crossedNewYear, isNewYearsDay, yearOf, type Birthday } from './season';
import { christmasOf, giveItem } from './state';

/**
 * The season's one-off moments (slice 48): the birthday surprise and the New Year fireworks. Pure rules over the saved state and the real date;
 * the scene decides WHEN to play them (idle, no fight) and calls `mark*` once it has.
 */

const keyOf = (who: Birthday, year: number): string => `${who}-${year}`;

/** Whose birthday surprise is due today (the real date), if it was not played yet this year. */
export function birthdayDue(p: Pick<PlayerState, 'xmas'>, today: string): Birthday | null {
  const who = birthdayOn(today);
  if (!who) return null;
  return christmasOf(p).birthdays.includes(keyOf(who, yearOf(today))) ? null : who;
}

/** The surprise was played: it is not played again this year, and the birthday person keeps a party hat (not worn: it is in the wardrobe). */
export function markBirthday(p: PlayerState, who: Birthday, today: string): PlayerState {
  const s = christmasOf(p);
  const key = keyOf(who, yearOf(today));
  const given = giveItem(p, who === 'alex' ? 'partyAlex' : 'partyPajkel');
  const gs = christmasOf(given);
  // The new hat goes in the wardrobe, switched off: the party hats of the day itself are put on by the scene.
  const worn = gs.worn.filter((id) => id !== (who === 'alex' ? 'partyAlex' : 'partyPajkel'));
  return { ...given, xmas: { ...gs, worn, birthdays: s.birthdays.includes(key) ? gs.birthdays : [...gs.birthdays, key].slice(-12) } };
}

export type FireworksKind = 'midnight' | 'burst';

/**
 * Fireworks to play now. `prev` is the date the game last saw (null at the start of a session); `today` the date now.
 *  - 'midnight': the game was open when the date turned from Dec 31 to Jan 1 (the real midnight), whether or not they were seen this year;
 *  - 'burst': the first time it is opened on Jan 1 (a small burst) when that year's fireworks were not seen yet.
 */
export function fireworksDue(p: Pick<PlayerState, 'xmas'>, prev: string | null, today: string): FireworksKind | null {
  if (prev !== null && crossedNewYear(prev, today)) return 'midnight';
  if (isNewYearsDay(today) && christmasOf(p).fireworks < yearOf(today)) return 'burst';
  return null;
}

/** The fireworks were seen this year. */
export function markFireworks(p: PlayerState, today: string): PlayerState {
  const s = christmasOf(p);
  const year = yearOf(today);
  return s.fireworks >= year ? p : { ...p, xmas: { ...s, fireworks: year } };
}
