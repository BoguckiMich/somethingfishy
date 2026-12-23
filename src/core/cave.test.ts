import { describe, expect, it } from 'vitest';
import { caveKnown, caveOpen, firstbornCanSpawn, firstbornSpent, glowPickState, nightOf, pickGlow, spendFirstborn } from './cave';
import { CAVE_ID, FIRSTBORN } from './data/cave';
import { COUNTED_SPECIES, POOL_SPECIES, speciesById } from './data/fish';
import { ALL_LOCATIONS, LOCATIONS, QUIET_LAKE, UNDERGROUND_LAKE, isSidePlace } from './data/locations';
import { candidates, rollHookedFish } from './fish';
import { poolAt } from './location';
import { isCookable } from './data/kitchen';
import { fittingSlots } from './checklist/checklist';
import { newPlayer, sellAll, toBagFish, baitCount, type PlayerState } from './inventory';
import { goldCount, speciesAtPlace } from './fishLog';
import { slipsAway } from './legendary';
import { normalizeSave } from './save';
import { markSeen, storyOf } from './story/story';
import { mulberry32 } from '../art/raster';

const CAVE_FISH = ['blindCrucian', 'glowGudgeon', 'caveCatfish', 'firstborn'];
const after = (p: PlayerState = newPlayer()): PlayerState => ({ ...p, story: markSeen(storyOf(p), 'S5', '2026-12-23') });
const night = { day: 3, minute: 23 * 60 };

describe('the Underground lake is shut until the finale', () => {
  it('is neither open nor known before S5, even for a save standing there', () => {
    const p = { ...newPlayer(), place: CAVE_ID, seen: ['caveBeen'] };
    expect(caveOpen(p)).toBe(false);
    expect(caveKnown(p)).toBe(false);
    expect(caveOpen(after())).toBe(true);
    expect(caveKnown(after())).toBe(false); // open, not yet visited
    expect(caveKnown(after({ ...newPlayer(), seen: ['caveBeen'] }))).toBe(true);
  });

  it('is a side place off the road, its fish in no total, plain zone or other pool', () => {
    expect(isSidePlace(CAVE_ID)).toBe(true);
    expect(LOCATIONS).not.toContain(UNDERGROUND_LAKE);
    expect(ALL_LOCATIONS).toContain(UNDERGROUND_LAKE);
    for (const id of CAVE_FISH) {
      expect(speciesById(id)!.side).toBe(true);
      expect(COUNTED_SPECIES.map((s) => s.id)).not.toContain(id);
      expect(POOL_SPECIES.map((s) => s.id)).not.toContain(id);
      expect(isCookable(speciesById(id)!)).toBe(false);
      for (const l of ALL_LOCATIONS.filter((x) => x.id !== CAVE_ID)) expect(speciesAtPlace(l.id).map((s) => s.id), l.id).not.toContain(id);
    }
    expect(QUIET_LAKE.fishPool.species).not.toHaveProperty('blindCrucian');
    for (const zone of ['shallow', 'deep'] as const) expect(candidates(zone, 'night').some((s) => s.side)).toBe(false);
    expect(speciesAtPlace(CAVE_ID).map((s) => s.id)).toEqual(CAVE_FISH);
    expect(goldCount({ blindCrucian: { count: 9, bestLengthCm: 28, bestWeightG: 400, bestTier: 'gold' } })).toBe(0);
  });

  it('bites only its own three, whatever the hour', () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 200; i++) {
      const zone = i % 2 ? 'deep' : 'shallow';
      const hooked = rollHookedFish(zone, 'day', rng, undefined, { placeId: CAVE_ID, bandId: zone === 'deep' ? 'black' : 'margin', distanceM: zone === 'deep' ? 20 : 5, minute: 720 }, 'worm', undefined, undefined, poolAt(UNDERGROUND_LAKE, zone === 'deep' ? 20 : 5));
      expect(zone === 'deep' ? ['caveCatfish', 'blindCrucian'] : ['blindCrucian', 'glowGudgeon']).toContain(hooked.speciesId);
    }
  });

  it('keeps its catches out of the checklists and the sell quests, and marks them in the save', () => {
    const fish = toBagFish({ speciesId: 'blindCrucian', lengthCm: 20, weightG: 100 }, undefined, false, 600, { place: CAVE_ID, fetch: false, sight: false });
    expect(fish.cave).toBe(true);
    expect(fittingSlots(newPlayer(), fish, 'quiet-lake')).toEqual([]);
    const saved = normalizeSave({ version: 1, player: { ...newPlayer(), bag: [fish], firstbornNight: 0, glowNight: 4 }, clock: { day: 1, minute: 60 } }).player;
    expect(saved.bag[0].cave).toBe(true);
    expect(saved.firstbornNight).toBe(0);
    expect(saved.glowNight).toBe(4);
    expect(sellAll(saved).state.coins).toBe(saved.coins + fish.price);
  });

  it('drops a broken night number from a save', () => {
    for (const bad of [-1, 1.5, 'x', 1e9]) expect(normalizeSave({ version: 1, player: { ...newPlayer(), firstbornNight: bad, glowNight: bad }, clock: { day: 1, minute: 60 } }).player).not.toHaveProperty('firstbornNight');
  });
});

