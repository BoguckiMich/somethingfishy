import { describe, expect, it } from 'vitest';
import { FOSSILS } from '../core/data/fossils';
import { FOSSIL_WALL, fossilIconSprite } from './fossilArt';
import { TRANSPARENT } from './pixelGrid';
import { journalIconSprite } from './journalIconArt';
import { MOMENT_SPRITES } from './momentArt';

describe('fossil art', () => {
  it('every fossil has its own 16 x 16 icon, framed by an outline, with fossil pixels inside', () => {
    const seen = new Set<string>();
    for (const f of FOSSILS) {
      const s = fossilIconSprite(f.id);
      expect([s.width, s.height]).toEqual([16, 16]);
      // The corners are empty and the picture is not just rock (it has several colours).
      expect(s.pixels[0]).toBe(TRANSPARENT);
      expect(s.pixels[15 * 16 + 15]).toBe(TRANSPARENT);
      expect(new Set(s.pixels).size).toBeGreaterThanOrEqual(5);
      seen.add(Array.from(s.pixels).join(','));
    }
    expect(seen.size).toBe(FOSSILS.length);
  });
  it('is the same every time, and the wall fossil is the eye fish at double size', () => {
    expect(Array.from(fossilIconSprite('ammonite').pixels)).toEqual(Array.from(fossilIconSprite('ammonite').pixels));
    expect([FOSSIL_WALL.width, FOSSIL_WALL.height]).toEqual([32, 32]);
    expect(MOMENT_SPRITES.fossilWall).toBe(FOSSIL_WALL);
  });
  it('the new journal icons exist', () => {
    for (const icon of ['sign', 'fossil', 'ring', 'eye'] as const) expect(journalIconSprite(icon).width).toBeGreaterThan(8);
  });
});
