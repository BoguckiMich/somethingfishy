import { describe, expect, it } from 'vitest';
import { SAVE_LIMITS, clampInt, normalizeSave } from './save';

const player = (extra: Record<string, unknown>) => normalizeSave({ version: 1, player: extra, clock: { day: 1, minute: 600 } });

describe('bounded save numbers (slice 38)', () => {
  it('clampInt handles every kind of junk', () => {
    expect(clampInt(5.9, 0, 10, 1)).toBe(5);
    expect(clampInt(-3, 0, 10, 1)).toBe(0);
    expect(clampInt(Infinity, 0, 10, 1)).toBe(1);
    expect(clampInt(-Infinity, 0, 10, 1)).toBe(1);
    expect(clampInt(NaN, 0, 10, 1)).toBe(1);
    expect(clampInt('7', 0, 10, 1)).toBe(1);
    expect(clampInt(undefined, 0, 10, 1)).toBe(1);
    expect(clampInt(1e300, 0, 10, 1)).toBe(10);
  });

  it('caps coins and worms, and floors negatives at zero', () => {
    expect(player({ coins: 1e15, worms: 1e15 }).player).toMatchObject({ coins: SAVE_LIMITS.coins, worms: SAVE_LIMITS.worms });
    expect(player({ coins: -50, worms: -1 }).player).toMatchObject({ coins: 0, worms: 0 });
  });

  it('never lets NaN, Infinity or strings through the purse', () => {
    for (const bad of [NaN, Infinity, -Infinity, 'lots', null, {}, [], true]) {
      const p = player({ coins: bad, worms: bad }).player;
      expect(Number.isFinite(p.coins) && p.coins >= 0).toBe(true);
      expect(Number.isFinite(p.worms) && p.worms >= 0).toBe(true);
    }
  });

  it('uses the new-game purse when the fields are missing', () => {
    const p = player({}).player;
    expect(p.coins).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(p.coins)).toBe(true);
    expect(Number.isInteger(p.worms)).toBe(true);
  });

  it('bounds bait and lure counts, lucky charges, fetch rounds and the day counter', () => {
    const s = normalizeSave({
      version: 1,
      player: { baits: { corn: 1e12, maggots: -4, strip: NaN }, lures: { spinner: Infinity, wobbler: 1e12 }, luckyStone: 1e9, fetchRounds: 1e15, napAt: 1e300 },
      clock: { day: 1e12, minute: NaN },
    });
    expect(s.player.baits?.corn).toBe(9999);
    expect(s.player.baits?.maggots).toBeUndefined();
    expect(s.player.baits?.strip).toBeUndefined();
    expect(s.player.lures?.spinner).toBeUndefined();
    expect(s.player.lures?.wobbler).toBe(9999);
    expect(s.player.luckyStone).toBe(5);
    expect(s.player.fetchRounds).toBe(SAVE_LIMITS.counter);
    expect(s.player.napAt).toBeLessThanOrEqual(8.64e15);
    expect(s.clock.day).toBe(SAVE_LIMITS.day);
    expect(Number.isFinite(s.clock.minute)).toBe(true);
  });

  it('floors a negative or junk day at 1', () => {
    expect(normalizeSave({ version: 1, player: {}, clock: { day: -5, minute: 1 } }).clock.day).toBe(1);
    expect(normalizeSave({ version: 1, player: {}, clock: { day: 'x', minute: 1 } }).clock.day).toBe(1);
  });

  it('bounds fish in the bag and the log', () => {
    const s = normalizeSave({
      version: 1,
      player: {
        bag: [{ speciesId: 'perch', lengthCm: 1e9, weightG: 1e12, price: 1e15 }, { speciesId: 'perch', lengthCm: Infinity, weightG: 5, price: 1 }],
        log: { perch: { count: 1e12, bestLengthCm: 1e9, bestWeightG: 1e12 } },
      },
    });
    expect(s.player.bag).toHaveLength(1);
    expect(s.player.bag[0]).toMatchObject({ lengthCm: SAVE_LIMITS.bagLength, weightG: SAVE_LIMITS.bagWeight, price: SAVE_LIMITS.bagPrice });
    expect(s.player.log.perch).toMatchObject({ count: SAVE_LIMITS.counter, bestLengthCm: SAVE_LIMITS.bagLength, bestWeightG: SAVE_LIMITS.bagWeight });
  });

  it('survives a save that is not an object at all', () => {
    for (const junk of [null, 5, 'x', [], undefined]) {
      const s = normalizeSave(junk);
      expect(Number.isFinite(s.player.coins)).toBe(true);
    }
  });
});
