import { describe, expect, it } from 'vitest';
import { seededRng } from '../random';
import { DEPTH_MAX, GIFT_MS, HOOK_X, KINDS, SLOTS, TURN_MS, guestTurn, newTurn, stepTurn, tripPoints, type Creature, type CreatureKind, type Turn, type TurnEvent } from './iceRace';
import { NAME_MAX, TABLE_KEY, addScore, cleanNames, loadMemory, newContest, nextUp, normalizeMemory, placings, saveMemory } from './contest';

const quiet = (): Turn => ({ ...newTurn(seededRng(1)), creatures: [], spawnInMs: 1e9 });
const put = (t: Turn, kind: CreatureKind, depth: number, x = HOOK_X): void => void t.creatures.push({ id: 900 + t.creatures.length, kind, x, depth, vx: 0.01 } as Creature);
/** Runs with the finger down or up until the event comes (or 10 s pass). */
function until(t: Turn, hold: boolean, type: TurnEvent['type'] | null, ms = 10_000): TurnEvent[] {
  const all: TurnEvent[] = [];
  for (let i = 0; i < ms; i += 50) {
    all.push(...stepTurn(t, 50, hold, seededRng(5)));
    if (type && all.some((e) => e.type === type)) break;
  }
  return all;
}

describe('a turn at the hole (slice 65)', () => {
  it('holding lowers the hook to the bottom, letting go brings it up', () => {
    const t = quiet();
    until(t, true, null, 2500);
    expect(t.depth).toBe(DEPTH_MAX);
    until(t, false, null, 2500);
    expect(t.depth).toBe(0);
  });

  it('a touched fish counts only once it is up through the hole', () => {
    const t = quiet();
    put(t, 'roach', 120);
    until(t, true, 'hooked');
    expect(t.load).toEqual(['roach']);
    expect(t.score).toBe(0);
    until(t, false, 'banked');
    expect(t.score).toBe(10);
    expect(t.caught).toEqual({ roach: 1 });
  });

  it('more fish at once pay more, a boot is no fish, and three is the most', () => {
    expect(tripPoints(['roach'])).toBe(10);
    expect(tripPoints(['roach', 'roach'])).toBe(30);
    expect(tripPoints(['roach', 'roach', 'roach'])).toBe(60);
    expect(tripPoints(['roach', 'boot', 'boot'])).toBe(12);
    const t = quiet();
    for (const d of [60, 90, 120, 150]) put(t, 'roach', d);
    until(t, true, null, 2000);
    expect(t.load).toHaveLength(SLOTS);
  });

  it('a pike takes the whole catch, but on an empty hook it is caught', () => {
    const t = quiet();
    put(t, 'roach', 80);
    put(t, 'pike', 160);
    expect(until(t, true, 'stolen').some((e) => e.type === 'stolen')).toBe(true);
    expect(t.load).toEqual([]);
    const u = quiet();
    put(u, 'pike', 160);
    until(u, true, 'hooked');
    until(u, false, 'banked');
    expect(u.score).toBe(KINDS.pike.points);
  });

  it('a present gives time and the turn ends by itself', () => {
    const t = quiet();
    put(t, 'gift', 100);
    until(t, true, 'gift');
    expect(t.leftMs + t.ageMs).toBe(TURN_MS + GIFT_MS);
    const over = until(t, false, 'over', 80_000);
    expect(over.at(-1)).toEqual({ type: 'over' });
    expect(t.done).toBe(true);
    expect(stepTurn(t, 50, true, seededRng(1))).toEqual([]);
  });

  it('sitting at the bottom or never touching the phone wins nothing', () => {
    for (const hold of [true, false]) {
      const rng = seededRng(3);
      const t = newTurn(rng);
      while (!t.done) stepTurn(t, 50, hold, rng);
      expect(t.score).toBe(0);
    }
  });

  it('practice pays: a better hand scores clearly more, and nobody ends with nothing', () => {
    const mean = (skill: number) => {
      const s = Array.from({ length: 80 }, (_, i) => guestTurn(seededRng(100 + i), skill).score);
      expect(s.filter((x) => x < 100).length).toBeLessThan(5);
      return s.reduce((a, b) => a + b, 0) / s.length;
    };
    const [bad, mid, good] = [mean(0.1), mean(0.45), mean(0.95)];
    expect(mid).toBeGreaterThan(bad * 1.08);
    expect(good).toBeGreaterThan(mid * 1.08);
  });
});

describe('the contest', () => {
  const rng = () => seededRng(7);

  it('names are tidied: trimmed, cut, empty dropped, doubles numbered', () => {
    expect(cleanNames([' Babcia ', '', 'babcia', 'x'.repeat(30)])).toEqual(['Babcia', 'babcia 2', 'x'.repeat(NAME_MAX)]);
    expect(cleanNames(Array.from({ length: 20 }, (_, i) => `g${i}`))).toHaveLength(8);
  });

  it('everybody plays once a round, then the guest, and the most points win', () => {
    let c = newContest(['A', 'B'], 2, 'Guest');
    const order: string[] = [];
    for (let up = nextUp(c); up; up = nextUp(c)) {
      order.push(`${up.round}${c.players[up.index].name}`);
      c = addScore(c, up.index, up.index === 0 ? 10_000 : 20_000, rng());
    }
    expect(order).toEqual(['1A', '1B', '2A', '2B']);
    expect(c.players[2].scores).toHaveLength(2);
    expect(placings(c).map((p) => p.name)).toEqual(['B', 'A', 'Guest']);
  });

  it('a tie shares the place', () => {
    let c = newContest(['A', 'B', 'C'], 1);
    for (const [i, s] of [50, 50, 20].entries()) c = addScore(c, i, s, rng());
    expect(placings(c).map((p) => p.place)).toEqual([1, 1, 3]);
  });

  it('the names and the record are remembered apart from the save; junk is ignored', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    saveMemory(store, { names: ['A'], rounds: 2, guest: false, best: { name: 'A', points: 300 } });
    expect([...data.keys()]).toEqual([TABLE_KEY]);
    expect(loadMemory(store)).toEqual({ names: ['A'], rounds: 2, guest: false, best: { name: 'A', points: 300 } });
    for (const junk of [null, 3, { names: 'x', rounds: 9, best: { points: 'a' } }]) expect(normalizeMemory(junk)).toEqual({ names: [], rounds: 1, guest: true, best: null });
    data.set(TABLE_KEY, '{');
    expect(loadMemory(store).names).toEqual([]);
  });
});
