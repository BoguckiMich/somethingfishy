import { describe, expect, it } from 'vitest';
import { DAILY_BOX } from '../data/daily';
import { newPlayer } from '../inventory';
import { seededRng } from '../random';
import { boxAvailable, newDaily, openBox, rollContents, tierFor, tierHint, tierMultiplier, type DailyState } from './daily';

const d = (lastBoxDate: string | null, streakTier: number): DailyState => ({ lastBoxDate, streakTier });
/** An rng that returns the given values in turn (then 0.5). */
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++] ?? 0.5;
};

describe('boxAvailable', () => {
  it('is true before the first box', () => {
    expect(boxAvailable(newDaily(), '2026-11-23')).toBe(true);
  });
  it('is false on the same day, true on a later one', () => {
    expect(boxAvailable(d('2026-11-23', 1), '2026-11-23')).toBe(false);
    expect(boxAvailable(d('2026-11-23', 1), '2026-11-24')).toBe(true);
    expect(boxAvailable(d('2026-11-23', 1), '2027-01-01')).toBe(true);
  });
  it('is false when the clock was set back', () => {
    expect(boxAvailable(d('2026-11-23', 3), '2026-11-20')).toBe(false);
  });
  it('treats a garbage stored date as no box yet, and a garbage today as none', () => {
    expect(boxAvailable(d('junk', 2), '2026-11-23')).toBe(true);
    expect(boxAvailable(newDaily(), 'junk')).toBe(false);
  });
});

describe('tierFor', () => {
  it('starts at 1', () => {
    expect(tierFor(newDaily(), '2026-11-23')).toBe(1);
  });
  it('goes up one tier for a consecutive day, up to 5', () => {
    expect(tierFor(d('2026-11-22', 1), '2026-11-23')).toBe(2);
    expect(tierFor(d('2026-11-22', 4), '2026-11-23')).toBe(5);
  });
  it('the day after a tier-5 box starts a new round at 1', () => {
    expect(tierFor(d('2026-11-22', 5), '2026-11-23')).toBe(1);
    expect(tierFor(d('2026-12-31', 5), '2027-01-01')).toBe(1);
  });
  it('works across a month and a year boundary', () => {
    expect(tierFor(d('2026-12-31', 2), '2027-01-01')).toBe(3);
  });
  it('drops exactly one tier after a gap, however long, never below 1', () => {
    expect(tierFor(d('2026-11-20', 5), '2026-11-23')).toBe(4);
    expect(tierFor(d('2026-11-21', 3), '2026-11-23')).toBe(2);
    expect(tierFor(d('2025-01-01', 5), '2026-11-23')).toBe(4);
    expect(tierFor(d('2026-11-20', 1), '2026-11-23')).toBe(1);
  });
  it('repairs an odd stored tier', () => {
    expect(tierFor(d('2026-11-22', 0), '2026-11-23')).toBe(2);
    expect(tierFor(d('2026-11-22', 99), '2026-11-23')).toBe(1); // clamped to 5, so a new round
  });
});

describe('tierMultiplier', () => {
  it('runs linearly from x1 to x2', () => {
    expect(tierMultiplier(1)).toBe(1);
    expect(tierMultiplier(3)).toBeCloseTo(1.5);
    expect(tierMultiplier(5)).toBe(DAILY_BOX.topTierMultiplier);
  });
  it('clamps out-of-range tiers', () => {
    expect(tierMultiplier(0)).toBe(1);
    expect(tierMultiplier(9)).toBe(2);
  });
});

