import { describe, expect, it } from 'vitest';
import { heldTide, isTideState, levelAtPhase, minutesToNextState, stateAtPhase, tideAt, tideIsIncoming, tidePhase, TIDE_CYCLE_MIN, TIDE_DAILY_SHIFT_MIN, TIDE_STATE_MIN, type TideState } from './tide';

const stateAtTotal = (total: number): TideState => tideAt(Math.floor(total / 1440) + 1, total % 1440).state;

describe('tide', () => {
  it('level is always between 0 and 1, every few minutes of a fortnight', () => {
    for (let total = 0; total < 14 * 1440; total += 7) {
      const { level } = tideAt(Math.floor(total / 1440) + 1, total % 1440);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
    }
  });

  it('the cycle is 12 game hours plus 25 minutes: high water comes about 50 minutes later each day', () => {
    expect(TIDE_CYCLE_MIN).toBe(745);
    expect(TIDE_DAILY_SHIFT_MIN).toBe(50);
    // The first high water of day 1 and of day 2: 50 minutes apart.
    const peak = (day: number): number => {
      let best = 0;
      for (let m = 0; m < 740; m++) if (tideAt(day, m).level > tideAt(day, best).level) best = m;
      return best;
    };
    const d = peak(2) - peak(1);
    expect(d).toBeGreaterThanOrEqual(48);
    expect(d).toBeLessThanOrEqual(52);
  });

  it('two high waters a game day, never a jump in the water', () => {
    let peaks = 0;
    let prev = tideAt(1, 0).level;
    let up = tideAt(1, 1).level > prev;
    for (let m = 1; m < 10 * 1440; m++) {
      const l = tideAt(1 + Math.floor(m / 1440), m % 1440).level;
      expect(Math.abs(l - prev)).toBeLessThan(0.01);
      if (up && l < prev) peaks++;
      up = l >= prev;
      prev = l;
    }
    // 10 days = 19.3 cycles of 745 minutes: 19 or 20 high waters.
    expect(peaks).toBeGreaterThanOrEqual(19);
    expect(peaks).toBeLessThanOrEqual(20);
  });

  it('the states come in order rising, high, falling, low, a little over 3 game hours each', () => {
    const seen: TideState[] = [];
    const runs: Record<string, number> = {};
    for (let total = 0; total < TIDE_CYCLE_MIN * 2; total++) {
      const s = stateAtTotal(total);
      if (seen[seen.length - 1] !== s) seen.push(s);
      runs[s] = (runs[s] ?? 0) + 1;
    }
    expect(seen.slice(0, 5)).toEqual(['low', 'rising', 'high', 'falling', 'low']);
    expect(TIDE_STATE_MIN).toBeCloseTo(186.25, 2);
    expect(runs.rising).toBeGreaterThanOrEqual(2 * 186 - 2);
    expect(runs.high).toBeGreaterThanOrEqual(2 * 186 - 2);
  });

  it('the water is high in the middle of the high state, low in the middle of the low state', () => {
    expect(levelAtPhase(0.375)).toBeCloseTo(1, 6);
    expect(levelAtPhase(0.875)).toBeCloseTo(0, 6);
    expect(levelAtPhase(0.125)).toBeCloseTo(0.5, 6);
    expect(levelAtPhase(0.625)).toBeCloseTo(0.5, 6);
    expect(stateAtPhase(0.375)).toBe('high');
    expect(stateAtPhase(0.875)).toBe('low');
    expect(stateAtPhase(0.999)).toBe('low');
    expect(stateAtPhase(0)).toBe('rising');
  });

  it('rising really rises and falling really falls', () => {
    for (let q = 0.01; q < 0.24; q += 0.02) expect(levelAtPhase(q + 0.01)).toBeGreaterThan(levelAtPhase(q));
    for (let q = 0.51; q < 0.74; q += 0.02) expect(levelAtPhase(q + 0.01)).toBeLessThan(levelAtPhase(q));
  });

  it('never jumps at midnight', () => {
    for (let day = 1; day < 20; day++) {
      expect(Math.abs(tideAt(day + 1, 0).level - tideAt(day, 1439.5).level)).toBeLessThan(0.01);
    }
  });

  it('over a few weeks she meets every state at every hour of the day', () => {
    for (let hour = 0; hour < 24; hour++) {
      const states = new Set<TideState>();
      for (let day = 1; day <= 40; day++) states.add(tideAt(day, hour * 60).state);
      expect(states.size).toBe(4);
    }
  });

  it('is a pure function of the day and the minute', () => {
    expect(tideAt(5, 600)).toEqual(tideAt(5, 600));
    expect(tidePhase(1, 0)).toBeCloseTo(0.75, 9);
    expect(tidePhase(1, TIDE_CYCLE_MIN)).toBeCloseTo(0.75, 9);
  });

  it('a held tide keeps its state and a fixed level', () => {
    for (const s of ['rising', 'high', 'falling', 'low'] as const) expect(heldTide(s).state).toBe(s);
    expect(heldTide('high').level).toBeGreaterThan(0.95);
    expect(heldTide('low').level).toBeLessThan(0.05);
    expect(heldTide('rising').level).toBeGreaterThan(0.45);
    expect(heldTide('rising').level).toBeLessThan(0.7);
    expect(heldTide('falling').level).toBeGreaterThan(0.3);
    expect(heldTide('falling').level).toBeLessThan(0.55);
  });

  it('knows the minutes to the next state', () => {
    for (let total = 0; total < 3000; total += 37) {
      const day = Math.floor(total / 1440) + 1;
      const left = minutesToNextState(day, total % 1440);
      expect(left).toBeGreaterThan(0);
      expect(left).toBeLessThanOrEqual(TIDE_STATE_MIN + 1e-6);
      expect(stateAtTotal(total + left + 0.5)).not.toBe(stateAtTotal(total));
      expect(stateAtTotal(total + left - 0.5)).toBe(stateAtTotal(total));
    }
  });

  it('the water comes in while rising and high', () => {
    expect(tideIsIncoming('rising')).toBe(true);
    expect(tideIsIncoming('high')).toBe(true);
    expect(tideIsIncoming('falling')).toBe(false);
    expect(tideIsIncoming('low')).toBe(false);
  });

  it('recognises a state word', () => {
    expect(isTideState('rising')).toBe(true);
    expect(isTideState('flood')).toBe(false);
    expect(isTideState(undefined)).toBe(false);
  });
});
