import { describe, expect, it } from 'vitest';
import type { FishProfile } from './catchBar';
import { STARTER_BAR_GEAR } from './data/barGear';
import { QUIET_LAKE } from './data/locations';
import { RODS } from './data/rods';
import { beginFight, tickFight } from './fight';
import { step, type FishingState, type SessionContext } from './fishingSession';
import type { HookedFish } from './fish';
import { newPlayer } from './inventory';
import { goldBandOf } from './lineFight';
import { LUCKY_TUNING, gainLucky, givesLucky, luckyBarGear, luckyChargesOf, spendLucky } from './luckyStone';
import { seededRng } from './random';
import { normalizeSave } from './save';

const normalizePlayer = (p: unknown) => normalizeSave({ version: 1, player: p, clock: {} }).player;
import { noteSkips } from './skipping';

const DAY = '2026-11-29';
const PERCH: HookedFish = { speciesId: 'perch', lengthCm: 24, weightG: 210 };
const biteState: FishingState = { kind: 'bite', distanceM: 10, zone: 'shallow', hooked: PERCH, windowLeftMs: 1000 };
const EASY: FishProfile = { pattern: 'smooth', difficulty: 0.3 };

describe('the lucky stone charges (slice 33)', () => {
  it('a 5-skip gives 5 charges; fewer skips give none; a new 5 refreshes but never stacks', () => {
    expect(givesLucky(5)).toBe(true);
    expect(givesLucky(4)).toBe(false);
    const four = noteSkips(newPlayer(), 4, DAY);
    expect(four.lucky).toBe(false);
    expect(luckyChargesOf(four.player)).toBe(0);
    const five = noteSkips(newPlayer(), 5, DAY);
    expect(five.lucky).toBe(true);
    expect(luckyChargesOf(five.player)).toBe(5);
    const used = spendLucky(spendLucky(five.player));
    expect(luckyChargesOf(used)).toBe(3);
    const again = noteSkips(used, 5, DAY);
    expect(luckyChargesOf(again.player)).toBe(5);
    expect(luckyChargesOf(gainLucky(gainLucky(newPlayer())))).toBe(LUCKY_TUNING.charges);
  });

  it('spending counts down, drops the key at zero and never goes negative; a 5-skip keeps the best-skips rules', () => {
    let p = gainLucky(newPlayer());
    for (let i = 4; i >= 0; i--) {
      p = spendLucky(p);
      expect(luckyChargesOf(p)).toBe(i);
    }
    expect('luckyStone' in p).toBe(false);
    expect(spendLucky(p)).toBe(p);
    const r = noteSkips(newPlayer(), 5, DAY);
    expect(r.record).toBe(true);
    expect(r.player.skipsBest).toBe(5);
  });

  it('is saved as luckyStone, clamped to 0..5 on load and only written when set', () => {
    expect(luckyChargesOf({ luckyStone: 99 })).toBe(5);
    expect(luckyChargesOf({ luckyStone: -2 })).toBe(0);
    expect(luckyChargesOf({ luckyStone: Number.NaN })).toBe(0);
    expect(normalizePlayer({ ...newPlayer(), luckyStone: 3 }).luckyStone).toBe(3);
    expect(normalizePlayer({ ...newPlayer(), luckyStone: 99 }).luckyStone).toBe(5);
    expect(normalizePlayer({ ...newPlayer(), luckyStone: 3.9 }).luckyStone).toBe(3);
    expect('luckyStone' in normalizePlayer({ ...newPlayer(), luckyStone: 0 })).toBe(false);
    expect('luckyStone' in normalizePlayer({ ...newPlayer(), luckyStone: -1 })).toBe(false);
    expect('luckyStone' in normalizePlayer({ ...newPlayer(), luckyStone: 'x' as unknown as number })).toBe(false);
    expect('luckyStone' in normalizePlayer(newPlayer())).toBe(false);
  });
});

describe('what the charm does to a fight', () => {
  it('Line: the gold band is 10% wider around the same centre, trophies included', () => {
    for (const f of [{ difficulty: 0.1 }, { difficulty: 0.6 }, { difficulty: 0.9, slipAfterMs: 5000 }]) {
      const [lo, hi] = goldBandOf(f);
      const [llo, lhi] = goldBandOf(f, undefined, true);
      expect(lhi - llo).toBeCloseTo((hi - lo) * 1.1, 6);
      expect((llo + lhi) / 2).toBeCloseTo((lo + hi) / 2, 6);
    }
  });

  it('Line: the fight carries the flag and keeps the wider band every tick', () => {
    const f = beginFight('line', EASY, STARTER_BAR_GEAR, seededRng(1), 10, 'perch', undefined, true);
    expect(f.lucky).toBe(true);
    const plain = beginFight('line', EASY, STARTER_BAR_GEAR, seededRng(1), 10, 'perch');
    expect(plain.lucky).toBeUndefined();
    expect(f.line!.goldHi - f.line!.goldLo).toBeCloseTo((plain.line!.goldHi - plain.line!.goldLo) * 1.1, 6);
    const t = tickFight(f, 200, EASY, STARTER_BAR_GEAR, seededRng(2)).fight;
    expect(t.line!.goldHi - t.line!.goldLo).toBeCloseTo((plain.line!.goldHi - plain.line!.goldLo) * 1.1, 6);
    expect(t.lucky).toBe(true);
  });

  it('Classic: the sweet zone is 10% bigger (capped at the whole bar) and the fight keeps the flag', () => {
    expect(luckyBarGear(STARTER_BAR_GEAR).zoneSize).toBeCloseTo(STARTER_BAR_GEAR.zoneSize * 1.1, 6);
    expect(luckyBarGear({ ...STARTER_BAR_GEAR, zoneSize: 0.98 }).zoneSize).toBe(1);
    const f = beginFight('classic', EASY, STARTER_BAR_GEAR, seededRng(1), 10, 'perch', undefined, true);
    expect(f.lucky).toBe(true);
    expect(f.bar.zone).toBeCloseTo((STARTER_BAR_GEAR.zoneSize * 1.1) / 2, 6);
    expect(tickFight(f, 100, EASY, STARTER_BAR_GEAR, seededRng(2)).fight.lucky).toBe(true);
  });
});

describe('the session spends the charm when a fish is hooked', () => {
  const ctx = (lucky: boolean | undefined, style: 'line' | 'classic' = 'line'): SessionContext => ({
    location: QUIET_LAKE,
    rod: RODS[0],
    barGear: STARTER_BAR_GEAR,
    rng: seededRng(1),
    timeOfDay: () => 'day',
    catchStyle: () => style,
    fishOverride: EASY,
    ...(lucky === undefined ? {} : { lucky: () => lucky }),
  });

  it('the hooked event says lucky and the fight carries it, in both styles', () => {
    for (const style of ['line', 'classic'] as const) {
      const r = step(biteState, { type: 'press' }, ctx(true, style));
      expect(r.events).toEqual([{ type: 'hooked', zone: 'shallow', lucky: true }]);
      expect(r.state.kind === 'fighting' && r.state.lucky).toBe(true);
    }
  });

  it('without the charm (or with no hook for it) the event is the plain one', () => {
    expect(step(biteState, { type: 'press' }, ctx(false)).events).toEqual([{ type: 'hooked', zone: 'shallow' }]);
    expect(step(biteState, { type: 'press' }, ctx(undefined)).events).toEqual([{ type: 'hooked', zone: 'shallow' }]);
  });
});
