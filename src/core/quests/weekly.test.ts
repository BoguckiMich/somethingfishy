import { describe, expect, it } from 'vitest';
import { addDays, dayNumber, weekStart, weekdayIndex } from '../daily/dates';
import { SHOP_BAITS } from '../data/baits';
import { WEEKLY_TUNING } from '../data/quests';
import { addBait, newPlayer, type PlayerState } from '../inventory';
import { normalizeSave } from '../save';
import {
  WEEKLY_KINDS,
  applyWeeklyCatch,
  availableWeeklyKinds,
  claimWeekly,
  rollWeekly,
  rollWeeklyKind,
  syncWeekly,
  weeklyClaimable,
  weeklyOf,
  weeklyOnCatch,
  weeklyText,
  type WeeklyCatch,
  type WeeklyKind,
  type WeeklyQuest,
} from './weekly';

const catchOf = (o: Partial<WeeklyCatch> = {}): WeeklyCatch => ({ speciesId: 'perch', timeOfDay: 'day', isRecord: false, gold: false, placeId: 'quiet-lake', ...o });
const rich = (): PlayerState => ({ ...newPlayer(), log: { perch: { count: 1, bestLengthCm: 20, bestWeightG: 100 }, roach: { count: 1, bestLengthCm: 15, bestWeightG: 50 }, rudd: { count: 1, bestLengthCm: 15, bestWeightG: 50 } }, spinRod: true, place: 'river-bend' });
const quest = (kind: WeeklyKind, o: Partial<WeeklyQuest> = {}): WeeklyQuest => ({ kind, target: 3, progress: 0, done: false, claimed: false, reward: { coins: 500, worms: 0, bait: { id: 'glow', n: 2 } }, ...(kind === 'species' ? { species: [] } : {}), ...o });

describe('weeks start on Monday (local real date)', () => {
  it('a week is Monday to Sunday: every day of 2026-11-23..29 has the key 2026-11-23, the next Monday starts a new week', () => {
    for (let i = 0; i < 7; i++) expect(weekStart(addDays('2026-11-23', i))).toBe('2026-11-23');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekdayIndex('2026-11-23')).toBe(0);
    expect(weekdayIndex('2026-11-29')).toBe(6);
  });
  it('works over a year end and a leap day', () => {
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
    expect(weekStart('2024-02-29')).toBe('2024-02-26');
    expect(weekStart('2024-03-04')).toBe('2024-03-04');
    expect(addDays('2024-02-28', 2)).toBe('2024-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    for (const d of ['1970-01-01', '2000-02-29', '2026-11-29', '2100-03-01']) expect(addDays(addDays(d, 400), -400)).toBe(d);
    expect(dayNumber(addDays('2026-11-29', 1)) - dayNumber('2026-11-29')).toBe(1);
  });
});

describe('what can be rolled', () => {
  it('a new player gets the always-possible kinds only: no records yet, no river, no lure', () => {
    expect(availableWeeklyKinds(newPlayer())).toEqual(['species', 'fish', 'gold', 'night']);
  });
  it('records need 3 species in the log, the river needs to be open, the lure needs the spinning rod', () => {
    const p = { ...rich(), place: undefined };
    expect(availableWeeklyKinds(p)).toEqual(['species', 'fish', 'gold', 'records', 'night', 'lure']);
    expect(availableWeeklyKinds({ ...p, spinRod: false })).not.toContain('lure');
    expect(availableWeeklyKinds(rich())).toContain('river');
    expect(availableWeeklyKinds({ ...rich(), log: {} })).not.toContain('records');
  });
  it('a roll is the same for the same week and gear, and never a kind she cannot reach', () => {
    for (let d = 0; d < 80; d += 7) {
      const week = addDays('2026-01-05', d);
      expect(rollWeekly(week, newPlayer())).toEqual(rollWeekly(week, newPlayer()));
      expect(['species', 'fish', 'gold', 'night']).toContain(rollWeekly(week, newPlayer()).kind);
    }
  });
  it('is not the same kind two weeks running, and over many weeks every available kind comes up', () => {
    const seen = new Set<string>();
    let prev: WeeklyKind | undefined;
    for (let i = 0; i < 80; i++) {
      const q = rollWeekly(addDays('2026-01-05', i * 7), rich(), prev);
      expect(q.kind).not.toBe(prev);
      seen.add(q.kind);
      prev = q.kind;
    }
    expect([...seen].sort()).toEqual([...availableWeeklyKinds(rich())].sort());
  });
});

