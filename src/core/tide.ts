/**
 * The tide of the Sea pier (slice 51a, docs/SEA_PIER.md section 4). Pure, no Phaser. The sea breathes on the game clock: a smooth
 * cycle of two high waters a game day, drifting about 50 game minutes later each day, as in life, so over a week she meets every
 * tide at every hour. Four named states a cycle, a quarter each: rising -> high -> falling -> low. The tide only ever changes the
 * look and (from slice 51b) the odds: nothing is stranded, nothing fails.
 */

export type TideState = 'rising' | 'high' | 'falling' | 'low';

export interface Tide {
  /** 0 (lowest water) .. 1 (highest water). */
  level: number;
  state: TideState;
}

/** The four states in the order they come. */
export const TIDE_STATES: readonly TideState[] = ['rising', 'high', 'falling', 'low'];

/**
 * One tide cycle in game minutes. 12 game hours (720) is the plan; the 25 minutes on top are what makes high water arrive
 * (1440 + 50) / 2 = 745 minutes after the last one, i.e. about 50 minutes later every game day, without the water ever jumping at
 * midnight (a per-day offset on a 720-minute cycle would). Each state lasts a quarter: 186 minutes, a little over 3 game hours.
 */
export const TIDE_CYCLE_MIN = 745;
export const TIDE_STATE_MIN = TIDE_CYCLE_MIN / 4;
/** How much later high water comes every game day (minutes). */
export const TIDE_DAILY_SHIFT_MIN = 2 * TIDE_CYCLE_MIN - 1440;

/** Where in the cycle (0..1) the game clock starts: day 1 at 00:00 is the first minute of the low state (q = 0.75 of the cycle). */
const START_PHASE = 0.75;

/** Phase of the cycle (0..1) at a day and minute: 0 = the start of the rising state. */
export function tidePhase(day: number, minute: number): number {
  const total = (day - 1) * 1440 + minute;
  const q = (total / TIDE_CYCLE_MIN + START_PHASE) % 1;
  return q < 0 ? q + 1 : q;
}

/** The state at a phase: a quarter of the cycle each. */
export function stateAtPhase(q: number): TideState {
  return TIDE_STATES[Math.min(3, Math.floor(q * 4))];
}

/** The water level at a phase: low water in the middle of the low state, high water in the middle of the high state, half way through rising and falling. */
export function levelAtPhase(q: number): number {
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * (q - 0.125));
}

/** The tide at a day (starting at 1) and a minute of the day. */
export function tideAt(day: number, minute: number): Tide {
  const q = tidePhase(day, minute);
  return { level: levelAtPhase(q), state: stateAtPhase(q) };
}

/** Phase used when a state is held (the dev flag ?tide=): rising and falling sit a little either side of half, high and low at their peaks. */
const HOLD_PHASE: Record<TideState, number> = { rising: 0.15, high: 0.375, falling: 0.65, low: 0.875 };

/** A tide held at a state (`?tide=rising|high|falling|low`): its level never moves. */
export function heldTide(state: TideState): Tide {
  return { level: levelAtPhase(HOLD_PHASE[state]), state };
}

export const isTideState = (v: unknown): v is TideState => typeof v === 'string' && (TIDE_STATES as readonly string[]).includes(v);

/** Game minutes from now until the state changes (0 < result <= one state), for a day and minute. */
export function minutesToNextState(day: number, minute: number): number {
  const q = tidePhase(day, minute);
  return (Math.floor(q * 4) + 1 - q * 4) * TIDE_STATE_MIN;
}

/** Is the water coming in (rising or high) or going out? The tide board's arrow. */
export const tideIsIncoming = (state: TideState): boolean => state === 'rising' || state === 'high';
