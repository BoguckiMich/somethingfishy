import { describe, expect, it } from 'vitest';
import { addDays } from './daily/dates';
import { speciesById } from './data/fish';
import { ANGLERS, anglerBest, CLOSE_AT, DERBY, derbyCatch, derbyOptions, ensureDerby, forceDerby, normalizeDerby, settleDerby, standings, weekendOf } from './derby';
import { rollLength, weightG } from './fish';
import { newPlayer, type PlayerState } from './inventory';
import { seededRng } from './random';
import { normalizeSave } from './save';

const SAT = '2026-10-10';
const SUN = '2026-10-11';
const caught = { count: 1, bestLengthCm: 20, bestWeightG: 90 };
const fisher = (): PlayerState => ({ ...newPlayer(), log: Object.fromEntries(['roach', 'rudd', 'bleak', 'crucian', 'perch'].map((id) => [id, caught])) });
const roll = (p: PlayerState, today = SAT, hour = 9) => ensureDerby(p, today, hour, ['quiet-lake'], 14);
const fish = (speciesId: string, g: number) => ({ speciesId, lengthCm: 20, weightG: g });

describe('the weekend derby', () => {
  it('runs only Saturday and Sunday, one ordinary reachable species all weekend', () => {
    expect(weekendOf('2026-10-09')).toBeNull();
    expect(weekendOf(SAT)).toBe(SAT);
    expect(weekendOf(SUN)).toBe(SAT);
    expect(derbyOptions(fisher(), ['quiet-lake', 'frozen-pond'], 14)).toEqual(['bleak', 'crucian', 'roach', 'rudd']);
    const p = roll(fisher());
    expect(p.derby?.week).toBe(SAT);
    expect(roll(p, SUN)).toBe(p);
    expect(roll(fisher(), SUN).derby).toEqual(p.derby);
  });

  it('waits for a few species in the log', () => {
    expect(roll({ ...newPlayer(), log: { roach: caught } }).derby).toBeUndefined();
  });

  it('counts only the best of its species, while open, away from side places', () => {
    const p = roll(fisher());
    const id = p.derby!.speciesId;
    const a = derbyCatch(p, fish(id, 100), SAT, 10, 'quiet-lake');
    expect(a.derby?.best?.weightG).toBe(100);
    expect(derbyCatch(a, fish(id, 90), SAT, 11, 'quiet-lake')).toBe(a);
    expect(derbyCatch(a, fish(id, 500), SUN, DERBY.closeHour, 'quiet-lake')).toBe(a);
    expect(derbyCatch(a, fish(id, 500), '2026-10-09', 12, 'quiet-lake')).toBe(a);
    expect(derbyCatch(a, fish(id, 500), SAT, 11, 'frozen-pond')).toBe(a);
    expect(derbyCatch(a, fish('pike', 9000), SAT, 11, 'quiet-lake')).toBe(a);
  });

  it('shows the anglers bit by bit, the same every time', () => {
    for (const a of ANGLERS) {
      expect(anglerBest(SAT, 'roach', a.id, 0)).toBeNull();
      let last = 0;
      for (let h = 0; h <= CLOSE_AT; h++) {
        const g = anglerBest(SAT, 'roach', a.id, h)?.weightG ?? 0;
        expect(g).toBeGreaterThanOrEqual(last);
        last = g;
      }
      expect(last).toBeGreaterThan(0);
      expect(anglerBest(SAT, 'roach', a.id, CLOSE_AT)).toEqual(anglerBest(SAT, 'roach', a.id, CLOSE_AT));
    }
  });

  it('pays once after the close and keeps a ribbon, whatever the clock does', () => {
    const p = derbyCatch(roll(fisher()), fish(roll(fisher()).derby!.speciesId, 999999), SAT, 10, 'quiet-lake');
    expect(settleDerby(p, SUN, DERBY.closeHour - 1).result).toBeUndefined();
    const done = settleDerby(p, SUN, DERBY.closeHour);
    expect(done.result?.place).toBe(1);
    expect(done.player.coins).toBe(p.coins + DERBY.coins[0]);
    expect(done.player.ribbons).toEqual([{ week: SAT, speciesId: p.derby!.speciesId, place: 1 }]);
    expect(settleDerby(done.player, addDays(SUN, 3), 9).result).toBeUndefined();
    // Back to Saturday: no new roll, no second payment.
    expect(roll(done.player)).toBe(done.player);
    expect(roll(done.player, addDays(SAT, -7))).toBe(done.player);
    // Next weekend rolls again.
    expect(roll(done.player, addDays(SAT, 7)).derby?.week).toBe(addDays(SAT, 7));
  });

  it('gives nothing for a weekend she did not enter, and keeps an entered one until it is settled', () => {
    const p = roll(fisher());
    const quiet = settleDerby(p, addDays(SAT, 3), 9);
    expect(quiet.result).toBeUndefined();
    expect(quiet.player.coins).toBe(p.coins);
    expect(quiet.player.ribbons).toBeUndefined();
    const entered = derbyCatch(p, fish(p.derby!.speciesId, 50), SAT, 10, 'quiet-lake');
    expect(roll(entered, addDays(SAT, 7))).toBe(entered);
    expect(settleDerby(entered, addDays(SAT, 7), 9).result?.week).toBe(SAT);
  });

  it('puts last place last', () => {
    const p = derbyCatch(roll(fisher()), fish(roll(fisher()).derby!.speciesId, 1), SAT, 10, 'quiet-lake');
    const r = settleDerby(p, addDays(SAT, 2), 9).result!;
    expect(r.place).toBe(5);
    expect(r.coins).toBe(DERBY.coins[4]);
    expect(standings(p.derby!, 0)[0].who).toBe('you');
  });

  /** An ordinary player: about six of the species over the weekend (4 to 8), sized like any catch. */
  it('is won by an ordinary player about two times in five', () => {
    const species = ['roach', 'rudd', 'bleak', 'crucian', 'bream', 'nase', 'orfe'];
    const rng = seededRng(62);
    const rate = (n: (i: number) => number) => {
      const places = [0, 0, 0, 0, 0];
      const N = 6000;
      for (let i = 0; i < N; i++) {
        const sp = speciesById(species[i % species.length])!;
        const week = addDays(SAT, 7 * i);
        const best = Math.max(...Array.from({ length: n(i) }, () => weightG(sp, rollLength(sp, rng))));
        const d = { week, speciesId: sp.id, best: { weightG: best, lengthCm: 1 } };
        places[standings(d, CLOSE_AT).findIndex((r) => r.who === 'you')]++;
      }
      return places.map((c) => c / N);
    };
    const six = rate(() => 6);
    const mixed = rate((i) => 4 + (i % 5));
    const two = rate(() => 2);
    const twelve = rate(() => 12);
    console.log('derby places (1st..5th) six', six.map((x) => x.toFixed(3)), 'mixed', mixed.map((x) => x.toFixed(3)), 'two', two[0].toFixed(3), 'twelve', twelve[0].toFixed(3));
    for (const r of [six, mixed]) {
      expect(r[0]).toBeGreaterThan(0.35);
      expect(r[0]).toBeLessThan(0.45);
    }
  });

  it('cleans up a saved derby and ribbons; old saves have neither', () => {
    expect(normalizeDerby({})).toEqual({});
    expect(normalizeDerby({ derby: { week: SUN, speciesId: 'roach' }, ribbons: [{ week: SAT, speciesId: 'dragon', place: 1 }, { week: SAT, speciesId: 'roach', place: 9 }] })).toEqual({});
    expect(normalizeDerby({ derby: { week: SAT, speciesId: 'roach', best: { weightG: 1e12, lengthCm: -1 }, done: true } }).derby).toEqual({ week: SAT, speciesId: 'roach', done: true });
    const saved = normalizeSave({ version: 1, player: forceDerby(fisher(), 'roach', SAT, 200), clock: { day: 1, minute: 600 } });
    expect(saved.player.derby?.best?.weightG).toBe(200);
  });
});