describe('targets and rewards (tunables in WEEKLY_TUNING)', () => {
  it('every kind rolls a target inside its range and 400-700 coins with a bait bundle', () => {
    for (const kind of WEEKLY_KINDS) {
      for (let i = 0; i < 40; i++) {
        const q = rollWeeklyKind(kind, addDays('2026-01-05', i * 7), newPlayer());
        const r = WEEKLY_TUNING.targets[kind];
        expect(q.target).toBeGreaterThanOrEqual(r[0]);
        expect(q.target).toBeLessThanOrEqual(r[1]);
        expect(q.reward.coins).toBeGreaterThanOrEqual(400);
        expect(q.reward.coins).toBeLessThanOrEqual(700);
        expect(q.reward.worms).toBe(0);
        expect(q.progress).toBe(0);
        expect(q.done || q.claimed).toBe(false);
      }
    }
  });
  it('the bait is 2 glow bait or 5 of the shop bait she owns the least of', () => {
    const own = SHOP_BAITS.reduce((p, b, i) => (i === 0 ? p : addBait(p, b.id, 9)), newPlayer());
    const kinds = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const b = rollWeeklyKind('fish', addDays('2026-01-05', i * 7), own).reward.bait!;
      kinds.add(b.id);
      if (b.id === 'glow') expect(b.n).toBe(2);
      else {
        expect(b.n).toBe(5);
        expect(b.id).toBe(SHOP_BAITS[0].id);
      }
    }
    expect(kinds.has('glow')).toBe(true);
    expect(kinds.size).toBe(2);
  });
});

describe('the week change (paid once, never lost)', () => {
  const SUN = '2026-11-29';
  const MON = '2026-11-30';

  it('a save without a weekly quest rolls this week now; the same week again changes nothing', () => {
    const a = syncWeekly(newPlayer(), SUN);
    expect(a.rolled).toBe(true);
    expect(a.paid).toBeNull();
    expect(a.player.weekly!.week).toBe('2026-11-23');
    const b = syncWeekly(a.player, '2026-11-24');
    expect(b.rolled).toBe(false);
    expect(b.player).toBe(a.player);
  });

  it('Monday rolls a new quest; a finished unclaimed one is paid first, exactly once', () => {
    const start = { ...newPlayer(), coins: 100, weekly: { week: '2026-11-23', quest: quest('fish', { progress: 3, done: true }) } };
    const next = syncWeekly(start, MON);
    expect(next.rolled).toBe(true);
    expect(next.paid).toEqual(start.weekly.quest.reward);
    expect(next.player.coins).toBe(600);
    expect(next.player.baits?.glow).toBe(2);
    expect(next.player.weekly!.week).toBe(MON);
    expect(next.player.weekly!.quest.done).toBe(false);
    // Opening the game again the same Monday, or any day that week, pays nothing more.
    const again = syncWeekly(next.player, '2026-12-02');
    expect(again.rolled).toBe(false);
    expect(again.player.coins).toBe(600);
  });

  it('a quest claimed in time is not paid again at the rollover; an unfinished one pays nothing', () => {
    const claimed = { ...newPlayer(), coins: 100, weekly: { week: '2026-11-23', quest: quest('fish', { progress: 3, done: true, claimed: true }) } };
    const a = syncWeekly(claimed, MON);
    expect(a.paid).toBeNull();
    expect(a.player.coins).toBe(100);
    const unfinished = { ...newPlayer(), coins: 100, weekly: { week: '2026-11-23', quest: quest('fish', { progress: 2 }) } };
    expect(syncWeekly(unfinished, MON).paid).toBeNull();
    expect(syncWeekly(unfinished, MON).player.coins).toBe(100);
  });

  it('skipping several weeks still pays the last finished quest once; a device date that went back or is nonsense changes nothing', () => {
    const start = { ...newPlayer(), coins: 0, weekly: { week: '2026-11-23', quest: quest('gold', { progress: 3, done: true }) } };
    expect(syncWeekly(start, '2027-03-10').player.coins).toBe(500);
    expect(syncWeekly(start, '2026-11-10')).toEqual({ player: start, paid: null, rolled: false });
    expect(syncWeekly(start, 'nope')).toEqual({ player: start, paid: null, rolled: false });
  });

  it('the new week is never the same kind as the one just finished', () => {
    for (let i = 0; i < 30; i++) {
      const week = addDays('2026-01-05', i * 7);
      const start = { ...newPlayer(), weekly: { week, quest: quest('fish') } };
      expect(syncWeekly(start, addDays(week, 7)).player.weekly!.quest.kind).not.toBe('fish');
    }
  });
});

