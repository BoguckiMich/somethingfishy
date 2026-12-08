import { describe, expect, it } from 'vitest';
import { openPlaceIds } from './carMap';
import { CALL_DELAY_MS } from './callSchedule';
import { normalizePlace } from './place';
import { NO_SEA_MIX, seaMix } from './ambientMix';
import { SEA_PIER, LOCATIONS, locationById } from './data/locations';
import { speciesAtPlace } from './fishLog';

describe('the Sea pier as data (slice 51a)', () => {
  it('is a known place with three zones and the story, checklist and moments of 51c', () => {
    expect(locationById('sea-pier')).toBe(SEA_PIER);
    expect(normalizePlace('sea-pier')).toBe('sea-pier');
    expect(LOCATIONS).toContain(SEA_PIER);
    expect(SEA_PIER.background).toBe('sea');
    expect(SEA_PIER.zones.map((z) => z.id)).toEqual(['surf', 'posts', 'open']);
    expect(SEA_PIER.zones.map((z) => [z.fromM, z.toM])).toEqual([[0, 12], [12, 26], [26, 40]]);
    expect(SEA_PIER.checklistId).toBe('sea-pier');
    expect(SEA_PIER.storyPlaceId).toBe('sea-pier');
    expect(SEA_PIER.momentsId).toBe('sea');
    expect(SEA_PIER.fishPool.specials).toBe(true); // slice 51d: the sea trophies and the Other Angler
  });
  it('sells the sea tackle (slice 51e: grip lead and bait spade)', () => {
    expect(SEA_PIER.shop.gear).toEqual(['grip', 'spade']);
    expect(SEA_PIER.shop.gearTitle).toBe('Sea tackle');
  });
  it('its log page lists the eight fish of its pools (slice 51b) and the other pages keep their fish', () => {
    expect(speciesAtPlace('sea-pier').map((s) => s.id)).toEqual(['eel', 'herring', 'mackerel', 'flounder', 'garfish', 'seabass', 'cod', 'conger', 'harbourmaster', 'silverKing', 'oldFlat', 'otherAngler']);
    expect(speciesAtPlace('quiet-lake').length).toBeGreaterThan(0);
  });
});

describe('the sea in the log list', () => {
  it('appears once visited, never before', () => {
    expect(openPlaceIds(true, 'quiet-lake', true)).not.toContain('sea-pier');
    expect(openPlaceIds(true, 'quiet-lake', true, true)).toContain('sea-pier');
  });
});

describe('the sea ambience', () => {
  it('is silent away from the sea', () => {
    expect(seaMix(false, 'fog', 12 * 60)).toBe(NO_SEA_MIX);
  });
  it('has surf always, gulls by day only, and the horn only in fog', () => {
    const day = seaMix(true, undefined, 12 * 60);
    const night = seaMix(true, undefined, 2 * 60);
    expect(day.surf).toBeGreaterThan(0);
    expect(night.surf).toBeGreaterThan(0);
    expect(day.gulls).toBeGreaterThan(0.9);
    expect(night.gulls).toBe(0);
    expect(day.horn).toBe(0);
    expect(seaMix(true, 'fog', 12 * 60).horn).toBe(1);
    expect(seaMix(true, 'rain', 12 * 60).gulls).toBeLessThan(day.gulls);
  });
  it('has no frogs', () => {
    expect(seaMix(true, 'fog', 22 * 60).frogDuck).toBe(0);
  });
  it('the foghorn calls about every 40 s', () => {
    const [lo, hi] = CALL_DELAY_MS.horn;
    expect(lo).toBeGreaterThanOrEqual(30000);
    expect(hi).toBeLessThanOrEqual(50000);
  });
});
