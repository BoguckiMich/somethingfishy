import { describe, expect, it } from 'vitest';
import { SPECIES } from './data/fish';
import { bitesNow, filterSpecies, isMastered, masteryGain, masteryProgress, missingBlocker, neighbourSpecies, newFishLog, pageMastery, pageProgress, recordCatch, speciesAtPlace, speciesCaught, lockedHint, whereWhen, type FishLog, type LogNow } from './fishLog';
import { speciesById } from './data/fish';
import { weatherEffects } from './daily/weather';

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
    const all = new Set([...ids('quiet-lake'), ...ids('river-bend'), ...ids('old-quarry'), ...ids('sea-pier'), ...ids('frozen-pond'), ...ids('underground-lake')]);
    expect(all.size).toBe(SPECIES.length);
    expect(new Set(ids('river-bend')).size).toBe(ids('river-bend').length);
  });
  it('an unknown place has an empty page', () => {
    expect(speciesAtPlace('nowhere')).toEqual([]);
    expect(pageProgress({}, 'nowhere').complete).toBe(false);
  });
  it('the sea page is incomplete until all eight are found', () => {
    const full: FishLog = {};
    for (const s of speciesAtPlace('sea-pier')) full[s.id] = { count: 1, bestLengthCm: 10, bestWeightG: 10 };
    expect(pageProgress({}, 'sea-pier')).toEqual({ found: 0, total: 12, complete: false });
    expect(pageProgress(full, 'sea-pier')).toEqual({ found: 12, total: 12, complete: true });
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

// ---- Slice 45: fish log depth ----

const sp = (id: string) => speciesById(id)!;
const LAKE: LogNow = { placeId: 'quiet-lake', minute: 12 * 60, reachM: 14 };

describe('bitesNow', () => {
  it('a pool fish bites in its hours, in water her rod reaches', () => {
    expect(bitesNow(sp('roach'), LAKE)).toBe(true);
    expect(bitesNow(sp('roach'), { ...LAKE, minute: 23 * 60 })).toBe(false); // night: roach is a day fish
    expect(bitesNow(sp('eel'), { ...LAKE, minute: 23 * 60 })).toBe(true);
  });
  it('a deep fish needs a rod that reaches the deep band', () => {
    expect(bitesNow(sp('carp'), LAKE)).toBe(false);
    expect(bitesNow(sp('carp'), { ...LAKE, reachM: 26 })).toBe(true);
  });
  it('overcast lets the fish that like it bite at any time of day', () => {
    const night = { ...LAKE, minute: 23 * 60 };
    const liker = SPECIES.find((s) => s.rarity !== 'legendary' && s.rarity !== 'trophy' && s.zone === 'shallow' && !s.times.includes('night') && s.likes?.includes('overcast'));
    if (!liker) return;
    expect(bitesNow(liker, night)).toBe(false);
    expect(bitesNow(liker, { ...night, weather: 'overcast', fx: weatherEffects('overcast') })).toBe(true);
  });
  it('a fish of another place does not bite here', () => {
    expect(bitesNow(sp('grayling'), LAKE)).toBe(false);
    expect(bitesNow(sp('grayling'), { placeId: 'river-bend', minute: 12 * 60, reachM: 14 })).toBe(true);
  });
  it("the river's band hours count (its pool bites perch at night)", () => {
    expect(bitesNow(sp('perch'), { placeId: 'river-bend', minute: 23 * 60, reachM: 40 })).toBe(true);
    expect(bitesNow(sp('perch'), { placeId: 'river-bend', minute: 23 * 60, reachM: 14 })).toBe(false);
  });
  it('a trophy needs its weather and its time; a legendary never', () => {
    const tench = sp('goldenTench');
    expect(bitesNow(tench, { ...LAKE, minute: 5 * 60 + 30, weather: 'rain' })).toBe(true);
    expect(bitesNow(tench, { ...LAKE, minute: 5 * 60 + 30, weather: 'sunny' })).toBe(false);
    expect(bitesNow(tench, { ...LAKE, minute: 12 * 60, weather: 'rain' })).toBe(false);
    expect(bitesNow(tench, { ...LAKE, minute: 5 * 60 + 30 })).toBe(false);
    expect(bitesNow(tench, { ...LAKE, placeId: 'river-bend', minute: 5 * 60 + 30, weather: 'rain' })).toBe(false);
    for (const id of ['pale', 'ferryman', 'ironjaw']) expect(bitesNow(sp(id), { ...LAKE, minute: 23 * 60, weather: 'rain' })).toBe(false);
  });
});

describe('missingBlocker', () => {
  it('names the rod when it does not reach any band where the species bites here', () => {
    expect(missingBlocker(sp('carp'), 'quiet-lake', 14)).toBe('reach');
    expect(missingBlocker(sp('carp'), 'quiet-lake', 26)).toBeUndefined();
    expect(missingBlocker(sp('roach'), 'quiet-lake', 14)).toBeUndefined();
  });
  it('says nothing for trophies, legendaries and fish that do not live here', () => {
    expect(missingBlocker(sp('goldenTench'), 'quiet-lake', 14)).toBeUndefined();
    expect(missingBlocker(sp('pale'), 'quiet-lake', 14)).toBeUndefined();
    expect(missingBlocker(sp('grayling'), 'quiet-lake', 14)).toBeUndefined();
  });
});

describe('mastery', () => {
  const entry = (count: number, bestTier?: 'gold') => ({ count, bestLengthCm: 10, bestWeightG: 100, ...(bestTier ? { bestTier } : {}) });
  it('needs the gold tier AND 25 catches', () => {
    expect(isMastered({ roach: entry(25, 'gold') }, sp('roach'))).toBe(true);
    expect(isMastered({ roach: entry(24, 'gold') }, sp('roach'))).toBe(false);
    expect(isMastered({ roach: entry(25) }, sp('roach'))).toBe(false);
    expect(masteryProgress({ roach: entry(12, 'gold') }, sp('roach'))).toEqual({ count: 12, need: 25, gold: true, mastered: false });
    expect(masteryProgress({}, sp('roach')).count).toBe(0);
  });
  it('trophies and legendaries cannot be mastered', () => {
    expect(isMastered({ goldenTench: entry(30, 'gold'), pale: entry(30, 'gold') }, sp('goldenTench'))).toBe(false);
    expect(isMastered({ pale: entry(30, 'gold') }, sp('pale'))).toBe(false);
  });
  it('counts the crowns of a page against its pool species', () => {
    const lakePool = speciesAtPlace('quiet-lake').filter((s) => s.rarity !== 'trophy' && s.rarity !== 'legendary');
    const log: FishLog = Object.fromEntries(lakePool.slice(0, 2).map((s) => [s.id, entry(25, 'gold')]));
    expect(pageMastery(log, 'quiet-lake')).toEqual({ mastered: 2, total: lakePool.length, complete: false });
    const all: FishLog = Object.fromEntries(lakePool.map((s) => [s.id, entry(25, 'gold')]));
    expect(pageMastery(all, 'quiet-lake').complete).toBe(true);
  });
  it('masteryGain sees the catch that crosses the line, and the page it completes', () => {
    const lakePool = speciesAtPlace('quiet-lake').filter((s) => s.rarity !== 'trophy' && s.rarity !== 'legendary');
    const last = lakePool[lakePool.length - 1];
    const before: FishLog = Object.fromEntries(lakePool.map((s) => [s.id, entry(25, 'gold')]));
    before[last.id] = entry(24, 'gold');
    const after = { ...before, [last.id]: entry(25, 'gold') };
    const g = masteryGain(before, after, last.id);
    expect(g.species).toBe(true);
    expect(g.pages).toContain('quiet-lake');
    // already mastered: nothing new; not yet mastered: nothing
    expect(masteryGain(after, after, last.id)).toEqual({ species: false, pages: [] });
    expect(masteryGain(before, before, last.id)).toEqual({ species: false, pages: [] });
  });
  it('a species mastered on a page that still has gaps gives no page', () => {
    const before: FishLog = { roach: entry(24, 'gold') };
    const g = masteryGain(before, { roach: entry(25, 'gold') }, 'roach');
    expect(g).toEqual({ species: true, pages: [] });
  });
});

describe('filters and neighbours', () => {
  it('Missing keeps the species not in the log; Now keeps the dotted ones', () => {
    const list = speciesAtPlace('quiet-lake');
    const log: FishLog = { roach: { count: 1, bestLengthCm: 10, bestWeightG: 10 } };
    const missing = filterSpecies(list, log, 'missing');
    expect(missing.some((s) => s.id === 'roach')).toBe(false);
    expect(missing.length).toBe(list.length - 1);
    const now = filterSpecies(list, log, 'now', LAKE);
    expect(now.map((s) => s.id)).toContain('roach');
    expect(now.every((s) => bitesNow(s, LAKE))).toBe(true);
    expect(filterSpecies(list, log, 'now')).toEqual([]);
    expect(filterSpecies(list, log, 'all')).toEqual(list);
  });
  it('Prev and Next wrap around the ends', () => {
    const list = speciesAtPlace('quiet-lake');
    expect(neighbourSpecies(list, list[0].id, -1)).toBe(list[list.length - 1]);
    expect(neighbourSpecies(list, list[list.length - 1].id, 1)).toBe(list[0]);
    expect(neighbourSpecies(list, list[1].id, 1)).toBe(list[2]);
    expect(neighbourSpecies(list, 'nope', 1)).toBeUndefined();
  });
});