describe('progress', () => {
  it('species counts different species only (the same one twice is one)', () => {
    let q = quest('species', { target: 3 });
    q = weeklyOnCatch(q, catchOf({ speciesId: 'perch' })).quest;
    q = weeklyOnCatch(q, catchOf({ speciesId: 'perch' })).quest;
    expect([q.progress, q.species]).toEqual([1, ['perch']]);
    q = weeklyOnCatch(q, catchOf({ speciesId: 'roach' })).quest;
    const last = weeklyOnCatch(q, catchOf({ speciesId: 'rudd' }));
    expect(last.completed).toBe(true);
    expect(last.quest).toMatchObject({ progress: 3, done: true });
  });
  it('fish, gold, records, night, river and lure each count their own catches', () => {
    const count = (kind: WeeklyKind, c: WeeklyCatch) => weeklyOnCatch(quest(kind), c).quest.progress;
    expect(count('fish', catchOf())).toBe(1);
    expect(count('gold', catchOf())).toBe(0);
    expect(count('gold', catchOf({ gold: true }))).toBe(1);
    expect(count('records', catchOf({ isRecord: true }))).toBe(1);
    expect(count('records', catchOf())).toBe(0);
    expect(count('night', catchOf({ timeOfDay: 'night' }))).toBe(1);
    expect(count('night', catchOf({ timeOfDay: 'dusk' }))).toBe(0);
    expect(count('river', catchOf({ placeId: 'river-bend' }))).toBe(1);
    expect(count('river', catchOf())).toBe(0);
    expect(count('lure', catchOf({ lure: true }))).toBe(1);
    expect(count('lure', catchOf())).toBe(0);
  });
  it('a finished quest stops counting, and the player helper only completes once', () => {
    let p: PlayerState = { ...newPlayer(), weekly: { week: '2026-11-23', quest: quest('fish', { target: 2 }) } };
    const a = applyWeeklyCatch(p, catchOf());
    expect(a.completed).toBe(false);
    p = a.player;
    const b = applyWeeklyCatch(p, catchOf());
    expect(b.completed).toBe(true);
    expect(weeklyOf(b.player)!.quest).toMatchObject({ progress: 2, done: true });
    const c = applyWeeklyCatch(b.player, catchOf());
    expect(c.completed).toBe(false);
    expect(c.player).toBe(b.player);
    expect(applyWeeklyCatch(newPlayer(), catchOf())).toEqual({ player: newPlayer(), completed: false });
  });
});

