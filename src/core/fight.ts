import { barResult, isPerfect, newCatchBar, tickCatchBar, type CatchBarState, type FishProfile } from './catchBar';
import type { BarGear } from './gear';
import { inGold, isPerfectLine, newLineFight, tickLineFight, type LineFightState } from './lineFight';
import { luckyBarGear } from './luckyStone';
import type { Rng } from './random';
import { seededRng } from './random';
import { tickTreasure, type TreasureState } from './treasure';

/**
 * The one seam between the two catch styles (slice 28). The fishing session only talks to these three functions, so the fight's style
 * is decided here and nowhere else: "classic" is the vertical catch bar, "line" is the feel-the-line fight (core/lineFight.ts).
 * Both end in the same outcome, which the session turns into the same `fishCaught` / `fishLost` events.
 */
export type CatchStyle = 'classic' | 'line';
export const CATCH_STYLES: readonly CatchStyle[] = ['classic', 'line'];
export const DEFAULT_CATCH_STYLE: CatchStyle = 'line';

/**
 * The state of a running fight. `bar` is the classic bar; in the line style it stays an inert placeholder (only `holding` and
 * `elapsedMs` are kept in step) and `line` carries the fight.
 */
export interface FightState {
  bar: CatchBarState;
  line?: LineFightState;
  /** The lucky stone is on for this fight (slice 33): Classic's sweet zone is 10% bigger, Line's gold band 10% wider (inside `line`). */
  lucky?: boolean;
  /** A chest in this fight (slice 53). Its own state and its own rng: a fight without one is exactly what it always was. */
  treasure?: TreasureState;
}

export type FightOutcome =
  | { kind: 'fighting' }
  | { kind: 'caught'; perfect: boolean; fightMs: number }
  /** `slipped`: the hook came off (a trophy that got away, or the line hung slack too long). `snapped`: the line broke (line style only). */
  | { kind: 'lost'; slipped: boolean; snapped: boolean };

/**
 * Starts a fight. `distanceM` is where the fish was hooked; `speciesId` picks a trophy's signature move (line style). `calmMul` (slice 25c, line style only)
 * scales the calm gaps between surges: the river's current surges a bit more often. Classic ignores it.
 */
export function beginFight(style: CatchStyle, fish: FishProfile, gear: BarGear, rng: Rng, distanceM: number, speciesId?: string, calmMul?: number, lucky = false, treasure?: TreasureState, plain = false): FightState {
  if (style === 'line') {
    const line = newLineFight(rng, distanceM, speciesId, fish, gear, calmMul, lucky, plain);
    return { bar: { ...newCatchBar(fish, gear, seededRng(1)), holding: true }, line, ...(lucky ? { lucky: true } : {}), ...(treasure ? { treasure } : {}) };
  }
  const g = lucky ? luckyBarGear(gear) : gear;
  return { bar: { ...newCatchBar(fish, g, rng), holding: true }, ...(lucky ? { lucky: true } : {}), ...(treasure ? { treasure } : {}) }; // the hooking press is still down
}

/** The thumb went down or up. */
export function holdFight(f: FightState, holding: boolean): FightState {
  return { ...f, bar: { ...f.bar, holding }, ...(f.line ? { line: { ...f.line, holding, ...(holding ? {} : { lean: 0 }) } } : {}) };
}

/** The thumb slid (slice 56): the rod leans, -1..1. Classic has no rod to lean and ignores it. */
export function leanFight(f: FightState, lean: number): FightState {
  return f.line ? { ...f, line: { ...f.line, lean } } : f;
}

/** Advances a fight by `dtMs` with the thumb as it was. */
export function tickFight(f: FightState, dtMs: number, fish: FishProfile, gear: BarGear, rng: Rng): { fight: FightState; outcome: FightOutcome } {
  if (f.line) {
    const line = tickLineFight(f.line, dtMs, f.bar.holding, fish, gear, rng);
    const treasure = f.treasure ? tickTreasure(f.treasure, line.elapsedMs - f.line.elapsedMs, line.elapsedMs, inGold(line)) : undefined;
    const fight: FightState = { bar: { ...f.bar, elapsedMs: line.elapsedMs }, line, ...(f.lucky ? { lucky: true } : {}), ...(treasure ? { treasure } : {}) };
    if (line.result === 'caught') return { fight, outcome: { kind: 'caught', perfect: isPerfectLine(line), fightMs: line.elapsedMs } };
    if (line.result === 'fighting') return { fight, outcome: { kind: 'fighting' } };
    if (line.result === 'escaped') return { fight, outcome: { kind: 'lost', slipped: false, snapped: false } };
    // The hook slipping (slack too long) is a slip, and a trophy keeps its "slips away" loss whichever way the fight went wrong.
    return { fight, outcome: { kind: 'lost', slipped: line.result === 'slipped' || fish.slipAfterMs !== undefined, snapped: line.result === 'snapped' } };
  }
  const used = f.lucky ? luckyBarGear(gear) : gear;
  const bar = tickCatchBar(f.bar, dtMs, f.bar.holding, fish, used, rng);
  // The chest (slice 53): the green zone covering it counts; the fight's rng is never touched.
  const treasure = f.treasure ? tickTreasure(f.treasure, bar.elapsedMs - f.bar.elapsedMs, bar.elapsedMs, Math.abs(f.treasure.pos - bar.zone) <= used.zoneSize / 2) : undefined;
  const fight: FightState = { bar, ...(f.lucky ? { lucky: true } : {}), ...(treasure ? { treasure } : {}) };
  const r = barResult(bar);
  if (r === 'caught') return { fight, outcome: { kind: 'caught', perfect: isPerfect(bar), fightMs: bar.elapsedMs } };
  if (r === 'lost') return { fight, outcome: { kind: 'lost', slipped: bar.slipped, snapped: false } };
  return { fight, outcome: { kind: 'fighting' } };
}
