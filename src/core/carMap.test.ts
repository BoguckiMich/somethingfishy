import { describe, expect, it } from 'vitest';
import { canOpenMap, napAvailable, openPlaceIds } from './carMap';

describe('openPlaceIds (slice 34)', () => {
  it('only the lake before the road is fixed, both after, and always where she stands', () => {
    expect(openPlaceIds(false, 'quiet-lake')).toEqual(['quiet-lake']);
    expect(openPlaceIds(true, 'quiet-lake')).toEqual(['quiet-lake', 'river-bend']);
    expect(openPlaceIds(false, 'river-bend')).toEqual(['quiet-lake', 'river-bend']);
  });
});

describe('canOpenMap', () => {
  const ok = { fishing: 'idle', panelOpen: false, fading: false };
  it('opens while idle or waiting', () => {
    expect(canOpenMap(ok)).toBe(true);
    expect(canOpenMap({ ...ok, fishing: 'waiting' })).toBe(true);
  });
  it('not during a cast, bite, fight, show-off or loss', () => {
    for (const fishing of ['charging', 'casting', 'bite', 'fighting', 'caught', 'lost', 'retrieving']) expect(canOpenMap({ ...ok, fishing })).toBe(false);
  });
  it('not with a panel open or the sleep fade running', () => {
    expect(canOpenMap({ ...ok, panelOpen: true })).toBe(false);
    expect(canOpenMap({ ...ok, fading: true })).toBe(false);
  });
});

describe('napAvailable', () => {
  const dock = { fishing: 'idle', mode: 'dock', asleepInCar: false };
  it('on the dock with Alex idle', () => expect(napAvailable(dock)).toEqual({ available: true, reason: '' }));
  it('says why not while they play fetch', () => {
    for (const mode of ['play', 'leaving', 'returning']) expect(napAvailable({ ...dock, mode })).toEqual({ available: false, reason: '{companion} is busy playing' });
  });
  it('works while they are asleep in the car (2026-11-29), not while they are on the way', () => {
    expect(napAvailable({ ...dock, mode: 'bed', asleepInCar: true })).toEqual({ available: true, reason: '' });
    expect(napAvailable({ ...dock, mode: 'bed', asleepInCar: true, fishing: 'waiting' }).available).toBe(false);
    expect(napAvailable({ ...dock, mode: 'bed', asleepInCar: true, cooldownLeftMs: 5000 }).available).toBe(false);
    expect(napAvailable({ ...dock, mode: 'bed' })).toEqual({ available: false, reason: "They're heading to the car" });
  });
  it('not while the bobber waits', () => {
    expect(napAvailable({ ...dock, fishing: 'waiting' })).toEqual({ available: false, reason: 'Reel in first' });
  });
  it('not while they are still resting after the last nap, and it says how long', () => {
    expect(napAvailable({ ...dock, cooldownLeftMs: 101_500 })).toEqual({ available: false, reason: 'Still waking up (1:42)' });
    expect(napAvailable({ ...dock, cooldownLeftMs: 0 }).available).toBe(true);
  });
});
