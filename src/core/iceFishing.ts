import type { TimeOfDay } from './clock';
import { depthBandOf, FROSTJAW, ICE_FISH, ICE_HOLES, ICE_TUNING as T } from './data/ice';
import type { Rng } from './random';
import { randRange } from './random';

/**
 * The wait at an ice hole (slice 60), pure: the thumb lets the line down by holding and jigs it with short taps. Nothing here reels:
 * pulling the line up is a separate input of the session. Doing nothing still gets a bite, only later.
 */
export interface JigState {
  /** Which of `ICE_HOLES`. */
  hole: number;
  /** 0 = just under the ice, 1 = on the bottom. */
  depth: number;
  holding: boolean;
  /** How long the current press has lasted. */
  heldMs: number;
  /** The press that chose the hole: letting go of it quickly is not a jig. */
  fresh: boolean;
  /** Time since the last jig tap. */
  sinceTapMs: number;
  /** 0..1: how interested the fish are. */
  interest: number;
  /** Frightened fish: ms left. */
  spookMs: number;
  /** Waiting done (ms at rate 1) and needed. */
  waitedMs: number;
  biteMs: number;
  nibbled: boolean;
}

export const newJig = (hole: number, rng: Rng): JigState => ({
  hole: Math.min(ICE_HOLES.length - 1, Math.max(0, Math.floor(hole))),
  depth: 0, holding: true, heldMs: 0, fresh: true, sinceTapMs: 1e9, interest: 0, spookMs: 0, waitedMs: 0, biteMs: randRange(rng, ...T.biteMs), nibbled: false,
});

export const pressJig = (j: JigState): JigState => (j.holding ? j : { ...j, holding: true, heldMs: 0 });

/** Is the line being let down right now? */
export const lowering = (j: Pick<JigState, 'holding' | 'heldMs' | 'depth'>): boolean => j.holding && j.heldMs >= T.tapMs && j.depth < 1;

/** The thumb came up: a short press is a jig tap (not the one that chose the hole, and not one the browser took away). */
export function releaseJig(j: JigState, cancelled = false): JigState {
  if (!j.holding) return j;
  const up = { ...j, holding: false, fresh: false, heldMs: 0 };
  if (cancelled || j.fresh || j.heldMs >= T.tapMs) return up;
  const gap = j.sinceTapMs;
  if (gap < T.franticMs) return { ...up, sinceTapMs: 0, interest: Math.max(0, j.interest - T.franticLoss), spookMs: T.spookMs };
  return { ...up, sinceTapMs: 0, interest: Math.min(1, j.interest + (gap <= T.gentleMs ? T.gentleGain : T.loneGain)) };
}

/** How fast the wait runs at this moment (0 while the line is being let down). */
export function jigRate(j: JigState): number {
  if (lowering(j)) return 0;
  return (1 + T.interestBoost * j.interest) * (j.spookMs > 0 ? T.spookMul : 1);
}

export interface JigTick {
  jig: JigState;
  nibble: boolean;
  bite: boolean;
}

export function tickJig(j: JigState, dtMs: number): JigTick {
  const next: JigState = {
    ...j,
    heldMs: j.holding ? j.heldMs + dtMs : 0,
    sinceTapMs: j.sinceTapMs + dtMs,
    interest: Math.max(0, j.interest - (T.interestFadePerS * dtMs) / 1000),
    spookMs: Math.max(0, j.spookMs - dtMs),
  };
  if (lowering(next)) next.depth = Math.min(1, next.depth + (T.lowerPerS * dtMs) / 1000);
  next.waitedMs = j.waitedMs + dtMs * jigRate(next);
  const bite = next.waitedMs >= next.biteMs;
  const nibble = !bite && !next.nibbled && next.waitedMs >= next.biteMs * T.nibbleAt;
  if (nibble) next.nibbled = true;
  return { jig: next, nibble, bite };
}

/** Are the Frostjaw's conditions met for a bite at this moment? */
export const frostjawCanBite = (j: Pick<JigState, 'depth' | 'interest'>, time: TimeOfDay): boolean =>
  FROSTJAW.times.includes(time) && depthBandOf(j.depth) === FROSTJAW.band && j.interest >= FROSTJAW.minInterest;

/** Who took the bait: the Frostjaw by its own rule, else by depth and time of day. */
export function rollIceSpecies(j: Pick<JigState, 'depth' | 'interest'>, time: TimeOfDay, rng: Rng): string {
  if (frostjawCanBite(j, time) && rng() < FROSTJAW.chance) return FROSTJAW.speciesId;
  const pool = ICE_FISH[depthBandOf(j.depth)].filter((f) => (f.w[time] ?? 0) > 0);
  let roll = rng() * pool.reduce((sum, f) => sum + f.w[time]!, 0);
  for (const f of pool) {
    roll -= f.w[time]!;
    if (roll < 0) return f.id;
  }
  return pool[pool.length - 1].id;
}
