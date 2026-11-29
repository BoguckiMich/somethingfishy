import { describe, expect, it } from 'vitest';
import { SPECIES } from './data/fish';
import { newFishLog, pageProgress, recordCatch, speciesAtPlace, speciesCaught, lockedHint, whereWhen, type FishLog } from './fishLog';

const roach = (lengthCm: number, weightG = lengthCm * 10) => ({ speciesId: 'roach', lengthCm, weightG });

describe('recordCatch', () => {
  it('a first catch is a new species, with count 1 and that size as the record', () => {
    const r = recordCatch(newFishLog(), roach(20, 200));
    expect(r.outcome).toEqual({ kind: 'newSpecies' });
    expect(r.log.roach).toEqual({ count: 1, bestLengthCm: 20, bestWeightG: 200 });
  });

  it('a strictly longer fish is a new record and reports the previous best', () => {
    const first = recordCatch(newFishLog(), roach(20, 200));
    const r = recordCatch(first.log, roach(25, 380));
    expect(r.outcome).toEqual({ kind: 'newRecord', previousCm: 20 });
    expect(r.log.roach).toEqual({ count: 2, bestLengthCm: 25, bestWeightG: 380 });
  });

  it('a tie or a shorter fish is normal: the count grows, the record stays', () => {
    const first = recordCatch(newFishLog(), roach(20, 200));
    const tie = recordCatch(first.log, roach(20, 205));
    expect(tie.outcome).toEqual({ kind: 'normal' });
    expect(tie.log.roach).toEqual({ count: 2, bestLengthCm: 20, bestWeightG: 200 });
    const shorter = recordCatch(tie.log, roach(15, 90));
    expect(shorter.outcome).toEqual({ kind: 'normal' });
    expect(shorter.log.roach).toEqual({ count: 3, bestLengthCm: 20, bestWeightG: 200 });
  });

  it('tracks species independently', () => {
    const a = recordCatch(newFishLog(), roach(20));
    const b = recordCatch(a.log, { speciesId: 'pike', lengthCm: 50, weightG: 1000 });
    expect(b.outcome).toEqual({ kind: 'newSpecies' });
    expect(Object.keys(b.log).sort()).toEqual(['pike', 'roach']);
  });

  it('does not mutate its input', () => {
    const log: FishLog = { roach: { count: 1, bestLengthCm: 20, bestWeightG: 200 } };
    const snapshot = JSON.parse(JSON.stringify(log));
    recordCatch(log, roach(25));
    expect(log).toEqual(snapshot);
  });
});

describe('speciesCaught', () => {
  it('counts the species in the log', () => {
    expect(speciesCaught(newFishLog())).toBe(0);
    const log = recordCatch(recordCatch(newFishLog(), roach(20)).log, { speciesId: 'eel', lengthCm: 50, weightG: 300 }).log;
    expect(speciesCaught(log)).toBe(2);
  });
});

describe('whereWhen', () => {
  const of = (id: string) => whereWhen(SPECIES.find((s) => s.id === id)!);
  it('names the zone and the times of day', () => {
    expect(of('roach')).toBe('Shallow water · dawn, day');
    expect(of('zander')).toBe('Deep water · dusk, night');
    expect(of('tench')).toBe('Deep water · dawn, dusk');
  });
  it('says any time when it bites all day', () => {
    expect(of('bream')).toBe('Deep water · any time');
    expect(of('crucian')).toBe('Shallow water · any time');
  });
});

describe('lockedHint', () => {
  const of = (id: string) => lockedHint(SPECIES.find((s) => s.id === id)!);
  it('gives icons and words for the depth and the times', () => {
    expect(of('roach')).toMatchObject({ depth: 'shallow', times: ['half', 'sun'], text: 'Shallow water · at dawn and day' });
    expect(of('zander')).toMatchObject({ depth: 'deep', times: ['half', 'moon'], text: 'Deep water · at dusk and night' });
    expect(of('tench')).toMatchObject({ depth: 'deep', times: ['half'], text: 'Deep water · at dawn and dusk' });
  });
  it('shows all three time icons for any time', () => {
    expect(of('bream')).toMatchObject({ depth: 'deep', times: ['sun', 'half', 'moon'], text: 'Deep water · any time' });
  });
  it('keeps the riddle of the legendary', () => {
    expect(of('pale').text).toMatch(/clock shows 3/);
  });
});

describe('log pages per place (slice 34)', () => {
  const ids = (p: string) => speciesAtPlace(p).map((s) => s.id);
  it('the lake page has its pool, its three trophies and the Pale One last', () => {
    const l = ids('quiet-lake');
    expect(l).toContain('roach');
    expect(l.slice(-4)).toEqual(['goldenTench', 'mossback', 'silverGhost', 'pale']);
    expect(l).not.toContain('nase');
    expect(l).not.toContain('lantern');
  });
  it('the river page has its pool, its three trophies and the Ferryman last', () => {
    const r = ids('river-bend');
    expect(r).toContain('nase');
    expect(r.slice(-4)).toEqual(['lantern', 'barbelKing', 'ferryPike', 'ferryman']);
    expect(r).not.toContain('pale');
  });
  it('a shared species is on both pages', () => {
    expect(ids('quiet-lake')).toContain('pike');
    expect(ids('river-bend')).toContain('pike');
  });
  it('every species is on at least one page, none twice on a page', () => {
    const all = new Set([...ids('quiet-lake'), ...ids('river-bend'), ...ids('old-quarry')]);
    expect(all.size).toBe(SPECIES.length);
    expect(new Set(ids('river-bend')).size).toBe(ids('river-bend').length);
  });
  it('an unknown place has an empty page', () => {
    expect(speciesAtPlace('sea-pier')).toEqual([]);
    expect(pageProgress({}, 'sea-pier').complete).toBe(false);
  });
  it('page progress counts found species and flags a complete page', () => {
    const full: FishLog = {};
    for (const s of speciesAtPlace('river-bend')) full[s.id] = { count: 1, bestLengthCm: 10, bestWeightG: 10 };
    const river = pageProgress(full, 'river-bend');
    expect(river).toEqual({ found: river.total, total: river.total, complete: true });
    const lake = pageProgress(full, 'quiet-lake');
    expect(lake.found).toBeGreaterThan(0);
    expect(lake.complete).toBe(false);
    expect(pageProgress({}, 'quiet-lake')).toMatchObject({ found: 0, complete: false });
  });
});