describe('rollContents', () => {
  it('has 5 to 10 worms and 0 or 15 to 40 coins at tier 1 (when not lucky)', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 400; i++) {
      const c = rollContents(1, rng);
      if (c.lucky) continue;
      expect(c.worms).toBeGreaterThanOrEqual(5);
      expect(c.worms).toBeLessThanOrEqual(10);
      expect(c.coins === 0 || (c.coins >= 15 && c.coins <= 40)).toBe(true);
      expect(Number.isInteger(c.worms) && Number.isInteger(c.coins)).toBe(true);
    }
  });
  it('is usually coins and rarely lucky', () => {
    const rng = seededRng(11);
    const boxes = Array.from({ length: 1000 }, () => rollContents(1, rng));
    const withCoins = boxes.filter((b) => b.coins > 0).length;
    expect(withCoins).toBeGreaterThan(700);
    expect(withCoins).toBeLessThan(900);
    const lucky = boxes.filter((b) => b.lucky).length;
    expect(lucky).toBeGreaterThan(10);
    expect(lucky).toBeLessThan(100);
  });
  it('a lucky box has three times everything', () => {
    // rolls in order: luck, worms, coin chance, coins
    const plain = rollContents(1, seq(0.5, 0, 0, 0));
    const lucky = rollContents(1, seq(0.01, 0, 0, 0));
    expect(plain).toEqual({ worms: 5, coins: 15, baits: {}, lucky: false, tier: 1 });
    expect(lucky).toEqual({ worms: 15, coins: 45, baits: {}, lucky: true, tier: 1 });
  });
  it('a missed coin roll gives no coins but keeps the worms', () => {
    const c = rollContents(1, seq(0.5, 0.99, 0.95, 0.5));
    expect(c.coins).toBe(0);
    expect(c.worms).toBe(10);
  });
  it('the top tier doubles the contents', () => {
    expect(rollContents(5, seq(0.5, 0.99999, 0, 0.99999))).toMatchObject({ worms: 20, coins: 80 });
    expect(rollContents(5, seq(0.01, 0.99999, 0, 0.99999))).toMatchObject({ worms: 60, coins: 240, lucky: true });
  });
  it('the top tier always holds 2-3 glow bait, on top of a rolled glow', () => {
    // luck, worms, coin chance, coins, glow roll (miss), pack roll (miss), top glow
    const miss = rollContents(5, seq(0.5, 0, 0, 0, 0.99, 0.99, 0));
    expect(miss.baits).toEqual({ glow: DAILY_BOX.topGlow.min });
    const high = rollContents(5, seq(0.5, 0, 0, 0, 0.99, 0.99, 0.99999));
    expect(high.baits).toEqual({ glow: DAILY_BOX.topGlow.max });
    // a rolled glow (hit, amount 1) stays and the guarantee is added: 1 + 2
    const both = rollContents(5, seq(0.5, 0, 0, 0, 0, 0, 0.99, 0));
    expect(both.baits.glow).toBe(3);
    const rng = seededRng(5);
    for (let i = 0; i < 300; i++) expect(rollContents(5, rng).baits.glow ?? 0).toBeGreaterThanOrEqual(2);
  });
  it('tiers 1-4 get no guaranteed glow bait', () => {
    expect(rollContents(1, seq(0.5, 0, 0, 0, 0.99, 0.99)).baits).toEqual({});
    expect(rollContents(4, seq(0.5, 0, 0, 0, 0.99, 0.99)).baits).toEqual({});
  });
  it('rounds to whole numbers at a middle tier', () => {
    const c = rollContents(2, seq(0.5, 0.2, 0, 0.2)); // x1.25
    expect(Number.isInteger(c.worms)).toBe(true);
    expect(Number.isInteger(c.coins)).toBe(true);
  });
});

describe('openBox rounds', () => {
  it('a tier-5 box is followed by a new round, and an old save at 5 restarts', () => {
    const p = { ...newPlayer(), daily: { lastBoxDate: '2026-11-22', streakTier: 5 } };
    const r = openBox(p, '2026-11-23', seq(0.5, 0, 0, 0));
    expect(r.contents!.tier).toBe(1);
    expect(r.player.daily).toEqual({ lastBoxDate: '2026-11-23', streakTier: 1 });
    expect(r.contents!.baits).toEqual({});
  });
  it('a gap after tier 5 still only drops one tier', () => {
    const p = { ...newPlayer(), daily: { lastBoxDate: '2026-11-20', streakTier: 5 } };
    expect(openBox(p, '2026-11-23', seq(0.5, 0, 0, 0)).contents!.tier).toBe(4);
  });
});

describe('openBox', () => {
  const rng = () => seq(0.5, 0, 0, 0);
  it('the first box adds the contents and records date and tier 1', () => {
    const r = openBox(newPlayer(), '2026-11-23', rng());
    expect(r.contents).toEqual({ worms: 5, coins: 15, baits: {}, lucky: false, tier: 1 });
    expect(r.player.worms).toBe(newPlayer().worms + 5);
    expect(r.player.coins).toBe(newPlayer().coins + 15);
    expect(r.player.daily).toEqual({ lastBoxDate: '2026-11-23', streakTier: 1 });
  });
  it('does not mutate its input', () => {
    const p = newPlayer();
    const copy = JSON.stringify(p);
    openBox(p, '2026-11-23', rng());
    expect(JSON.stringify(p)).toBe(copy);
  });
  it('a second open on the same day grants nothing', () => {
    const first = openBox(newPlayer(), '2026-11-23', rng()).player;
    const again = openBox(first, '2026-11-23', rng());
    expect(again.contents).toBeNull();
    expect(again.player).toBe(first);
  });
  it('a clock set back grants nothing and keeps the saved date', () => {
    const first = openBox(newPlayer(), '2026-11-23', rng()).player;
    const back = openBox(first, '2026-11-01', rng());
    expect(back.contents).toBeNull();
    expect(back.player.daily).toEqual({ lastBoxDate: '2026-11-23', streakTier: 1 });
  });
  it('builds a streak over consecutive days, then drops a tier after a gap (never below 1)', () => {
    let p = newPlayer();
    const tiers: number[] = [];
    for (const day of ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']) {
      const r = openBox(p, day, rng());
      tiers.push(r.contents!.tier);
      p = r.player;
    }
    expect(tiers).toEqual([1, 2, 3, 4, 5, 1, 2]);
    const after = openBox(p, '2026-12-05', rng());
    expect(after.contents!.tier).toBe(1);
    expect(after.player.daily).toEqual({ lastBoxDate: '2026-12-05', streakTier: 1 });
  });
  it('works on an old player without a daily field', () => {
    const { daily: _daily, ...old } = newPlayer();
    const r = openBox(old, '2026-11-23', rng());
    expect(r.contents!.tier).toBe(1);
  });
});

describe('tierHint', () => {
  it('says what the next day brings', () => {
    expect(tierHint(1)).toBe('Tomorrow, day 2: a chance of glow bait');
    expect(tierHint(3)).toBe('Tomorrow, day 4: a bigger box');
    expect(tierHint(DAILY_BOX.maxTier)).toBe('Day 5: the big box. Tomorrow a new round starts.');
  });
});
