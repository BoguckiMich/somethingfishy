import { describe, expect, it } from 'vitest';
import { newPlayer, type PlayerState } from './inventory';
import { addDays } from './daily/dates';
import { ensureFind, eligibleFinds, FINDS, findDef, normalizeMorningFind, openFind, pickFind, putFindDown, takeFind, treasureCount } from './morningFind';
import { normalizeSave } from './save';

const fisher = (): PlayerState => ({ ...newPlayer(), log: { roach: { count: 1, bestLengthCm: 20, bestWeightG: 90 } } });
const DAY = '2026-10-10';

describe("Bestia's morning find", () => {
  it('has about sixteen things, each id once, rewards small next to a daily quest', () => {
    expect(FINDS.length).toBe(16);
    expect(new Set(FINDS.map((f) => f.id)).size).toBe(16);
    for (const f of FINDS) {
      expect(findDef(f.id)?.coins ?? 0).toBeLessThanOrEqual(12);
      expect(findDef(f.id)?.worms ?? 0).toBeLessThanOrEqual(3);
    }
  });

  it('keeps winter and place things for their time and place', () => {
    const summer = eligibleFinds(false, ['quiet-lake']).map((f) => f.id);
    expect(summer).not.toContain('snowball');
    expect(summer).not.toContain('shell');
    expect(eligibleFinds(true, ['quiet-lake']).map((f) => f.id)).toContain('snowball');
    expect(eligibleFinds(false, ['quiet-lake', 'sea-pier']).map((f) => f.id)).toContain('shell');
    for (let i = 0; i < 300; i++) expect(summer).toContain(pickFind(addDays(DAY, i), {}, false, ['quiet-lake']));
  });

  it('leans to things not yet on the shelf', () => {
    const found = Object.fromEntries(FINDS.filter((f) => f.id !== 'boot').map((f) => [f.id, DAY]));
    let boots = 0;
    for (let i = 0; i < 400; i++) if (pickFind(addDays(DAY, i), found, false, ['quiet-lake']) === 'boot') boots++;
    expect(boots).toBeGreaterThan(400 / 11 * 2);
  });

  it('waits for a first fish, then rolls once a date and never for an earlier one', () => {
    expect(ensureFind(newPlayer(), DAY, false, ['quiet-lake']).morningFind).toBeUndefined();
    const a = ensureFind(fisher(), DAY, false, ['quiet-lake']);
    expect(a.morningFind?.date).toBe(DAY);
    expect(ensureFind(a, DAY, false, ['quiet-lake'])).toBe(a);
    expect(ensureFind(a, addDays(DAY, -3), false, ['quiet-lake'])).toBe(a);
    expect(ensureFind(a, addDays(DAY, 5), false, ['quiet-lake']).morningFind?.date).toBe(addDays(DAY, 5));
  });

  it('pays and shelves once, however the clock moves', () => {
    const p: PlayerState = { ...fisher(), coins: 10, morningFind: { date: DAY, id: 'purse' } };
    const down = putFindDown(p);
    expect(openFind(down)?.down).toBe(true);
    const got = takeFind(down, DAY)!;
    expect(got.first).toBe(true);
    expect(got.player.coins).toBe(22);
    expect(got.player.treasures).toEqual({ purse: DAY });
    expect(takeFind(got.player, DAY)).toBeNull();
    expect(ensureFind(got.player, addDays(DAY, -1), false, ['quiet-lake'])).toBe(got.player);
    const again = takeFind({ ...got.player, morningFind: { date: addDays(DAY, 1), id: 'purse' } }, addDays(DAY, 1))!;
    expect(again.first).toBe(false);
    expect(again.player.treasures).toEqual({ purse: DAY });
    expect(treasureCount(again.player)).toBe(1);
  });

  it('gives worms', () => {
    const p: PlayerState = { ...fisher(), worms: 2, morningFind: { date: DAY, id: 'worms' } };
    expect(takeFind(p, DAY)!.player.worms).toBe(5);
  });

  it('cleans up a saved find and shelf; old saves have neither', () => {
    expect(normalizeMorningFind({})).toEqual({});
    expect(normalizeMorningFind({ morningFind: { date: 'x', id: 'boot' }, treasures: { boot: 'x', dragon: DAY } })).toEqual({});
    expect(normalizeMorningFind({ morningFind: { date: DAY, id: 'boot', taken: true, down: 1 }, treasures: { boot: DAY, x: 1 } })).toEqual({ morningFind: { date: DAY, id: 'boot', taken: true }, treasures: { boot: DAY } });
    const saved = normalizeSave({ version: 1, player: { ...fisher(), morningFind: { date: DAY, id: 'sock' } }, clock: { day: 1, minute: 600 } });
    expect(saved.player.morningFind).toEqual({ date: DAY, id: 'sock' });
  });
});
