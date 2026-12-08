import { describe, expect, it } from 'vitest';
import { TRANSPARENT } from './pixelGrid';
import { chestSprite } from './treasureArt';

describe('treasure chest art', () => {
  it('is 16 x 16 both ways, outlined, and open differs from closed', () => {
    const c = chestSprite(false);
    const o = chestSprite(true);
    for (const s of [c, o]) {
      expect([s.width, s.height]).toEqual([16, 16]);
      expect(s.pixels[0]).toBe(TRANSPARENT);
      expect(s.pixels[15 * 16 + 15]).toBe(TRANSPARENT);
      expect(new Set(s.pixels).size).toBeGreaterThanOrEqual(6);
    }
    expect(Array.from(c.pixels)).not.toEqual(Array.from(o.pixels));
    expect(chestSprite(false)).toBe(c); // built once
  });
});
