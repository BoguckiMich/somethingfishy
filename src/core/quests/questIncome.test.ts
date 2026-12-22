import { describe, expect, it } from 'vitest';
import { bundlesOf } from '../checklist/checklist';
import { TIME_OF_DAY_STARTS, MINUTES_PER_DAY, type TimeOfDay } from '../clock';
import { LOCATIONS } from '../data/locations';
import { QUEST_PLACE_COIN_MUL, QUEST_TUNING } from '../data/quests';
import { PLACE_COIN_MUL } from '../data/treasure';
import { candidates, rollLength, spawnWeight } from '../fish';
import { newPlayer, priceFor, type PlayerState } from '../inventory';
import { poolAt, type Location } from '../location';
import { furthestPlace } from '../place';
import { normalizeSave } from '../save';
import { seededRng } from '../random';
import { questCoinMul, rollDay, rollQuest, syncQuests } from './quests';

const starts = TIME_OF_DAY_STARTS;
const HOURS: Record<TimeOfDay, number> = {
  dawn: starts.day - starts.dawn,
  day: starts.dusk - starts.day,
  dusk: starts.night - starts.dusk,
  night: MINUTES_PER_DAY / 60 - (starts.night - starts.dawn),
};

/**
 * Expected sell price of one ordinary fish at a place: the bands count equally, the hours by their length, the species by spawn weight
 * (no bait, weather or fish of the day), the price over the whole length roll (midpoint quantiles). Trophies and legendaries are not in the pool.
 */
function fishIncome(loc: Location): number {
  const bands = loc.zones.map((z) => {
    const pool = poolAt(loc, z.fromM);
    let sum = 0;
    for (const time of Object.keys(HOURS) as TimeOfDay[]) {
      const c = candidates(z.fishZone, time, undefined, pool);
      const w = c.map((s) => spawnWeight(s, undefined, undefined, undefined, pool));
      const total = w.reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
      c.forEach((s, i) => {
        const N = 400;
        let price = 0;
        for (let k = 0; k < N; k++) price += priceFor(s, rollLength(s, () => (k + 0.5) / N, pool));
        sum += HOURS[time] * (w[i] / total) * (price / N);
      });
    }
    return sum / 24;
  });
  return bands.reduce((a, b) => a + b, 0) / bands.length;
}

/** An average quest before scaling: the mean of the middles of the reward ranges. */
const meanQuestCoins = Object.values(QUEST_TUNING.rewards).reduce((s, r) => s + (r.coins[0] + r.coins[1]) / 2, 0) / Object.keys(QUEST_TUNING.rewards).length;

const done = (p: PlayerState, place: string): PlayerState => ({
  ...p,
  checklist: { ...p.checklist, ...Object.fromEntries(bundlesOf(place).map((b) => [b.id, b.slots.map(() => true)])) },
});
const lakeDone = done(newPlayer(), 'quiet-lake');
const riverDone = done(lakeDone, 'river-bend');
const quarryDone = done(riverDone, 'old-quarry');

describe('quest coins by the furthest unlocked place (slice 55)', () => {
  it('an average quest is worth 3-4 ordinary fish of every place after the first', () => {
    for (const loc of LOCATIONS.slice(1)) {
      const fish = (meanQuestCoins * QUEST_PLACE_COIN_MUL[loc.id]) / fishIncome(loc);
      expect(fish, loc.id).toBeGreaterThanOrEqual(3);
      expect(fish, loc.id).toBeLessThanOrEqual(4);
    }
  });

  it('finds the furthest unlocked place, wherever she stands', () => {
    expect(furthestPlace(newPlayer())).toBe('quiet-lake');
    expect(furthestPlace(lakeDone)).toBe('river-bend');
    expect(furthestPlace(riverDone)).toBe('old-quarry');
    expect(furthestPlace(quarryDone)).toBe('sea-pier');
    expect(furthestPlace({ ...newPlayer(), place: 'old-quarry' })).toBe('old-quarry');
    expect(furthestPlace({ ...quarryDone, place: 'river-bend' })).toBe('sea-pier');
  });

  it('a lake-only player gets the old numbers for the same day', () => {
    expect(rollDay('2026-12-23', newPlayer()).map((q) => [q.kind, q.params.target, q.reward.coins])).toEqual([
      ['catchAtTime', 3, 40],
      ['sellCoins', 120, 30],
      ['catchAny', 12, 29],
    ]);
  });

  it('scales the coins and the sell target, and nothing else', () => {
    for (let seed = 1; seed < 100; seed++) {
      for (const kind of ['sellCoins', 'catchAny', 'catchAtTime', 'beatRecord'] as const) {
        const base = rollQuest(kind, newPlayer(), seededRng(seed));
        const far = rollQuest(kind, quarryDone, seededRng(seed));
        const mul = questCoinMul(quarryDone);
        expect(far.reward.coins).toBe(Math.round(base.reward.coins * mul));
        expect(far.reward.worms).toBe(base.reward.worms);
        expect(far.params.target).toBe(kind === 'sellCoins' ? Math.round((base.params.target * mul) / 10) * 10 : base.params.target);
      }
    }
  });

  it('a saved board keeps its numbers, and four-digit sell targets survive the save', () => {
    const sell = { kind: 'sellCoins', params: { target: 1240 }, progress: 1100, done: false, claimed: false, reward: { coins: 124, worms: 4 } };
    const p = normalizeSave({ version: 1, player: { ...quarryDone, quests: { date: '2026-12-23', rerollUsed: false, list: [sell] } }, clock: {} }).player;
    expect(p.quests!.list[0]).toEqual(sell);
    expect(syncQuests(p, '2026-12-23').player.quests).toEqual(p.quests);
  });

  it('every place has a multiplier and a chest multiplier, never smaller further on', () => {
    for (const table of [QUEST_PLACE_COIN_MUL, PLACE_COIN_MUL]) {
      const muls = LOCATIONS.map((l) => table[l.id]);
      muls.forEach((m, i) => expect(m).toBeGreaterThanOrEqual(muls[i - 1] ?? 1));
    }
  });
});
