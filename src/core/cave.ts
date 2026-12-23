import { addBait, baitCount, type PlayerState } from './inventory';
import { CAVE_ID, FIRSTBORN, GLOW_PICK } from './data/cave';
import { timeOfDay, type GameClock } from './clock';
import { finaleSeen, storyOf } from './story/story';

/** The Underground lake's rules (slice 61, pure). Nothing of the cave exists for her until the finale (S5) has been seen. */

const MINUTES_PER_DAY = 24 * 60;

/** Is the way down open? Only after the finale: this is the one gate, so the cave never shows (and never spoils) before it. */
export const caveOpen = (p: PlayerState): boolean => finaleSeen(storyOf(p));

/** Does she know of the cave (the log page)? Open, and she has been down (or stands there). */
export const caveKnown = (p: PlayerState): boolean => caveOpen(p) && (p.place === CAVE_ID || (p.seen ?? []).includes(CAVE_SEEN));

/** The seen-flag set the first time she is down there. */
export const CAVE_SEEN = 'caveBeen';

/** The night a moment belongs to: a night runs over midnight, so the small hours count for the evening before. */
export function nightOf(clock: GameClock): number {
  const m = ((clock.minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m < MINUTES_PER_DAY / 2 ? clock.day - 1 : clock.day;
}

/** Has the Firstborn already risen this night (a missed hook counts too)? */
export const firstbornSpent = (p: PlayerState, clock: GameClock): boolean => p.firstbornNight === nightOf(clock);

/** Remembers that it bit tonight, so reloading gives no second one. */
export const spendFirstborn = (p: PlayerState, clock: GameClock): PlayerState => ({ ...p, firstbornNight: nightOf(clock) });

/** Can the Firstborn bite for a bobber that landed in band `bandId` at `distanceM` when the clock shows `minute`, with `baitId` on the hook? */
export function firstbornCanSpawn(bandId: string | undefined, distanceM: number, minute: number, baitId: string | undefined, spent: boolean): boolean {
  return !spent && bandId === FIRSTBORN.bandId && distanceM >= FIRSTBORN.minDistanceM && baitId === FIRSTBORN.baitId && timeOfDay(((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY) === 'night';
}

/** What a tap on the glowing mushrooms can do: `give` bait, or nothing (`enough` on her, or already picked `tonight`). */
export function glowPickState(p: PlayerState, clock: GameClock): 'give' | 'enough' | 'tonight' {
  if (p.glowNight === nightOf(clock)) return 'tonight';
  return baitCount(p, FIRSTBORN.baitId) >= GLOW_PICK.below ? 'enough' : 'give';
}

/** Picks the glow bait (only when `glowPickState` says `give`; otherwise the player is returned as is). */
export function pickGlow(p: PlayerState, clock: GameClock): PlayerState {
  if (glowPickState(p, clock) !== 'give') return p;
  return { ...addBait(p, FIRSTBORN.baitId, GLOW_PICK.give), glowNight: nightOf(clock) };
}
