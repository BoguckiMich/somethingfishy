import { describe, expect, it } from 'vitest';
import { POSES, type Photo } from '../core/album';
import { LOCATIONS } from '../core/data/locations';
import { SPECIES } from '../core/data/fish';
import { PHOTO_DETAIL, PHOTO_H, PHOTO_W, photoRaster } from './photoArt';

const photo: Photo = { species: 'pike', cm: 84, date: '2026-12-23', place: 'quiet-lake', tod: 'day', weather: 'sunny', caption: 'plain1' };
const pixels = (p: Partial<Photo>): string => photoRaster({ ...photo, ...p }).data.join();

describe('photo art', () => {
  it('draws every species at every place, fully opaque', () => {
    for (const s of SPECIES) for (const l of LOCATIONS) {
      const r = photoRaster({ ...photo, species: s.id, cm: s.lengthCm[1], place: l.id });
      expect([r.width, r.height]).toEqual([PHOTO_W * PHOTO_DETAIL, PHOTO_H * PHOTO_DETAIL]);
      expect(r.data.filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
    }
  });
  it('is the same every time, and each pose, place, time, weather and snow looks different', () => {
    expect(pixels({})).toBe(pixels({}));
    const all = [pixels({}), ...POSES.map((pose) => pixels({ pose })), ...LOCATIONS.slice(1).map((l) => pixels({ place: l.id })), pixels({ tod: 'night' }), pixels({ weather: 'rain' }), pixels({ weather: 'fog' }), pixels({ snow: true })];
    expect(new Set(all).size).toBe(all.length);
  });
});