describe('claiming', () => {
  it('pays coins and the bait once, only when done', () => {
    const open = { ...newPlayer(), coins: 10, weekly: { week: '2026-11-23', quest: quest('fish', { progress: 2 }) } };
    expect(claimWeekly(open).paid).toBeNull();
    expect(weeklyClaimable(open)).toBe(false);
    const done = { ...open, weekly: { week: '2026-11-23', quest: quest('fish', { progress: 3, done: true }) } };
    expect(weeklyClaimable(done)).toBe(true);
    const r = claimWeekly(done);
    expect(r.player.coins).toBe(510);
    expect(r.player.baits?.glow).toBe(2);
    expect(weeklyClaimable(r.player)).toBe(false);
    const twice = claimWeekly(r.player);
    expect(twice.paid).toBeNull();
    expect(twice.player).toBe(r.player);
    // And the rollover after a claim pays nothing more.
    expect(syncWeekly(r.player, '2026-11-30').player.coins).toBe(510);
  });
});

describe('words', () => {
  it('say what is asked', () => {
    expect(weeklyText(quest('species', { target: 6 }))).toBe('Catch 6 different species');
    expect(weeklyText(quest('fish', { target: 35 }))).toBe('Catch 35 fish');
    expect(weeklyText(quest('gold', { target: 3 }))).toBe('Catch 3 gold-star fish');
    expect(weeklyText(quest('records', { target: 2 }))).toBe('Beat 2 personal bests');
    expect(weeklyText(quest('night', { target: 10 }))).toBe('Catch 10 fish at night');
    expect(weeklyText(quest('river', { target: 5 }))).toBe('Catch 5 fish at the River bend');
    expect(weeklyText(quest('lure', { target: 4 }))).toBe('Catch 4 fish on a lure');
  });
});

describe('saving the weekly quest', () => {
  const norm = (weekly: unknown) => normalizeSave({ version: 1, player: { ...newPlayer(), weekly }, clock: {} }).player;
  it('is only written when there is one, and survives a save and load', () => {
    expect('weekly' in normalizeSave({ version: 1, player: newPlayer(), clock: {} }).player).toBe(false);
    const w = { week: '2026-11-23', quest: quest('species', { target: 6, progress: 2, species: ['perch', 'roach'] }) };
    expect(norm(w).weekly).toEqual(w);
    const c = { week: '2026-11-23', quest: quest('fish', { target: 35, progress: 35, done: true, claimed: true }) };
    expect(norm(c).weekly).toEqual(c);
  });
  it('clamps and validates: bad week, unknown kind, silly numbers, a claim on an unfinished quest, unknown bait and species', () => {
    expect('weekly' in norm({ week: 'soon', quest: quest('fish') })).toBe(false);
    expect('weekly' in norm({ week: '2026-11-23', quest: { ...quest('fish'), kind: 'dance' } })).toBe(false);
    expect('weekly' in norm({ week: '2026-11-23', quest: { ...quest('fish'), target: 0 } })).toBe(false);
    expect('weekly' in norm('nonsense')).toBe(false);
    const wild = norm({ week: '2026-11-23', quest: { ...quest('fish'), target: 500, progress: 9999, claimed: true, reward: { coins: 999999, worms: -5, bait: { id: 'nope', n: 3 } } } }).weekly!.quest;
    expect(wild).toMatchObject({ target: 99, progress: 99, done: true, claimed: true });
    expect(wild.reward).toEqual({ coins: 5000, worms: 0 });
    const early = norm({ week: '2026-11-23', quest: { ...quest('fish'), progress: 1, claimed: true } }).weekly!.quest;
    expect(early).toMatchObject({ progress: 1, done: false, claimed: false });
    const sp = norm({ week: '2026-11-23', quest: { ...quest('species', { target: 5 }), progress: 5, species: ['perch', 'perch', 'unicorn', 7] } }).weekly!.quest;
    expect(sp.species).toEqual(['perch']);
    expect(sp.progress).toBe(1);
    expect(sp.done).toBe(false);
  });
});
