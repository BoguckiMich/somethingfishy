import { describe, expect, it } from 'vitest';
import { luckyChargesOf } from '../core/luckyStone';
import { newPlayer } from '../core/inventory';
import { weeklyOf } from '../core/quests/weekly';
import { luckyDevFlag } from './luckyStoneDev';
import { weeklyDevFlags } from './weeklyDev';

const q = (s: string) => new URLSearchParams(s);
const TODAY = '2026-11-29';

describe('slice 33 dev flags', () => {
  it('?lucky=N gives N charges, clamped to 1..5; nothing else changes', () => {
    expect(luckyChargesOf(luckyDevFlag(newPlayer(), q('lucky=3')))).toBe(3);
    expect(luckyChargesOf(luckyDevFlag(newPlayer(), q('lucky=99')))).toBe(5);
    expect(luckyChargesOf(luckyDevFlag(newPlayer(), q('lucky=0')))).toBe(0);
    expect(luckyChargesOf(luckyDevFlag(newPlayer(), q('lucky=abc')))).toBe(0);
    const p = newPlayer();
    expect(luckyDevFlag(p, q('time=12'))).toBe(p);
  });

  it('?debug=weekly puts a part-way quest of the week on the player; wkind, wprog and wdone shape it', () => {
    const p = newPlayer();
    expect(weeklyDevFlags(p, q('time=12'), TODAY)).toBe(p);
    const mid = weeklyOf(weeklyDevFlags(p, q('debug=weekly&wkind=fish'), TODAY))!;
    expect(mid.week).toBe('2026-11-23');
    expect(mid.quest.kind).toBe('fish');
    expect(mid.quest.progress).toBeGreaterThan(0);
    expect(mid.quest.progress).toBeLessThan(mid.quest.target);
    expect(mid.quest.done).toBe(false);
    const done = weeklyOf(weeklyDevFlags(p, q('debug=weekly&wkind=species&wdone=1'), TODAY))!.quest;
    expect([done.done, done.claimed, done.progress]).toEqual([true, false, done.target]);
    expect(done.species).toHaveLength(done.target);
    expect(weeklyOf(weeklyDevFlags(p, q('debug=weekly&wdone=claimed'), TODAY))!.quest.claimed).toBe(true);
    expect(weeklyOf(weeklyDevFlags(p, q('debug=weekly&wprog=2&wkind=gold'), TODAY))!.quest.progress).toBe(2);
    expect(weeklyOf(weeklyDevFlags(p, q('debug=weekly&wprog=999&wkind=gold'), TODAY))!.quest.done).toBe(true);
  });
});