describe('the Firstborn', () => {
  it('rises only at night, to glow bait, in the black water, once', () => {
    expect(firstbornCanSpawn('black', 20, 23 * 60, 'glow', false)).toBe(true);
    expect(firstbornCanSpawn('black', 20, 3 * 60, 'glow', false)).toBe(true);
    expect(firstbornCanSpawn('black', 20, 12 * 60, 'glow', false)).toBe(false);
    expect(firstbornCanSpawn('black', 20, 23 * 60, 'worm', false)).toBe(false);
    expect(firstbornCanSpawn('margin', 8, 23 * 60, 'glow', false)).toBe(false);
    expect(firstbornCanSpawn('black', 20, 23 * 60, 'glow', true)).toBe(false);
    expect(slipsAway(FIRSTBORN.speciesId)).toBe(true);
  });

  it('is rolled with its chance, and not again the same night', () => {
    const roll = (spent: boolean, seed: number) =>
      rollHookedFish('deep', 'night', mulberry32(seed), undefined, { placeId: CAVE_ID, bandId: 'black', distanceM: 20, minute: 23 * 60, firstbornSpent: spent }, 'glow', undefined, undefined, UNDERGROUND_LAKE.fishPool).speciesId;
    const n = Array.from({ length: 1000 }, (_, i) => roll(false, i + 1)).filter((id) => id === 'firstborn').length;
    expect(n / 1000).toBeGreaterThan(FIRSTBORN.chance - 0.06);
    expect(n / 1000).toBeLessThan(FIRSTBORN.chance + 0.06);
    expect(Array.from({ length: 200 }, (_, i) => roll(true, i + 1))).not.toContain('firstborn');
  });

  it('counts a night across midnight as one', () => {
    expect(nightOf({ day: 3, minute: 23 * 60 })).toBe(3);
    expect(nightOf({ day: 4, minute: 60 })).toBe(3);
    const p = spendFirstborn(newPlayer(), night);
    expect(firstbornSpent(p, { day: 4, minute: 2 * 60 })).toBe(true);
    expect(firstbornSpent(p, { day: 4, minute: 23 * 60 })).toBe(false);
  });

  it('gets its bait from the mushrooms once a night, only while she is low', () => {
    expect(glowPickState(newPlayer(), night)).toBe('give');
    const p = pickGlow(newPlayer(), night);
    expect(baitCount(p, 'glow')).toBe(2);
    expect(glowPickState(p, night)).toBe('tonight');
    expect(pickGlow(p, night)).toBe(p);
    expect(glowPickState({ ...newPlayer(), baits: { glow: 3 } }, night)).toBe('enough');
  });
});
