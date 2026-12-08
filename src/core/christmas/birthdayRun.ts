import type { Birthday } from './season';

/**
 * The birthday surprise as a small timeline (slice 48). Pure: the scene feeds it time and one tap, it says which beats happen.
 *   arrive  the cake is carried in and the greeting is said
 *   wait    the candles flicker until a tap blows them out (they go out by themselves after a minute, so it never hangs)
 *   blown   the candles are out: confetti, party hats for everybody, "make a wish"
 *   cake    the first slice goes to Bestia, who is very happy about it
 *   leave   the cake goes away; then done
 */
export type BdayPhase = 'arrive' | 'wait' | 'blown' | 'cake' | 'leave' | 'done';

export const BDAY = {
  arriveMs: 1800,
  waitMaxMs: 60_000,
  blownMs: 1600,
  cakeMs: 7000,
  leaveMs: 1000,
} as const;

/** What happens at a beat: the scene plays the sound, says the line, throws the confetti. */
export type BdayBeat = 'hello' | 'hint' | 'blow' | 'wish' | 'slice' | 'leave' | 'done';

export interface BdayRun {
  who: Birthday;
  phase: BdayPhase;
  /** Ms in the current phase. */
  ms: number;
}

export const startBirthday = (who: Birthday): { run: BdayRun; beats: BdayBeat[] } => ({ run: { who, phase: 'arrive', ms: 0 }, beats: ['hello'] });

/** The phase after this one, and how long this one lasts (null = until something happens). */
const NEXT: Record<Exclude<BdayPhase, 'done'>, { to: BdayPhase; after: number; beats: BdayBeat[] }> = {
  arrive: { to: 'wait', after: BDAY.arriveMs, beats: ['hint'] },
  wait: { to: 'blown', after: BDAY.waitMaxMs, beats: ['blow'] },
  blown: { to: 'cake', after: BDAY.blownMs, beats: ['slice'] },
  cake: { to: 'leave', after: BDAY.cakeMs, beats: ['leave'] },
  leave: { to: 'done', after: BDAY.leaveMs, beats: ['done'] },
};

/** Advances the timeline by `dtMs`; returns the new state and the beats that happened (in order). */
export function tickBirthday(run: BdayRun, dtMs: number): { run: BdayRun; beats: BdayBeat[] } {
  if (run.phase === 'done') return { run, beats: [] };
  let cur: BdayRun = { ...run, ms: run.ms + Math.max(0, dtMs) };
  const beats: BdayBeat[] = [];
  for (;;) {
    if (cur.phase === 'done') break;
    const n = NEXT[cur.phase];
    if (cur.ms < n.after) break;
    beats.push(...n.beats);
    if (n.to === 'blown') beats.push('wish');
    cur = { who: cur.who, phase: n.to, ms: cur.ms - n.after };
  }
  return { run: cur, beats };
}

/** A tap while the candles burn: they go out. Anything else changes nothing. */
export function blowOut(run: BdayRun): { run: BdayRun; beats: BdayBeat[] } {
  if (run.phase !== 'wait') return { run, beats: [] };
  return { run: { who: run.who, phase: 'blown', ms: 0 }, beats: ['blow', 'wish'] };
}

/** The candles are lit in these phases. */
export const candlesLit = (run: BdayRun): boolean => run.phase === 'arrive' || run.phase === 'wait';

/** Is the cake showing at all? */
export const cakeShows = (run: BdayRun): boolean => run.phase !== 'done';
