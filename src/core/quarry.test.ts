import { describe, expect, it } from 'vitest';
import { NO_QUARRY_MIX, quarryMix } from './ambientMix';
import { openPlaceIds } from './carMap';
import { CALL_DELAY_MS } from './callSchedule';
import { WEATHER_IDS } from './data/weather';
import { LOCATIONS, MAP_PLACES, OLD_QUARRY, QUIET_LAKE, RIVER_BEND, locationById } from './data/locations';
import { BASIC_BAIT, sold } from './data/shopStock';
import { SPECIES } from './data/fish';
import { speciesAtPlace } from './fishLog';
import { zoneAt } from './location';
import { normalizePlace, locationOf, withPlace } from './place';
import { newPlayer } from './inventory';


describe('Old quarry as data (slice 35a)', () => {
  it('is a known place with the same reach as the other places', () => {
    expect(LOCATIONS.map((l) => l.id)).toEqual(['quiet-lake', 'river-bend', 'old-quarry']);
    expect(locationById('old-quarry')).toBe(OLD_QUARRY);
    expect(normalizePlace('old-quarry')).toBe('old-quarry');
    expect(locationOf(withPlace(newPlayer(), 'old-quarry'))).toBe(OLD_QUARRY);
    expect(withPlace(withPlace(newPlayer(), 'old-quarry'), 'quiet-lake').place).toBeUndefined();
    expect(OLD_QUARRY.maxDistanceM).toBe(40);
    expect(OLD_QUARRY.background).toBe('quarry');
    expect(OLD_QUARRY.current).toBeUndefined();
  });

  it('has the three zones of the design: ledge 0-12, drop-off 12-26, the pit 26-40, contiguous', () => {
    expect(OLD_QUARRY.zones.map((z) => [z.id, z.name, z.fromM, z.toM])).toEqual([
      ['ledge', 'Ledge', 0, 12],
      ['dropoff', 'Drop-off', 12, 26],
      ['pit', 'The pit', 26, 40],
    ]);
    expect(zoneAt(OLD_QUARRY, 6).id).toBe('ledge');
    expect(zoneAt(OLD_QUARRY, 12).id).toBe('dropoff');
    expect(zoneAt(OLD_QUARRY, 33).id).toBe('pit');
    expect(zoneAt(OLD_QUARRY, 99).id).toBe('pit');
  });

  it('has its own checklist, story, moments (35d) and trophies (35e) but no current', () => {
    expect(OLD_QUARRY.checklistId).toBe('old-quarry');
    expect(OLD_QUARRY.storyPlaceId).toBe('old-quarry');
    expect(OLD_QUARRY.momentsId).toBe('quarry');
    expect(OLD_QUARRY.fishPool.specials).toBe(true);
    expect(OLD_QUARRY.current).toBeUndefined();
  });

  it('shares the lake spots and the companions ground (the shelf stands where the dock stands)', () => {
    // ...except the trophy board, which stands by the rusted gate (35e).
    expect(OLD_QUARRY.spots).toEqual({ ...QUIET_LAKE.spots, trophy: OLD_QUARRY.spots.trophy, companions: QUIET_LAKE.spots.companions });
    expect(OLD_QUARRY.spots.trophy).not.toEqual(QUIET_LAKE.spots.trophy);
  });

  it('the quarry species are not river or lake exclusives: the river-only fish never bite here', () => {
    for (const id of ['trout', 'grayling', 'nase', 'chub', 'barbel', 'vimba', 'asp']) expect(OLD_QUARRY.fishPool.species[id]).toBeUndefined();
  });
});

describe('Old quarry shop', () => {
  it('sells the basics and nothing else: an empty "Quarry tackle" section with its line, no camp items', () => {
    const s = OLD_QUARRY.shop;
    expect(s.bait).toEqual(BASIC_BAIT);
    expect(s.gear).toEqual([]);
    expect(s.camp).toEqual([]);
    expect(s.gearTitle).toBe('Quarry tackle');
    expect(s.gearEmpty).toBe("W.'s quarry tackle comes later.");
    for (const id of BASIC_BAIT) expect(sold(s, id)).toBe(true);
    for (const id of ['carbon', 'float', 'spinrod', 'campfire', 'glow']) expect(sold(s, id), id).toBe(false);
  });
});

describe('the road map opens the quarry (slice 35a)', () => {
  it('the pin exists between the river and the sea pier', () => {
    expect(MAP_PLACES.map((p) => p.id)).toEqual(['quiet-lake', 'river-bend', 'old-quarry', 'sea-pier']);
  });

  it('the log lists the quarry once the River checklist is done (or she is there)', () => {
    expect(openPlaceIds(false, 'quiet-lake')).toEqual(['quiet-lake']);
    expect(openPlaceIds(true, 'quiet-lake')).toEqual(['quiet-lake', 'river-bend']);
    expect(openPlaceIds(true, 'quiet-lake', true)).toEqual(['quiet-lake', 'river-bend', 'old-quarry']);
    expect(openPlaceIds(false, 'old-quarry')).toEqual(['quiet-lake', 'old-quarry']);
    expect(openPlaceIds(true, 'river-bend')).toEqual(['quiet-lake', 'river-bend']);
  });
});

describe('the fish log with a third place', () => {
  it('the lake and river pages are unchanged', () => {
    expect(speciesAtPlace('quiet-lake').some((s) => s.id === 'trout')).toBe(false);
    expect(speciesAtPlace('river-bend').map((s) => s.id)).toContain('trout');
    expect(speciesAtPlace('river-bend').some((s) => s.id === 'roach')).toBe(false);
    expect(RIVER_BEND.fishPool.species.roach).toBeUndefined();
    expect(SPECIES.length).toBeGreaterThan(25);
  });
});

describe('quarry ambience (levels only)', () => {
  it('is silent and does not duck anything away from the quarry', () => {
    for (const w of [undefined, ...WEATHER_IDS]) expect(quarryMix(false, w)).toEqual(NO_QUARRY_MIX);
  });

  it('at the quarry: a drip, hardly any lapping and no frogs; the rain makes the drips busier', () => {
    for (const w of [undefined, ...WEATHER_IDS]) {
      const m = quarryMix(true, w);
      expect(m.drip).toBeGreaterThan(0.5);
      expect(m.waterDuck).toBeLessThan(1);
      expect(m.frogDuck).toBe(0);
    }
    expect(quarryMix(true, 'rain').drip).toBeGreaterThan(quarryMix(true, 'sunny').drip);
  });

  it('the drip is a rare, spaced event', () => {
    const [lo, hi] = CALL_DELAY_MS.drip;
    expect(lo).toBeGreaterThanOrEqual(3000);
    expect(hi).toBeGreaterThan(lo);
  });
});
